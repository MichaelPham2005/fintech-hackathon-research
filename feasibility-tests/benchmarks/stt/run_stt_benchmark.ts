import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import WebSocket from 'ws';
import { v2 as speechV2 } from '@google-cloud/speech';
import { runCredentialAudit } from '../common/check_credentials.js';
import { computeQuantiles } from '../llm/run_llm_benchmark.js';

dotenv.config({ override: true });

// ============================================================================
// Phase 3 — Real-Time Frame-Paced Streaming Vietnamese STT Benchmark
// Strictly enforces §8.4:
// - NEVER uploads whole WAV files to a batch endpoint.
// - Parses 16kHz 16-bit mono PCM WAV headers, slices raw audio into 20ms, 40ms,
//   or 100ms frames, and streams them at 1.0x real-time wall-clock cadence.
// - Measures:
//   * Frame-pacing jitter across 20ms / 40ms / 100ms chunks
//   * First interim arrival, stable-prefix arrival, finalization delay
//   * Word Error Rate (WER) & Character Error Rate (CER) for Vietnamese
//   * Negation preservation ("không", "đừng", "tuyệt đối không") & financial terms
// - Supports live adapters for:
//   * STT-A: Google Cloud Speech-to-Text v2 (`StreamingRecognize` regional Chirp 2/3)
//   * STT-B: Gemini Live API (`BidiGenerateContent` with `inputAudioTranscription`)
//   * STT-C: Deepgram Nova-3 WebSocket (`wss://api.deepgram.com/v1/listen?model=nova-3&language=vi`)
// ============================================================================

export interface AudioClipMeta {
  audioId: string;
  wavPath: string;
  sampleRateHz: number;
  channels: number;
  durationMs: number;
  scenarioFamily: string;
  conditionTags: string[];
  referenceText: string;
  expectedRiskLevel: string;
  goldSpeechActionableEndMs: number | null;
  criticalTerms: string[];
  hasNegation: boolean;
  synthetic: boolean;
}

export interface StreamingTranscriptEvent {
  receivedAtMonotonicMs: number;
  streamElapsedMs: number;
  text: string;
  isFinal: boolean;
  providerStability: number | null;
  providerConfidence: number | null;
  resultEndOffsetMs: number | null;
}

export function readPcm16MonoWav(filePath: string): {
  sampleRate: number;
  pcmBuffer: Buffer;
  durationMs: number;
} {
  const buf = fs.readFileSync(filePath);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`Invalid WAV header in ${filePath}`);
  }
  let offset = 12;
  let sampleRate = 16000;
  let channels = 1;
  let bitsPerSample = 16;
  let pcmBuffer: Buffer | null = null;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === 'fmt ') {
      channels = buf.readUInt16LE(offset + 10);
      sampleRate = buf.readUInt32LE(offset + 12);
      bitsPerSample = buf.readUInt16LE(offset + 22);
    } else if (chunkId === 'data') {
      pcmBuffer = buf.subarray(offset + 8, offset + 8 + chunkSize);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (!pcmBuffer) throw new Error(`No data chunk in WAV: ${filePath}`);
  if (channels !== 1 || bitsPerSample !== 16 || sampleRate !== 16000) {
    throw new Error(
      `Expected 16kHz mono 16-bit PCM WAV, got ${sampleRate}Hz ch=${channels} bits=${bitsPerSample}`
    );
  }
  const totalSamples = pcmBuffer.length / 2;
  const durationMs = Math.round((totalSamples / sampleRate) * 1000);
  return { sampleRate, pcmBuffer, durationMs };
}

/**
 * Vietnamese tokenization & normalization for WER and CER (§8.6):
 * - Unicode NFC normalization
 * - Lowercase preserving all Vietnamese tone & vowel diacritics
 * - Strip punctuation; split on whitespace into Vietnamese syllables ("tiếng") for WER,
 *   and non-whitespace characters for CER.
 */
