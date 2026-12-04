import { performance } from 'node:perf_hooks';
import { GoogleAuth } from 'google-auth-library';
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
// Supports Gemini Developer API ("gemini") and Google Cloud Vertex AI ("vertex")
// with automatic fallback when the alternate provider is configured.
// ============================================================================

export type GeminiProviderKind = 'gemini' | 'vertex';

export class GeminiCompactExtractorAdapter implements SemanticExtractorAdapter {
  public readonly adapterId: string;
  public readonly promptVersion: string;
  private readonly apiKey?: string;
  private readonly modelId: string;
  private readonly variant: 'v2.0' | 'v2.1';
  private readonly provider: GeminiProviderKind;
  private readonly fallbackProvider?: GeminiProviderKind;
  private readonly vertexProject?: string;
  private readonly vertexLocation: string;
  private readonly vertexModelId: string;
  private vertexAuth?: GoogleAuth;
  private vertexReady?: ReturnType<GoogleAuth['getClient']>;

  constructor(params: {
    apiKey?: string;
    modelId?: string;
    variant?: 'v2.0' | 'v2.1';
    provider?: GeminiProviderKind;
    vertexProject?: string;
    vertexLocation?: string;
    vertexModelId?: string;
    fallbackProvider?: GeminiProviderKind | 'none';
  }) {
    this.apiKey = params.apiKey?.trim() || undefined;
    this.modelId = params.modelId ?? 'gemini-3.1-flash-lite';
    this.variant = params.variant ?? 'v2.1';
    this.provider = params.provider ?? 'gemini';
    this.vertexProject = params.vertexProject?.trim() || undefined;
    this.vertexLocation = params.vertexLocation?.trim() || 'global';
    this.vertexModelId = params.vertexModelId?.trim() || this.modelId;

    if (params.fallbackProvider === 'none') {
      this.fallbackProvider = undefined;
    } else if (params.fallbackProvider && params.fallbackProvider !== this.provider) {
      this.fallbackProvider = this.isConfigured(params.fallbackProvider)
        ? params.fallbackProvider
        : undefined;
    } else {
      const other: GeminiProviderKind = this.provider === 'gemini' ? 'vertex' : 'gemini';
      this.fallbackProvider = this.isConfigured(other) ? other : undefined;
    }

    this.promptVersion = this.variant === 'v2.1' ? PROMPT_VERSION_V2_1 : PROMPT_VERSION_V2;
    this.adapterId = `${this.modelId}__${this.variant}`;
    if (this.isConfigured('vertex') &&
      (this.provider === 'vertex' || this.fallbackProvider === 'vertex')) {
      // Start credential discovery and token acquisition before the first turn.
      // A temporary startup failure must not poison later requests.
      void this.getVertexClient().catch(() => {});
    }
  }

  private getVertexClient(): ReturnType<GoogleAuth['getClient']> {
    if (!this.vertexReady) {
      this.vertexAuth ??= new GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
      this.vertexReady = this.vertexAuth.getClient().then(async (client) => {
        const tokenRes = await client.getAccessToken();
        const token = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token;
        if (!token) throw new Error('Vertex AI access token unavailable');
        return client;
      }).catch((error) => {
        this.vertexReady = undefined;
        throw error;
      });
    }
    return this.vertexReady;
  }

  private isConfigured(kind: GeminiProviderKind): boolean {
    return kind === 'gemini' ? !!this.apiKey : !!this.vertexProject;
  }

