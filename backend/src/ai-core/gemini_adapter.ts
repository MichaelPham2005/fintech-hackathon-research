import { performance } from 'node:perf_hooks';
import {
  buildCompactUserPayload,
  COMPACT_WIRE_RESPONSE_SCHEMA,
  expandCompactWireJsonToCanonical,
  PROMPT_VERSION_V2,
  SYSTEM_PROMPT_V2_COMPACT,
} from './extractor_v2_compact.js';
import {
  buildCompactUserPayloadV2_1,
  COMPACT_WIRE_SCHEMA_V2_1_JSON,
  parseAndExpandCompactWireV2_1,
  PROMPT_VERSION_V2_1,
  SYSTEM_PROMPT_V2_1_COMPACT,
} from './extractor_v2_1_compact.js';
import {
  SemanticExtractionRequest,
  SemanticExtractionResponse,
  SemanticExtractorAdapter,
} from './interfaces.js';

// ============================================================================
// Replaceable Gemini Flash-Lite Semantic Extractor Adapter
// Supports both legacy Compact v2.0 (for A/B regression comparison) and
// Hardened Compact v2.1 (recommended MVP contract).
// ============================================================================

export class GeminiCompactExtractorAdapter implements SemanticExtractorAdapter {
  public readonly adapterId: string;
  public readonly promptVersion: string;
  private readonly apiKey: string;
  private readonly modelId: string;
  private readonly variant: 'v2.0' | 'v2.1';

  constructor(params: {
    apiKey: string;
    modelId?: string;
    variant?: 'v2.0' | 'v2.1';
  }) {
    this.apiKey = params.apiKey;
    this.modelId = params.modelId ?? 'gemini-3.1-flash-lite';
    this.variant = params.variant ?? 'v2.1';
    this.promptVersion = this.variant === 'v2.1' ? PROMPT_VERSION_V2_1 : PROMPT_VERSION_V2;
    this.adapterId = `${this.modelId}__${this.variant}`;
  }

  public async extract(req: SemanticExtractionRequest): Promise<SemanticExtractionResponse> {
    const spansToSend = req.rollingSpans ?? req.recentSpans;
    const userPayload =
      this.variant === 'v2.1'
        ? buildCompactUserPayloadV2_1(spansToSend, req.priorActiveFindings)
        : buildCompactUserPayload(spansToSend, req.priorActiveFindings);

    const sysPrompt =
      this.variant === 'v2.1' ? SYSTEM_PROMPT_V2_1_COMPACT : SYSTEM_PROMPT_V2_COMPACT;
    const responseSchema =
      this.variant === 'v2.1' ? COMPACT_WIRE_SCHEMA_V2_1_JSON : COMPACT_WIRE_RESPONSE_SCHEMA;

    const controller = new AbortController();
    const onAbort = () => controller.abort();
    req.signal?.addEventListener('abort', onAbort, {once:true});
    if (req.signal?.aborted) controller.abort();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs);
    const t0 = performance.now();

    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.modelId)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: sysPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPayload }] }],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 1536,
              responseMimeType: 'application/json',
              responseSchema,
              thinkingConfig: { thinkingLevel: 'minimal' },
            },
          }),
          signal: controller.signal,
        }
      );
      const latencyMs = performance.now() - t0;
      const json: any = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return {
          ok: false,
          httpStatus: resp.status,
          timedOut: false,
          rateLimited: resp.status === 429,
          errorCode: json?.error?.status ?? `HTTP_${resp.status}`,
          wireValid: false,
          canonicalExtractionJson: null,
          retractedTargets: [],
          inputTokens: 0, usageAvailable: false,
          outputTokens: 0,
          thoughtsTokens: 0,
          providerLatencyMs: latencyMs,
        };
      }

      const rawText =
        json?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('') ?? '';
      const usage = json?.usageMetadata ?? {};
      const usageAvailable = Number.isSafeInteger(usage.promptTokenCount) && usage.promptTokenCount >= 0 &&
        Number.isSafeInteger(usage.candidatesTokenCount) && usage.candidatesTokenCount >= 0;
      const inputTokens = Number(usage.promptTokenCount ?? 0);
      const outputTokens = Number(usage.candidatesTokenCount ?? 0);
      const thoughtsTokens = Number(usage.thoughtsTokenCount ?? 0);

      if (json?.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
        return {...(req.syntheticDiagnostics ? {diagnostic:{payload:userPayload,rawText,finishReason:'MAX_TOKENS',wireErrors:['Provider output truncated']}} : {}),ok: true, httpStatus: resp.status, timedOut:false, rateLimited:false, errorCode:'OUTPUT_TRUNCATED', wireValid:false, canonicalExtractionJson:null, retractedTargets:[], inputTokens, usageAvailable, outputTokens, thoughtsTokens, providerLatencyMs:performance.now()-t0};
      }

      if (this.variant === 'v2.1') {
        const parsed = parseAndExpandCompactWireV2_1(rawText);
        return {
          ok: true,
          httpStatus: resp.status,
          timedOut: false,
          rateLimited: false,
          ...(req.syntheticDiagnostics ? {diagnostic:{payload:userPayload,rawText,finishReason:json?.candidates?.[0]?.finishReason ?? null,wireErrors:parsed.errors}} : {}),
          errorCode: parsed.wireValid ? null : 'WIRE_SCHEMA_INVALID',
          wireValid: parsed.wireValid,
          canonicalExtractionJson: parsed.canonicalJson,
          retractedTargets: parsed.retractedTargets,
          inputTokens, usageAvailable,
          outputTokens,
          thoughtsTokens,
          providerLatencyMs: latencyMs,
        };
      } else {
        try {
          const canonical = expandCompactWireJsonToCanonical(rawText);
          return {
            ok: true,
            httpStatus: resp.status,
            timedOut: false,
            rateLimited: false,
            errorCode: null,
            wireValid: true,
            canonicalExtractionJson: canonical,
            retractedTargets: [],
            inputTokens, usageAvailable,
            outputTokens,
            thoughtsTokens,
            providerLatencyMs: latencyMs,
          };
        } catch {
          return {
            ok: true,
            httpStatus: resp.status,
            timedOut: false,
            rateLimited: false,
            errorCode: 'WIRE_SCHEMA_INVALID',
            wireValid: false,
            canonicalExtractionJson: null,
            retractedTargets: [],
            inputTokens, usageAvailable,
            outputTokens,
            thoughtsTokens,
            providerLatencyMs: latencyMs,
          };
        }
      }
    } catch (err: any) {
      const latencyMs = performance.now() - t0;
      clearTimeout(timer);
      const isAbort = err?.name === 'AbortError';
      return {
        ok: false,
        httpStatus: null,
        timedOut: isAbort,
        rateLimited: false,
        errorCode: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
        wireValid: false,
        canonicalExtractionJson: null,
        retractedTargets: [],
        inputTokens: 0, usageAvailable: false,
        outputTokens: 0,
        thoughtsTokens: 0,
        providerLatencyMs: latencyMs,
      };
    } finally {
      req.signal?.removeEventListener('abort', onAbort);
      clearTimeout(timer);
    }
  }
}
