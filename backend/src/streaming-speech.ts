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
type Response = { results?: { alternatives?: { transcript?: string | null }[] | null;
  isFinal?: boolean | null; stability?: number | null; resultEndOffset?: { seconds?: unknown; nanos?: number | null } | null }[] | null };
type Transport = {
  stream: { on(name: string, callback: (...args: any[]) => void): unknown;
    write(value: unknown): boolean; end(): unknown; destroy(): unknown };
  close(): Promise<unknown>;
};

/** Each authenticated audio socket owns one stream; never queues or retains PCM. */
export function createGoogleStreamingSpeech(project: string, transport?: () => Transport): StreamingSpeech {
  if (!project.trim()) throw new Error('GOOGLE_CLOUD_PROJECT missing');
  return { open(onTranscript, onError) {
    const client = transport ? transport() : (() => {
      const speech = new v2.SpeechClient({ apiEndpoint: 'speech.googleapis.com' });
      return { stream: speech._streamingRecognize(), close: () => speech.close() };
    })();
    let closed = false, ending = false, index = 0, revision = 0, startMs = 0;
    let finished: Promise<void> | undefined, settleFinish: (() => void) | undefined;
    let finishTimer: ReturnType<typeof setTimeout> | undefined;
    const prefix = randomUUID();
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
            languageCodes: ['vi-VN'], model: 'long', features: { enableAutomaticPunctuation: true } },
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
