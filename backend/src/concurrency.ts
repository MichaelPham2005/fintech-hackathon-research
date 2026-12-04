import { performance } from 'node:perf_hooks';
import { z } from 'zod';
import type { SemanticExtractorAdapter } from './ai-core/interfaces.js';

export const concurrencyLimitsSchema = z.object({
  aiMaxConcurrent: z.number().int().positive().default(3),
  aiMaxQueued: z.number().int().nonnegative().default(6),
  sttMaxStreams: z.number().int().positive().default(3),
  sttMaxUploads: z.number().int().positive().default(2),
  callerMaxConcurrent: z.number().int().positive().default(3),
  ttsMaxConcurrent: z.number().int().positive().default(3),
  playbackMaxConcurrent: z.number().int().positive().default(3),
}).strict();
export type ConcurrencyLimits = z.input<typeof concurrencyLimitsSchema>;

class AdmissionError extends Error {
  constructor(readonly code: 'CAPACITY_EXCEEDED' | 'QUEUE_TIMEOUT') { super(code); }
}

export class ConcurrencyGate {
  private active = 0;
  private readonly pending: { grant: () => void }[] = [];

  constructor(private readonly maxActive: number, private readonly maxQueued = 0) {
    if (!Number.isSafeInteger(maxActive) || maxActive < 1 ||
        !Number.isSafeInteger(maxQueued) || maxQueued < 0)
      throw new Error('Invalid concurrency limits');
  }

  tryAcquire(): (() => void) | undefined {
    if (this.active >= this.maxActive || this.pending.length) return undefined;
    return this.permit();
  }

  async acquire(signal: AbortSignal | undefined, waitMs: number): Promise<() => void> {
    signal?.throwIfAborted();
    const release = this.tryAcquire();
    if (release) return release;
    if (!Number.isFinite(waitMs) || waitMs <= 0) throw new AdmissionError('QUEUE_TIMEOUT');
    if (this.pending.length >= this.maxQueued) throw new AdmissionError('CAPACITY_EXCEEDED');
    const deadline = performance.now() + waitMs;
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', aborted);
      };
      const cancel = (reason: unknown) => {
        const index = this.pending.indexOf(entry);
        if (index < 0) return;
        this.pending.splice(index, 1);
        cleanup();
        reject(reason);
      };
      const aborted = () => cancel(signal!.reason);
      const entry = {
        grant: () => {
          cleanup();
          if (signal?.aborted) reject(signal.reason);
          else if (performance.now() >= deadline) reject(new AdmissionError('QUEUE_TIMEOUT'));
          else resolve(this.permit());
        },
      };
      const timer = setTimeout(() => cancel(new AdmissionError('QUEUE_TIMEOUT')), waitMs);
      this.pending.push(entry);
      signal?.addEventListener('abort', aborted, { once: true });
    });
  }

  private permit(): () => void {
    this.active++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.active--;
      while (this.active < this.maxActive && this.pending.length)
        this.pending.shift()!.grant();
    };
  }
}

export function limitSemanticExtractor(
  adapter: SemanticExtractorAdapter,
  gate: ConcurrencyGate,
): SemanticExtractorAdapter {
  return {
    adapterId: adapter.adapterId,
    promptVersion: adapter.promptVersion,
    async extract(request) {
      const start = performance.now();
      let release: (() => void) | undefined;
      try {
        release = await gate.acquire(request.signal, request.timeoutMs - 350);
        const admissionWaitMs = performance.now() - start;
        const timeoutMs = Math.floor(request.timeoutMs - admissionWaitMs);
        request.signal?.throwIfAborted();
        if (timeoutMs < 350) throw new AdmissionError('QUEUE_TIMEOUT');
        return {
          ...await adapter.extract({ ...request, timeoutMs }),
          admissionWaitMs,
        };
      } catch (error) {
        if (!(error instanceof AdmissionError)) throw error;
        return {
          ok: false, httpStatus: 503, timedOut: error.code === 'QUEUE_TIMEOUT',
          rateLimited: false, errorCode: 'AI_' + error.code, wireValid: false,
          canonicalExtractionJson: null, retractedTargets: [], usageAvailable: false,
          inputTokens: 0, outputTokens: 0, thoughtsTokens: 0, providerLatencyMs: 0,
          admissionWaitMs: performance.now() - start,
        };
      } finally {
        // An aborted caller does not prove that the underlying provider has stopped.
        release?.();
      }
    },
  };
}
