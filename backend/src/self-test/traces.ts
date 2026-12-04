import { randomUUID } from "node:crypto";
import { z } from "zod";
import type {
  ScheduledDecisionMetrics,
  SemanticExtractionResponse,
  SemanticExtractorAdapter,
} from "../ai-core/interfaces.js";

const bounded = z.string().max(32768);
export const traceDiagnosticsSchema = z
  .object({
    input: bounded,
    rawModelOutput: bounded.nullable(),
    canonicalOutput: bounded.nullable(),
    validation: bounded.nullable(),
    stateBefore: bounded.nullable(),
    stateAfter: bounded.nullable(),
    policyDecision: bounded.nullable(),
    jobId: bounded.nullable(),
    finishReason: bounded.nullable(),
    usedDegradedFallback: z.boolean(),
    analysisIntervalMs: z.number().finite().nonnegative().optional(),
    cadenceWaitMs: z.number().finite().nonnegative().optional(),
    transcriptToDecisionMs: z.number().finite().nonnegative().optional(),
  })
  .strict();
const bound = (text: string) =>
  text.length <= 32768 ? text : text.slice(0, 32740) + "\n[TRUNCATED]";
const formatted = (value: unknown): string | null => {
  if (value === undefined || value === null) return null;
  if (typeof value === "string") {
    try {
      return bound(JSON.stringify(JSON.parse(value), null, 2));
    } catch {
      return bound(value);
    }
  }
  return bound(JSON.stringify(value, null, 2));
};
export const traceSchema = z
  .object({
    id: z.string().uuid(),
    at: z.string().datetime(),
    stage: z.literal("semantic_analysis"),
    status: z.enum(["ok", "error"]),
    model: z.string(),
    promptVersion: z.string(),
    latencyMs: z.number().finite().nonnegative(),
    inputTokens: z.number().int().nonnegative().nullable(),
    outputTokens: z.number().int().nonnegative().nullable(),
    errorCode: z.string().nullable(),
    httpStatus: z.number().int().nullable(),
    wireValid: z.boolean(),
    diagnostics: traceDiagnosticsSchema.optional(),
  })
  .strict();
export const tracesResponseSchema = z
  .object({ traces: z.array(traceSchema).max(64) })
  .strict();
type Trace = z.infer<typeof traceSchema>;

const tokens = (value: number | undefined) =>
  Number.isSafeInteger(value) && value! >= 0 ? value! : null;
// Only machine codes may cross this boundary, never arbitrary provider messages.
const errorCode = (
  value: string | null | undefined,
  fallback: string | null,
) =>
  typeof value === "string" && /^[A-Z][A-Z0-9_]{0,79}$/.test(value)
    ? value
    : fallback;

/** Run-local metadata by default; explicit private diagnostic consent enables bounded content. */
export class LocalExtractionTraces {
  private readonly records: Trace[] = [];
  private revoked = false;
  private captureDiagnostics = false;
  private readonly jobs = new Map<string, Trace>();

  setDiagnosticCapture(enabled: boolean) {
    this.captureDiagnostics = enabled;
  }

  apply(
    metrics: ScheduledDecisionMetrics,
    timing?: {
      analysisIntervalMs: number;
      cadenceWaitMs: number;
      transcriptToDecisionMs: number;
    },
  ) {
    if (this.revoked || !this.captureDiagnostics) return;
    const trace = this.jobs.get(metrics.jobId);
    if (!trace?.diagnostics || !metrics.diagnosticTrace) return;
    const detail = metrics.diagnosticTrace;
    Object.assign(trace.diagnostics, {
      validation: formatted(detail.validation),
      stateBefore: formatted(detail.stateBefore),
      stateAfter: formatted(detail.stateAfter),
      policyDecision: formatted(detail.decision),
      usedDegradedFallback: metrics.usedDegradedFallback,
      ...timing,
    });
  }

  snapshot() {
    return tracesResponseSchema.parse({ traces: this.records });
  }

  clear() {
    this.revoked = true;
    this.records.length = 0;
    this.jobs.clear();
  }

  wrap(
    adapter: SemanticExtractorAdapter,
    model = adapter.adapterId,
  ): SemanticExtractorAdapter {
    return {
      adapterId: adapter.adapterId,
      promptVersion: adapter.promptVersion,
      extract: async (request) => {
        const start = performance.now();
        const capture =
          this.captureDiagnostics && request.syntheticDiagnostics === true;
        let completed = false;
        const record = (
          result?: SemanticExtractionResponse,
          failure?: string,
        ) => {
          if (completed) return;
          completed = true;
          if (this.revoked) return;
          const ok = !!result?.ok && result.wireValid && !result.timedOut;
          const trace = traceSchema.parse({
            id: randomUUID(),
            at: new Date().toISOString(),
            stage: "semantic_analysis",
            status: ok ? "ok" : "error",
            model,
            promptVersion: adapter.promptVersion,
            latencyMs: Math.max(0, performance.now() - start),
            inputTokens:
              result?.usageAvailable === false
                ? null
                : tokens(result?.inputTokens),
            outputTokens:
              result?.usageAvailable === false
                ? null
                : tokens(result?.outputTokens),
            errorCode: errorCode(
              result?.errorCode,
              failure ??
                (ok ? null : result?.timedOut ? "TIMEOUT" : "EXTRACTOR_ERROR"),
            ),
            httpStatus: Number.isInteger(result?.httpStatus)
              ? result!.httpStatus
              : null,
            wireValid: result?.wireValid === true,
            ...(capture
              ? {
                  diagnostics: {
                    input:
                      formatted(
                        result?.diagnostic?.payload ?? {
                          recentSpans: request.recentSpans,
                          priorActiveFindings: request.priorActiveFindings,
                        },
                      ) ?? "{}",
                    rawModelOutput: formatted(result?.diagnostic?.rawText),
                    canonicalOutput: formatted(result?.canonicalExtractionJson),
                    validation: null,
                    stateBefore: null,
                    stateAfter: null,
                    policyDecision: null,
                    jobId: request.jobId ?? null,
                    finishReason: formatted(result?.diagnostic?.finishReason),
                    usedDegradedFallback: false,
                  },
                }
              : {}),
          });
          this.records.push(trace);
          if (capture && request.jobId) this.jobs.set(request.jobId, trace);
          if (this.records.length > 64) {
            const removed = this.records.shift();
            if (removed?.diagnostics?.jobId)
              this.jobs.delete(removed.diagnostics.jobId);
          }
        };
        const aborted = () => record(undefined, "TIMEOUT");
        request.signal?.addEventListener("abort", aborted, { once: true });
        try {
          if (request.signal?.aborted) aborted();
          request.signal?.throwIfAborted();
          const result = await adapter.extract(request);
          record(result);
          return result;
        } catch (error) {
          record(undefined, "EXTRACTOR_ERROR");
          throw error;
        } finally {
          request.signal?.removeEventListener("abort", aborted);
        }
      },
    };
  }
}
