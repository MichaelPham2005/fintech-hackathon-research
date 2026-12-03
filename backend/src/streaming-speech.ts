import { randomUUID } from 'node:crypto';
import { v2 } from '@google-cloud/speech';

export type StreamingTranscript = {
  spanId: string; revision: number; startMs: number; endMs: number; text: string; isFinal: boolean; stability?: number;
};
export type StreamingSpeech = {
  open(onTranscript: (span: StreamingTranscript) => void, onError: () => void): {
    write(frame: Buffer): boolean;
    finish?(): Promise<void>;
    close(): void;
  };
};
type Response = { results?: { alternatives?: { transcript?: string | null; words?: { word?: string | null; startOffset?: { seconds?: unknown; nanos?: number | null }; endOffset?: { seconds?: unknown; nanos?: number | null } }[] }[] | null;
  isFinal?: boolean | null; stability?: number | null; resultEndOffset?: { seconds?: unknown; nanos?: number | null } | null }[] | null };
type Transport = {
  stream: { on(name: string, callback: (...args: any[]) => void): unknown;
    write(value: unknown): boolean; end(): unknown; destroy(): unknown };
  close(): Promise<unknown>;
};

/** Each authenticated audio socket owns one stream; never queues or retains PCM. */
export function createGoogleStreamingSpeech(project: string, transport?: () => Transport): StreamingSpeech {
  if (!project.trim()) throw new Error('GOOGLE_CLOUD_PROJECT missing');
  // Reuse and pre-warm one gRPC SpeechClient so the first live call does not hit
  // stream highWaterMark backpressure while fetching OAuth2 tokens and opening TLS/HTTP2.
  const sharedSpeech = transport ? undefined : new v2.SpeechClient({ apiEndpoint: 'speech.googleapis.com' });
  if (sharedSpeech) void sharedSpeech.initialize().catch(() => {});
  return { open(onTranscript, onError) {
    const client = transport ? transport() : {
      stream: sharedSpeech!._streamingRecognize(),
      close: () => Promise.resolve(),
    };
    let closed = false, ending = false, index = 0, revision = 0, startMs = 0;
    let finished: Promise<void> | undefined, settleFinish: (() => void) | undefined;
    let finishTimer: ReturnType<typeof setTimeout> | undefined;
    const prefix = randomUUID();
    const offsetMs = (offset: { seconds?: unknown; nanos?: number | null } | undefined) =>
      Number(offset?.seconds ?? 0) * 1000 + Number(offset?.nanos ?? 0) / 1e6;
    const close = () => {
      if (closed) return;
      closed = true;
      clearTimeout(finishTimer);
      settleFinish?.();
      client.stream.destroy();
      void client.close().catch(() => {});
    };
    const fail = () => { if (!closed) { close(); onError(); } };
    client.stream.on('error', fail);
    client.stream.on('end', () => { if (ending) close(); else fail(); });
    client.stream.on('data', (response: Response) => {
      if (closed) return;
      let parts: string[] = [], interimEnd = startMs, stability = 1;
      const publish = (text: string, endMs: number, isFinal: boolean, stable?: number) => {
        if (closed) return;
        if (text.length > 2000) { fail(); return; }
        onTranscript({ spanId: `${prefix}_${index}`, revision: ++revision, startMs, endMs, text, isFinal,
          ...(stable === undefined ? {} : { stability: stable }) });
        if (isFinal) { index++; revision = 0; startMs = endMs; }
      };
      const flushInterim = () => {
        if (parts.length) publish(parts.join(' '), interimEnd, false, stability);
        parts = []; stability = 1;
      };
      for (const result of response.results ?? []) {
        const text = result.alternatives?.[0]?.transcript?.trim();
        if (!text) continue;
        const endMs = Number(result.resultEndOffset?.seconds ?? 0) * 1000 + Number(result.resultEndOffset?.nanos ?? 0) / 1e6;
        if (!Number.isFinite(endMs) || endMs < startMs || endMs < interimEnd || text.length > 2000) { fail(); return; }
        const words = result.alternatives?.[0]?.words;
        // Word offsets preserve real silence and split speech separated by a pause,
        // even when the provider revises one recognition result across caller turns.
        if (result.isFinal && words?.length && words.every(w => w.word && w.startOffset && w.endOffset)) {
          flushInterim();
          const groups: typeof words[] = [];
          for (const word of words) {
            const previous = groups.at(-1)?.at(-1);
            if (!previous || offsetMs(word.startOffset) - offsetMs(previous.endOffset) >= 800) groups.push([]);
            groups.at(-1)!.push(word);
          }
          for (const [groupIndex, group] of groups.entries()) {
            const begin = offsetMs(group[0].startOffset), end = offsetMs(group.at(-1)!.endOffset);
            const content = groups.length === 1 ? text : group.map(w => w.word).join(' ');
            if (!Number.isFinite(begin) || !Number.isFinite(end) || begin < 0 || end < begin || content.length > 2000) { fail(); return; }
            const id = groupIndex === 0 ? `${prefix}_${index}` : `${prefix}_${index}_w${Math.round(begin)}`;
            const nextRevision = groupIndex === 0 ? ++revision : 1;
            onTranscript({ spanId: id, revision: nextRevision, startMs: begin, endMs: end, text: content,
              isFinal: !!result.isFinal, stability: result.stability ?? undefined });
          }
          if (result.isFinal) { index++; revision = 0; startMs = endMs; }
          interimEnd = endMs;
          continue;
        }
        if (result.isFinal) {
          flushInterim();
          if (closed) return;
          publish(text, endMs, true);
          if (closed) return;
          interimEnd = startMs;
        }
        else {
          parts.push(text); interimEnd = Math.max(startMs, endMs);
          stability = Math.min(stability, typeof result.stability === 'number' && Number.isFinite(result.stability) ? result.stability : 0);
        }
      }
      flushInterim();
    });
    try {
      if (!client.stream.write({
        recognizer: `projects/${project}/locations/global/recognizers/_`,
        streamingConfig: {
          config: { explicitDecodingConfig: { encoding: 'LINEAR16', sampleRateHertz: 16000, audioChannelCount: 1 },
            languageCodes: ['vi-VN'], model: 'long', features: { enableAutomaticPunctuation: true, enableWordTimeOffsets: true } },
          streamingFeatures: { interimResults: true },
        },
      })) { close(); throw new Error('stt_backpressure'); }
    } catch (error) { close(); throw error; }
    return {
      write(frame) { return !closed && !ending && frame.length === 1280 && client.stream.write({ audio: frame }); },
      finish() {
        if (finished) return finished;
        if (closed) return Promise.resolve();
        ending = true;
        finished = new Promise<void>(resolve => { settleFinish = resolve; });
        finishTimer = setTimeout(close, 1000).unref();
        try { client.stream.end(); } catch { fail(); }
        return finished;
      },
      close,
    };
  } };
}