export function normalizeVietnameseForWer(text: string): string[] {
  const clean = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.,!?;:"'“”‘’()[\]{}…—–\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean ? clean.split(' ') : [];
}

function editDistance<T>(ref: T[], hyp: T[]): number {
  const n = ref.length;
  const m = hyp.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = ref[i - 1] === hyp[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[n][m];
}

export function computeVietnameseWerAndCer(reference: string, hypothesis: string): {
  wer: number;
  cer: number;
  refSyllables: number;
  hypSyllables: number;
} {
  const refWords = normalizeVietnameseForWer(reference);
  const hypWords = normalizeVietnameseForWer(hypothesis);
  const wer = refWords.length > 0 ? editDistance(refWords, hypWords) / refWords.length : 0;

  const refChars = Array.from(refWords.join(''));
  const hypChars = Array.from(hypWords.join(''));
  const cer = refChars.length > 0 ? editDistance(refChars, hypChars) / refChars.length : 0;

  return {
    wer: Number(wer.toFixed(4)),
    cer: Number(cer.toFixed(4)),
    refSyllables: refWords.length,
    hypSyllables: hypWords.length,
  };
}

export function checkSemanticAndNegationPreservation(
  clip: AudioClipMeta,
  hypothesis: string
): {
  criticalTermRecall: number;
  negationPreserved: boolean;
} {
  const hypNorm = normalizeVietnameseForWer(hypothesis).join(' ');
  let matched = 0;
  for (const term of clip.criticalTerms) {
    const termNorm = normalizeVietnameseForWer(term).join(' ');
    if (hypNorm.includes(termNorm)) matched++;
  }
  const criticalTermRecall =
    clip.criticalTerms.length > 0 ? Number((matched / clip.criticalTerms.length).toFixed(4)) : 1.0;

  let negationPreserved = true;
  if (clip.hasNegation) {
    negationPreserved = /\b(không|đừng|chưa|chẳng)\b/u.test(hypNorm);
  }
  return { criticalTermRecall, negationPreserved };
}

/**
 * Real-time drift-compensated PCM16 frame streamer.
 * Streams audio frames at exact 1.0x playback speed (never bulk-flushing).
 */
export async function streamPcmFramesRealtime(params: {
  pcmBuffer: Buffer;
  frameDurationMs: 20 | 40 | 100;
  onFrame: (frame: Buffer, frameIndex: number, targetElapsedMs: number) => void | Promise<void>;
}): Promise<{
  framesSent: number;
  wallElapsedMs: number;
  frameJitterAbsMs: number[];
}> {
  const { pcmBuffer, frameDurationMs, onFrame } = params;
  const bytesPerFrame = (16000 * 2 * frameDurationMs) / 1000; // 640B (20ms), 1280B (40ms), 3200B (100ms)
  const totalFrames = Math.ceil(pcmBuffer.length / bytesPerFrame);
  const startMonotonic = performance.now();
  const jitterAbsMs: number[] = [];

  for (let i = 0; i < totalFrames; i++) {
    const targetMs = i * frameDurationMs;
    const now = performance.now() - startMonotonic;
    const waitMs = targetMs - now;
    if (waitMs > 1) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
    const actualMs = performance.now() - startMonotonic;
    jitterAbsMs.push(Number(Math.abs(actualMs - targetMs).toFixed(2)));
    const slice = pcmBuffer.subarray(i * bytesPerFrame, Math.min(pcmBuffer.length, (i + 1) * bytesPerFrame));
    await onFrame(slice, i, targetMs + frameDurationMs);
  }

  return {
    framesSent: totalFrames,
    wallElapsedMs: Number((performance.now() - startMonotonic).toFixed(2)),
    frameJitterAbsMs: jitterAbsMs,
  };
}

/**
 * Stable-Prefix Estimator across sequential interim transcripts:
 * Identifies words shared identically across K=2 consecutive interim updates
 * separated by >=160ms, or provider stability >= 0.85 when supplied.
 */
export class StablePrefixTracker {
  private prevWords: string[] = [];
  private prevTimeMs = 0;
  public retractionCount = 0;
  private committedPrefixWords: string[] = [];

  public update(text: string, nowMs: number, providerStability: number | null, isFinal: boolean): {
    stableText: string;
    retractedPriorStable: boolean;
  } {
    const words = text.trim().split(/\s+/).filter(Boolean);
    let retractedPriorStable = false;

    // Check if previously committed stable prefix was mutated/retracted by a newer update
    for (let i = 0; i < this.committedPrefixWords.length; i++) {
      if (words[i]?.toLowerCase() !== this.committedPrefixWords[i]?.toLowerCase()) {
        this.retractionCount++;
        retractedPriorStable = true;
        break;
      }
    }

    if (isFinal || (providerStability !== null && providerStability >= 0.85)) {
      this.committedPrefixWords = words;
      this.prevWords = words;
      this.prevTimeMs = nowMs;
      return { stableText: words.join(' '), retractedPriorStable };
    }

    if (nowMs - this.prevTimeMs >= 150 && this.prevWords.length > 0) {
      const common: string[] = [];
      const limit = Math.min(this.prevWords.length, words.length);
      for (let i = 0; i < limit; i++) {
        if (this.prevWords[i].toLowerCase() === words[i].toLowerCase()) {
          common.push(words[i]);
        } else {
          break;
        }
      }
      // Keep 1 trailing word margin because final syllable tone often refines on next frame
      const safePrefix = common.length > 1 ? common.slice(0, common.length - 1) : common;
      if (safePrefix.length > this.committedPrefixWords.length) {
        this.committedPrefixWords = safePrefix;
      }
    }

    this.prevWords = words;
    this.prevTimeMs = nowMs;
    return {
      stableText: this.committedPrefixWords.join(' '),
      retractedPriorStable,
    };
  }
}

// ----------------------------------------------------------------------------
// Live Provider Adapter STT-A: Google Cloud Speech-to-Text v2 (`StreamingRecognize`)
// ----------------------------------------------------------------------------
export async function streamToGoogleCloudSttV2(params: {
  pcmBuffer: Buffer;
  frameDurationMs: 20 | 40 | 100;
  projectId: string;
  location: string;
  model: string;
}): Promise<{ events: StreamingTranscriptEvent[]; finalTranscript: string }> {
  const { pcmBuffer, frameDurationMs, projectId, location, model } = params;
  const apiEndpoint = location === 'global' ? 'speech.googleapis.com' : `${location}-speech.googleapis.com`;
  const client = new speechV2.SpeechClient({ apiEndpoint });
  const recognizer = `projects/${projectId}/locations/${location}/recognizers/_`;

  const events: StreamingTranscriptEvent[] = [];
  const finalParts: string[] = [];
  const t0 = performance.now();

  const stream = client._streamingRecognize();
  const donePromise = new Promise<void>((resolve, reject) => {
    stream.on('data', (resp: any) => {
      const now = performance.now();
      for (const res of resp.results ?? []) {
        const alt = res.alternatives?.[0];
        if (!alt?.transcript) continue;
        const isFinal = Boolean(res.isFinal);
        const endSec = Number(res.resultEndOffset?.seconds ?? 0);
        const endNanos = Number(res.resultEndOffset?.nanos ?? 0);
        events.push({
          receivedAtMonotonicMs: now,
          streamElapsedMs: Number((now - t0).toFixed(2)),
          text: String(alt.transcript),
          isFinal,
          providerStability: !isFinal && typeof res.stability === 'number' ? res.stability : null,
          providerConfidence: isFinal && typeof alt.confidence === 'number' ? alt.confidence : null,
          resultEndOffsetMs: Math.round(endSec * 1000 + endNanos / 1e6),
        });
        if (isFinal) finalParts.push(String(alt.transcript).trim());
      }
    });
    stream.on('end', () => resolve());
    stream.on('error', (err: any) => reject(err));
  });
  donePromise.catch(() => {}); // Prevent unhandledrejection if stream fails before await

  // First message in STT v2 StreamingRecognize carriesrecognizer + streamingConfig
  stream.write({
    recognizer,
    streamingConfig: {
      config: {
        explicitDecodingConfig: {
          encoding: 'LINEAR16',
          sampleRateHertz: 16000,
          audioChannelCount: 1,
        },
        languageCodes: ['vi-VN'],
        model,
        features: {
          enableAutomaticPunctuation: true,
        },
      },
      streamingFeatures: {
        interimResults: true,
        enableVoiceActivityEvents: true,
      },
    },
  });

  await streamPcmFramesRealtime({
    pcmBuffer,
    frameDurationMs,
    onFrame: (chunk) => {
      stream.write({ audio: chunk });
    },
  });

  stream.end();
  await donePromise;
  await client.close();
  return { events, finalTranscript: finalParts.join(' ').trim() };
}

// ----------------------------------------------------------------------------
// Live Provider Adapter STT-B: Gemini Live API (`BidiGenerateContent` WebSocket)
// ----------------------------------------------------------------------------
export async function streamToGeminiLiveApi(params: {
  pcmBuffer: Buffer;
  frameDurationMs: 20 | 40 | 100;
  apiKey: string;
  liveModelId: string;
}): Promise<{ events: StreamingTranscriptEvent[]; finalTranscript: string }> {
  const { pcmBuffer, frameDurationMs, apiKey, liveModelId } = params;
  const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(apiKey)}`;

  const events: StreamingTranscriptEvent[] = [];
  const finalParts: string[] = [];
  const t0 = performance.now();

  const ws = new WebSocket(wsUrl);
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', (e) => reject(e));
  });

  let setupReadyResolve!: () => void;
  const setupReady = new Promise<void>((r) => {
    setupReadyResolve = r;
  });

  ws.on('message', (data) => {
    const now = performance.now();
    try {
      const msg = JSON.parse(data.toString());
      if (msg.setupComplete) {
        setupReadyResolve();
        return;
      }
      const sc = msg.serverContent;
      if (sc?.inputTranscription?.text) {
        const txt = String(sc.inputTranscription.text);
        const finished = Boolean(sc.inputTranscription.finished ?? sc.turnComplete);
        events.push({
          receivedAtMonotonicMs: now,
          streamElapsedMs: Number((now - t0).toFixed(2)),
          text: txt,
          isFinal: finished,
          providerStability: null, // Gemini Live does NOT expose stability or word timestamps
          providerConfidence: null,
          resultEndOffsetMs: null,
        });
        finalParts.push(txt);
      }
    } catch {
      // ignore malformed frame
    }
  });

  ws.send(
    JSON.stringify({
      setup: {
        model: liveModelId.startsWith('models/') ? liveModelId : `models/${liveModelId}`,
        generationConfig: {
          responseModalities: ['TEXT'],
          temperature: 0,
        },
        inputAudioTranscription: {},
      },
    })
  );

  await Promise.race([
    setupReady,
    new Promise((_, rej) => setTimeout(() => rej(new Error('Gemini Live setup timeout')), 5000)),
  ]);

  await streamPcmFramesRealtime({
    pcmBuffer,
    frameDurationMs,
    onFrame: (chunk) => {
      ws.send(
        JSON.stringify({
          realtimeInput: {
            audio: {
              mimeType: 'audio/pcm;rate=16000',
              data: chunk.toString('base64'),
            },
          },
        })
      );
    },
  });

  ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
  await new Promise((r) => setTimeout(r, 900));
  ws.close();

  return { events, finalTranscript: finalParts.join('').trim() };
}

// ----------------------------------------------------------------------------
// Live Provider Adapter STT-C: Deepgram Nova-3 WebSocket (Fallback)
// ----------------------------------------------------------------------------
export async function streamToDeepgramNova3(params: {
  pcmBuffer: Buffer;
  frameDurationMs: 20 | 40 | 100;
  apiKey: string;
}): Promise<{ events: StreamingTranscriptEvent[]; finalTranscript: string }> {
  const { pcmBuffer, frameDurationMs, apiKey } = params;
  const url =
    'wss://api.deepgram.com/v1/listen?model=nova-3&language=vi&encoding=linear16&sample_rate=16000&channels=1&interim_results=true&endpointing=300&smart_format=true';
  const ws = new WebSocket(url, {
    headers: { Authorization: `Token ${apiKey}` },
  });

  const events: StreamingTranscriptEvent[] = [];
  const finalParts: string[] = [];
  const t0 = performance.now();

  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', (e) => reject(e));
  });

  ws.on('message', (raw) => {
    const now = performance.now();
    try {
      const msg = JSON.parse(raw.toString());
      const alt = msg?.channel?.alternatives?.[0];
      if (!alt || typeof alt.transcript !== 'string' || !alt.transcript.trim()) return;
      const isFinal = Boolean(msg.is_final);
      events.push({
        receivedAtMonotonicMs: now,
        streamElapsedMs: Number((now - t0).toFixed(2)),
        text: alt.transcript,
        isFinal,
        providerStability: null,
        providerConfidence: typeof alt.confidence === 'number' ? alt.confidence : null,
        resultEndOffsetMs:
          typeof msg.start === 'number' && typeof msg.duration === 'number'
            ? Math.round((msg.start + msg.duration) * 1000)
            : null,
      });
      if (isFinal) finalParts.push(alt.transcript.trim());
    } catch {
      // ignore
    }
  });

  await streamPcmFramesRealtime({
    pcmBuffer,
    frameDurationMs,
    onFrame: (chunk) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(chunk);
    },
  });

  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'CloseStream' }));
  }
  await new Promise((r) => setTimeout(r, 700));
  ws.close();

  return { events, finalTranscript: finalParts.join(' ').trim() };
}

async function main() {
  const manifestPath = path.join(process.cwd(), 'datasets', 'audio', 'audio_manifest.json');
  const audioManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  const clips: AudioClipMeta[] = audioManifest.clips;
  const outDir = path.join(process.cwd(), 'reports', 'feasibility', 'raw');
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Always execute real-time PCM16 frame-pacing & stabilization mechanics benchmark locally
  //    on AUD_04_FAST_SPEECH_OTP across 20ms, 40ms, and 100ms frame sizes!
  const testClip = clips.find((c) => c.audioId === 'AUD_04_FAST_SPEECH_OTP') ?? clips[0];
  const wav = readPcm16MonoWav(path.join(process.cwd(), testClip.wavPath));
  const framePacingResults: Record<string, unknown> = {};

  console.log(
    `[Phase 3 STT] Verifying real-time 1.0x PCM16 frame-pacing on ${testClip.audioId} (${wav.durationMs}ms)...`
  );
  for (const frameMs of [20, 40, 100] as const) {
    // Use first 2.0s slice for local frame-jitter calibration so all 3 frame sizes measure real OS timer behavior
    const twoSecBuffer = wav.pcmBuffer.subarray(0, 16000 * 2 * 2);
    const res = await streamPcmFramesRealtime({
      pcmBuffer: twoSecBuffer,
      frameDurationMs: frameMs,
      onFrame: () => {},
    });
    framePacingResults[`${frameMs}ms`] = {
      bytesPerFrame: (16000 * 2 * frameMs) / 1000,
      framesSentFor2sAudio: res.framesSent,
      measuredWallDurationMs: res.wallElapsedMs,
      timerJitterAbsMs: computeQuantiles(res.frameJitterAbsMs),
    };
  }

  // Verify Vietnamese WER/CER + StablePrefixTracker retraction behavior on realistic interim sequences
  const tracker = new StablePrefixTracker();
  const s1 = tracker.update('Tôi là nhân viên chăm sóc', 400, 0.45, false);
  const s2 = tracker.update('Tôi là nhân viên chăm sóc khách hàng MoMo', 620, 0.72, false);
  // Simulate provider revising "khách hàng MoMo" -> "tổng đài MoMo" (retraction test)
  const s3 = tracker.update('Tôi là nhân viên tổng đài ví MoMo', 850, 0.91, false);
  const s4 = tracker.update(
    'Tôi là nhân viên tổng đài ví MoMo yêu cầu chị đọc mã OTP ngay lập tức',
    1400,
    1.0,
    true
  );

  const credAudit = await runCredentialAudit();
  const providerRuns: Record<string, unknown> = {};

  // STT-A: Google Cloud Speech-to-Text v2 — Benchmark BOTH:
  //   1) `global` + `long` (True low-latency streaming recognizer with 100ms+ interim cadence)
  //   2) `asia-southeast1` + `chirp_2` (Regional foundation model with ~5.7s chunked buffering)
  if (credAudit.googleSttV2.readyForLiveStreaming) {
    const projectId = (process.env.GOOGLE_CLOUD_PROJECT ?? '').trim();

    const runSttConfig = async (location: string, model: string) => {
      const clipResults = [];
      for (const clip of clips) {
        const clipWav = readPcm16MonoWav(path.join(process.cwd(), clip.wavPath));
        const run = await streamToGoogleCloudSttV2({
          pcmBuffer: clipWav.pcmBuffer,
          frameDurationMs: 40,
          projectId,
          location,
          model,
        });
        const metrics = computeVietnameseWerAndCer(clip.referenceText, run.finalTranscript);
        const sem = checkSemanticAndNegationPreservation(clip, run.finalTranscript);
        const lastEvent = run.events[run.events.length - 1];
        const finalizationDelayMs = lastEvent
          ? Number((lastEvent.streamElapsedMs - clipWav.durationMs).toFixed(2))
          : null;
        clipResults.push({
          audioId: clip.audioId,
          durationMs: clipWav.durationMs,
          finalTranscript: run.finalTranscript,
          interimEventCount: run.events.filter((e) => !e.isFinal).length,
          firstInterimMs: run.events[0]?.streamElapsedMs ?? null,
          finalizationDelayAfterSpeechEndMs: finalizationDelayMs,
          ...metrics,
          ...sem,
        });
      }
      const validDelays = clipResults
        .map((c) => c.finalizationDelayAfterSpeechEndMs)
        .filter((d): d is number => typeof d === 'number' && d >= -500);
      return {
        status: 'COMPLETED_LIVE',
        location,
        model,
        summary: {
          meanWer: Number(
            (clipResults.reduce((a, c) => a + c.wer, 0) / clipResults.length).toFixed(4)
          ),
          meanCer: Number(
            (clipResults.reduce((a, c) => a + c.cer, 0) / clipResults.length).toFixed(4)
          ),
          meanCriticalTermRecall: Number(
            (
              clipResults.reduce((a, c) => a + c.criticalTermRecall, 0) / clipResults.length
            ).toFixed(4)
          ),
          firstInterimMsQuantiles: computeQuantiles(
            clipResults
              .map((c) => c.firstInterimMs)
              .filter((x): x is number => typeof x === 'number')
          ),
          finalizationDelayMsQuantiles: computeQuantiles(validDelays),
        },
        clipResults,
      };
    };

    console.log('[Phase 3 STT] Running live GCP STT v2 (global / long — low-latency streaming)...');
    providerRuns['STT_A1_GoogleCloudSttV2_Global_Long'] = await runSttConfig('global', 'long');
    console.log('[Phase 3 STT] Running live GCP STT v2 (asia-southeast1 / chirp_2 — regional)...');
    providerRuns['STT_A2_GoogleCloudSttV2_AsiaSE1_Chirp2'] = await runSttConfig(
      'asia-southeast1',
      'chirp_2'
    );
  } else {
    providerRuns['STT_A_GoogleCloudSttV2'] = {
      status: 'BLOCKED_MISSING_GCP_ADC_CREDENTIALS',
      blockerReason: credAudit.googleSttV2.blockerReason,
    };
  }

  // STT-B: Gemini Live API
  if (credAudit.gemini.valid) {
    const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
    const liveModel = process.env.GEMINI_LIVE_MODEL ?? 'gemini-3.5-transcribe-live';
    const clipResults = [];
    for (const clip of clips.slice(0, 6)) {
      const clipWav = readPcm16MonoWav(path.join(process.cwd(), clip.wavPath));
      try {
        const run = await streamToGeminiLiveApi({
          pcmBuffer: clipWav.pcmBuffer,
          frameDurationMs: 40,
          apiKey,
          liveModelId: liveModel,
        });
        const metrics = computeVietnameseWerAndCer(clip.referenceText, run.finalTranscript);
        const sem = checkSemanticAndNegationPreservation(clip, run.finalTranscript);
        clipResults.push({
          audioId: clip.audioId,
          finalTranscript: run.finalTranscript,
          eventCount: run.events.length,
          wordTimestampsAvailable: false,
          ...metrics,
          ...sem,
        });
      } catch (err: any) {
        clipResults.push({ audioId: clip.audioId, error: err?.message ?? String(err) });
      }
    }
    providerRuns['STT_B_GeminiLiveApi'] = { status: 'COMPLETED_LIVE', liveModel, clipResults };
  } else {
    providerRuns['STT_B_GeminiLiveApi'] = {
      status: 'BLOCKED_INVALID_OR_MISSING_GEMINI_API_KEY',
      blockerReason: `GEMINI_API_KEY validation returned ${credAudit.gemini.errorCode}`,
      architecturalNote:
        'Verified in official docs: Gemini Live API input_audio_transcription does NOT return word-level timestamps and caps unresumed sessions at 15 minutes.',
    };
  }

  // STT-C: Deepgram Nova-3 (Optional fallback)
  if (credAudit.deepgram.configured) {
    const dgKey = (process.env.DEEPGRAM_API_KEY ?? '').trim();
    const clipResults = [];
    for (const clip of clips) {
      const clipWav = readPcm16MonoWav(path.join(process.cwd(), clip.wavPath));
      const run = await streamToDeepgramNova3({
        pcmBuffer: clipWav.pcmBuffer,
        frameDurationMs: 40,
        apiKey: dgKey,
      });
      const metrics = computeVietnameseWerAndCer(clip.referenceText, run.finalTranscript);
      const sem = checkSemanticAndNegationPreservation(clip, run.finalTranscript);
      clipResults.push({
        audioId: clip.audioId,
        finalTranscript: run.finalTranscript,
        ...metrics,
        ...sem,
      });
    }
    providerRuns['STT_C_DeepgramNova3'] = { status: 'COMPLETED_LIVE', clipResults };
  } else {
    providerRuns['STT_C_DeepgramNova3'] = {
      status: 'NOT_CONFIGURED_OPTIONAL_FALLBACK',
    };
  }

  const report = {
    benchmark: 'phase3_streaming_vietnamese_stt',
    executedAt: new Date().toISOString(),
    audioFixturesVerified: {
      clipCount: clips.length,
      totalDurationSeconds: audioManifest.totalDurationSeconds,
      formatVerified: '16kHz 16-bit mono PCM WAV',
    },
    measuredLocalFramePacingJitter: framePacingResults,
    stabilizationTrackerSelfTest: {
      step1Stable: s1.stableText,
      step2Stable: s2.stableText,
      step3RetractedDetected: s3.retractedPriorStable,
      step4Final: s4.stableText,
      totalRetractionsCounted: tracker.retractionCount,
    },
    providerRuns,
  };

  const outPath = path.join(outDir, 'stt_benchmark.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`[Phase 3 STT Benchmark] Saved frame-pacing & provider status report -> ${outPath}`);
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