  private async callProvider(
    kind: GeminiProviderKind,
    bodyStr: string,
    signal: AbortSignal,
  ): Promise<Response> {
    if (kind === 'vertex') {
      if (!this.vertexProject) throw new Error('Vertex AI GOOGLE_CLOUD_PROJECT missing');
      signal.throwIfAborted();
      const client = await this.getVertexClient();
      signal.throwIfAborted();
      const tokenRes = await client.getAccessToken();
      signal.throwIfAborted();
      const token = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token;
      if (!token) throw new Error('Vertex AI access token unavailable');
      const host =
        this.vertexLocation === 'global'
          ? 'aiplatform.googleapis.com'
          : `${this.vertexLocation}-aiplatform.googleapis.com`;
      const url = `https://${host}/v1/projects/${encodeURIComponent(this.vertexProject)}/locations/${encodeURIComponent(this.vertexLocation)}/publishers/google/models/${encodeURIComponent(this.vertexModelId)}:generateContent`;
      return fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: bodyStr,
        signal,
      });
    }
    if (!this.apiKey) throw new Error('GEMINI_API_KEY missing');
    signal.throwIfAborted();
    return fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.modelId)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: bodyStr,
        signal,
      },
    );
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

    const bodyStr = JSON.stringify({
      systemInstruction: { parts: [{ text: sysPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPayload }] }],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 1536,
        responseMimeType: 'application/json',
        responseSchema,
        thinkingConfig: { thinkingLevel: 'minimal' },
      },
    });

    const controller = new AbortController();
    const onAbort = () => controller.abort();
    req.signal?.addEventListener('abort', onAbort, { once: true });
    if (req.signal?.aborted) controller.abort();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs);
    const t0 = performance.now();

    try {
      let resp: Response | undefined;
      let primaryErr: unknown;
      try {
        resp = await this.callProvider(this.provider, bodyStr, controller.signal);
      } catch (err) {
        primaryErr = err;
      }

      const canFallback =
        !!this.fallbackProvider &&
        !controller.signal.aborted &&
        req.timeoutMs - (performance.now() - t0) >= 300;

      if (canFallback && (!resp || !resp.ok)) {
        const reason = resp
          ? `HTTP_${resp.status}`
          : primaryErr instanceof Error
            ? primaryErr.message
            : 'network_error';
        console.warn(
          '[ai-core] %s failed (%s), falling back to %s',
          this.provider,
          reason,
          this.fallbackProvider,
        );
        try {
          resp = await this.callProvider(this.fallbackProvider!, bodyStr, controller.signal);
          primaryErr = undefined;
        } catch (fallbackErr) {
          if (!resp) throw fallbackErr;
        }
      }

      if (!resp) throw primaryErr ?? new Error('No provider response');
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
          inputTokens: 0,
          usageAvailable: false,
          outputTokens: 0,
          thoughtsTokens: 0,
          providerLatencyMs: latencyMs,
        };
      }

      const rawText =
        json?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('') ?? '';
      const usage = json?.usageMetadata ?? {};
      const usageAvailable =
        Number.isSafeInteger(usage.promptTokenCount) &&
        usage.promptTokenCount >= 0 &&
        Number.isSafeInteger(usage.candidatesTokenCount) &&
        usage.candidatesTokenCount >= 0;
      const inputTokens = Number(usage.promptTokenCount ?? 0);
      const outputTokens = Number(usage.candidatesTokenCount ?? 0);
      const thoughtsTokens = Number(usage.thoughtsTokenCount ?? 0);

      if (json?.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
        return {
          ...(req.syntheticDiagnostics
            ? {
                diagnostic: {
                  payload: userPayload,
                  rawText,
                  finishReason: 'MAX_TOKENS',
                  wireErrors: ['Provider output truncated'],
                },
              }
            : {}),
          ok: true,
          httpStatus: resp.status,
          timedOut: false,
          rateLimited: false,
          errorCode: 'OUTPUT_TRUNCATED',
          wireValid: false,
          canonicalExtractionJson: null,
          retractedTargets: [],
          inputTokens,
          usageAvailable,
          outputTokens,
          thoughtsTokens,
          providerLatencyMs: performance.now() - t0,
        };
      }

      if (this.variant === 'v2.1') {
        const parsed = parseAndExpandCompactWireV2_1(rawText);
        return {
          ok: true,
          httpStatus: resp.status,
          timedOut: false,
          rateLimited: false,
          ...(req.syntheticDiagnostics
            ? {
                diagnostic: {
                  payload: userPayload,
                  rawText,
                  finishReason: json?.candidates?.[0]?.finishReason ?? null,
                  wireErrors: parsed.errors,
                },
              }
            : {}),
          errorCode: parsed.wireValid ? null : 'WIRE_SCHEMA_INVALID',
          wireValid: parsed.wireValid,
          canonicalExtractionJson: parsed.canonicalJson,
          retractedTargets: parsed.retractedTargets,
          inputTokens,
          usageAvailable,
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
            inputTokens,
            usageAvailable,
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
            inputTokens,
            usageAvailable,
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
        inputTokens: 0,
        usageAvailable: false,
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
