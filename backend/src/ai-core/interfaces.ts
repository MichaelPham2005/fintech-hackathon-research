import {
  InferenceSpanInput,
  PolicyDecision,
  ValidatedFinding,
} from "./contracts.js";

// ============================================================================
// Section 6 — Replaceable AI Core Contracts for MVP Integration
// Keeps STT adapters, Semantic Extractor adapters, and Knowledge registries
// decoupled from session state, deadline scheduling, and deterministic policy.
// ============================================================================

export interface SemanticExtractionRequest {
  jobId?: string;
  callId: string;
  consentEpoch: number;
  recentSpans: InferenceSpanInput[];
  priorActiveFindings: ValidatedFinding[];
  rollingSpans?: InferenceSpanInput[];
  timeoutMs: number;
  signal?: AbortSignal;
  syntheticDiagnostics?: boolean;
}

export interface SemanticExtractionResponse {
  /** Shared server admission time, included in the original decision deadline. */
  admissionWaitMs?: number;
  /** False when numeric token counters are compatibility defaults, not reported usage. */
  usageAvailable?: boolean;
  diagnostic?: {
    payload: string;
    rawText: string;
    finishReason: string | null;
    wireErrors: string[];
  };
  ok: boolean;
  httpStatus: number | null;
  timedOut: boolean;
  rateLimited: boolean;
  errorCode: string | null;
  wireValid: boolean;
  canonicalExtractionJson: string | null;
  retractedTargets: string[];
  inputTokens: number;
  outputTokens: number;
  thoughtsTokens: number;
  providerLatencyMs: number;
}

export interface SemanticExtractorAdapter {
  readonly adapterId: string;
  readonly promptVersion: string;
  extract(req: SemanticExtractionRequest): Promise<SemanticExtractionResponse>;
}

export interface ScheduledDecisionMetrics {
  diagnosticTrace?: Record<string, unknown>;
  jobId: string;
  spanReadyAtMonoMs: number;
  dispatchedAtMonoMs: number;
  completedAtMonoMs: number;
  queueAndCoalesceWaitMs: number;
  allocatedLlmBudgetMs: number;
  providerLatencyMs: number;
  validateReducePolicyMs: number;
  totalDecisionPathMs: number;
  within2sTarget: boolean;
  usedDegradedFallback: boolean;
  coalescedSpanCount: number;
  droppedByBackpressure: boolean;
  decision: PolicyDecision | null;
}
