import { performance } from "node:perf_hooks";
import { InferenceSpanInput } from "./contracts.js";
import { CompiledKnowledgeBase } from "./kb_compiler.js";
import { hasActionableLexicalSignal } from "./deterministic_signals.js";
import { validateExtractionOutput } from "./validator.js";
import { AuthoritativeSessionStateManager } from "./state_reducer.js";
import {
  ScheduledDecisionMetrics,
  SemanticExtractorAdapter,
} from "./interfaces.js";
import { runSafeDegradedFallback } from "./safe_fallback.js";

// ============================================================================
// Section 5 & 6 — Deadline-Aware Single-Stateful-Hybrid Session Coordinator
// Enforces the <= 2,000 ms AI Decision Target END-TO-END across:
//   Queueing / Coalescing + LLM Request + Wire/Quote Validation + State Reducer + Policy
// Key Hardening:
// - Never uses a static 2,100 ms LLM timeout! Instead computes:
//     remainingLlmBudgetMs = totalDecisionBudgetMs (2000ms) - queueAndCoalesceElapsedMs - postProcReserveMs (60ms)
// - Bounded per-session queue: max 1 in-flight LLM call + 1 coalesced pending batch.
// - Supports both Immediate Event-Driven (`coalesceWindowMs = 0`) and Coalesced (`coalesceWindowMs = 280`).
// ============================================================================

export interface DeadlineCoordinatorConfig {
  totalDecisionBudgetMs: number; // Default: 2000 ms (GAC01 p95 target)
  minLlmTimeoutMs: number; // Default: 350 ms (below this, skip straight to safe degraded fallback)
  postProcReserveMs: number; // Default: 60 ms reserved for validation + reducer + policy
  captureSyntheticDiagnostics: boolean; // Opt-in for feasibility data or explicitly consented private engine diagnostics.
  coalesceWindowMs: number; // 0 for pure event-driven, or e.g. 180-280ms for burst coalescing
  rollingContextMaxSpans: number; // Default: 4 recent spans alongside structured state
}

export const DEFAULT_DEADLINE_CONFIG: DeadlineCoordinatorConfig = {
  captureSyntheticDiagnostics: false,
  totalDecisionBudgetMs: 2000,
  minLlmTimeoutMs: 350,
  postProcReserveMs: 60,
  coalesceWindowMs: 180,
  rollingContextMaxSpans: 4,
};

interface PendingBatch {
  firstArrivalMonoMs: number;
  spans: Map<string, InferenceSpanInput>; // Deduplicates/supersedes rapid STT revisions of same spanId!
  timer: NodeJS.Timeout | null;
  rejecters: ((error: Error) => void)[];
  resolvers: ((m: ScheduledDecisionMetrics) => void)[];
}

export class StatefulHybridSessionCoordinator {
  public readonly stateManager: AuthoritativeSessionStateManager;
  public readonly allAuthorizedSpans = new Map<string, InferenceSpanInput>();
  public readonly metricsLog: ScheduledDecisionMetrics[] = [];

  private readonly extractor: SemanticExtractorAdapter;
  private readonly cfg: DeadlineCoordinatorConfig;
  private inFlight = false;
  private batching = false;
  private pending: PendingBatch | null = null;
  private jobSeq = 0;
  private revoked = false;
  private retiredSpans = new Set<string>();
  private readonly observedRevisions = new Map<string, number>();

  public observeRevision(span: InferenceSpanInput) {
    this.observedRevisions.set(span.spanId, span.revision);
    for (const finding of this.stateManager.findings) {
      if (
        finding.status === "ACTIVE" &&
        finding.evidence.some(
          (e) => e.spanId === span.spanId && e.revision < span.revision,
        )
      )
        finding.status = "RETRACTED";
    }
  }
  private consents = new Set<string>();
  private readonly syntheticCaller: boolean;
  private activeController: AbortController | null = null;
  private activeBatch: PendingBatch | null = null;

  public grantConsent(role: "PROTECTED_USER" | "REMOTE_PARTICIPANT"): void {
    if (this.revoked)
      throw new Error("Consent session revoked; create a new session");
    this.consents.add(role);
    this.stateManager.protectionActive =
      this.consents.has("PROTECTED_USER") &&
      (this.syntheticCaller || this.consents.has("REMOTE_PARTICIPANT"));
  }

  constructor(params: {
    callId: string;
    kb: CompiledKnowledgeBase;
    extractor: SemanticExtractorAdapter;
    config?: Partial<DeadlineCoordinatorConfig>;
    /** Server-selected only. The Self-Test runner exclusively authors caller spans. */
    sourceMode?: "self_test_script";
  }) {
    this.stateManager = new AuthoritativeSessionStateManager(
      params.callId,
      params.kb,
    );
    this.stateManager.protectionActive = false;
    this.syntheticCaller = params.sourceMode === "self_test_script";
    this.extractor = params.extractor;
    this.cfg = { ...DEFAULT_DEADLINE_CONFIG, ...(params.config ?? {}) };
  }

  public setDiagnosticCapture(enabled: boolean): void {
    this.cfg.captureSyntheticDiagnostics = enabled;
  }

  /** Admit a cadence snapshot atomically before dispatch, including urgent spans. */
  public ingestSpans(
    spans: InferenceSpanInput[],
  ): Promise<ScheduledDecisionMetrics[]> {
    this.batching = true;
    const tasks = spans.map((span) => this.ingestSpan(span));
    this.batching = false;
    void this.flushNextBatch();
    return Promise.all(tasks);
  }

  public revokeConsent(): void {
    this.revoked = true;
    this.consents.clear();
    this.activeController?.abort();
    for (const reject of this.activeBatch?.rejecters ?? [])
      reject(new Error("Consent revoked"));
    this.metricsLog.length = 0;
    if (this.pending?.timer) {
      clearTimeout(this.pending.timer);
    }
    for (const reject of this.pending?.rejecters ?? [])
      reject(new Error("Consent revoked"));
    this.pending = null;
    this.stateManager.revokeConsent();
    this.allAuthorizedSpans.clear();
    this.retiredSpans.clear();
    this.observedRevisions.clear();
  }

  /**
   * Ingests a usable normalized span (or updated revision of an existing span).
   * Coalesces rapid STT revisions / micro-bursts in the pending slot while respecting
   * the strict 2,000ms total decision deadline measured from `firstArrivalMonoMs`.
   */
  public ingestSpan(
    span: InferenceSpanInput,
  ): Promise<ScheduledDecisionMetrics> {
    if (!this.stateManager.protectionActive)
      return Promise.reject(new Error("Consent inactive"));
    if (this.retiredSpans.has(span.spanId))
      return Promise.reject(new Error("Retired transcript span"));
    if (
      this.retiredSpans.size >= 8192 ||
      this.stateManager.findings.length >= 2040
    )
      return Promise.reject(
        new Error("Session capacity exhausted; analysis degraded"),
      );
    if (
      span.textRedacted.length > 12000 ||
      (this.pending &&
        (this.pending.resolvers.length >= 128 ||
          (!this.pending.spans.has(span.spanId) &&
            this.pending.spans.size >= 32)))
    ) {
      return Promise.reject(new Error("Queue overload"));
    }
    const previous = this.allAuthorizedSpans.get(span.spanId);
    if (previous && previous.revision >= span.revision)
      return Promise.reject(new Error("Stale transcript revision"));
    const arrivalMono = performance.now();
    this.allAuthorizedSpans.set(span.spanId, span);
    while (this.allAuthorizedSpans.size > 256) {
      const oldest = this.allAuthorizedSpans.keys().next().value!;
      this.retiredSpans.add(oldest);
      this.allAuthorizedSpans.delete(oldest);
    }

    return new Promise<ScheduledDecisionMetrics>((resolve, reject) => {
      const urgentHint = hasActionableLexicalSignal(span);

      if (!this.pending) {
        this.pending = {
          firstArrivalMonoMs: arrivalMono,
          spans: new Map([[span.spanId, span]]),
          timer: null,
          resolvers: [resolve],
          rejecters: [reject],
        };
      } else {
        // Coalesce into existing pending batch (replaces older revision of same spanId automatically!)
        this.pending.spans.set(span.spanId, span);
        this.pending.resolvers.push(resolve);
        this.pending.rejecters.push(reject);
      }

      if (this.inFlight || this.batching) {
        // Already 1 in-flight LLM call; pending batch will flush immediately when in-flight finishes
        return;
      }

      const waitMs = urgentHint ? 0 : this.cfg.coalesceWindowMs;
      if (waitMs <= 0) {
        if (this.pending.timer) {
          clearTimeout(this.pending.timer);
          this.pending.timer = null;
        }
        void this.flushNextBatch();
      } else if (!this.pending.timer) {
        this.pending.timer = setTimeout(() => {
          if (this.pending) this.pending.timer = null;
          void this.flushNextBatch();
        }, waitMs);
      }
    });
  }

  private async flushNextBatch(): Promise<void> {
    if (this.inFlight || !this.pending) return;

    const batch = this.pending;
    if (batch.timer) clearTimeout(batch.timer);
    this.pending = null;
    this.inFlight = true;
    this.activeBatch = batch;
    const controller = new AbortController();
    this.activeController = controller;

    const jobId = `job_${this.stateManager.callId}_${++this.jobSeq}`;
    const dispatchMono = performance.now();
    const queueWaitMs = dispatchMono - batch.firstArrivalMonoMs;
    const remainingForLlmMs =
      this.cfg.totalDecisionBudgetMs - queueWaitMs - this.cfg.postProcReserveMs;

    const batchSpans = Array.from(batch.spans.values());
    const allSpansOrdered = Array.from(this.allAuthorizedSpans.values()).filter(
      (span) => span.revision >= (this.observedRevisions.get(span.spanId) ?? 0),
    );
    const recentWindow = allSpansOrdered.slice(
      -this.cfg.rollingContextMaxSpans,
    );
    const recentMerged = Array.from(
      new Map(
        [...recentWindow, ...batchSpans].map((s) => [s.spanId, s]),
      ).values(),
    );
    const watermarkMs = Math.max(...recentMerged.map((s) => s.endMs), 0);
    const epochAtDispatch = this.stateManager.consentEpoch;
    const stateBefore = this.cfg.captureSyntheticDiagnostics
      ? structuredClone(this.stateManager.findings)
      : undefined;
    let providerDiagnostic: unknown = null;

    let providerLatencyMs = 0;
    let admissionWaitMs = 0;
    let usedDegradedFallback = false;
    let droppedByBackpressure = false;
    let rawCanonicalJson: string;
    let retractedTargets: string[] = [];

    if (remainingForLlmMs < this.cfg.minLlmTimeoutMs) {
      // Queue backpressure consumed almost the entire 2s deadline -> fail safe immediately without waiting on network!
      usedDegradedFallback = true;
      droppedByBackpressure = true;
      rawCanonicalJson = JSON.stringify(runSafeDegradedFallback(batchSpans));
    } else {
      let deadlineTimer: NodeJS.Timeout | undefined;
      const llmRes = await Promise.race([
        this.extractor.extract({
          jobId,
          callId: this.stateManager.callId,
          consentEpoch: epochAtDispatch,
          recentSpans: recentMerged,
          priorActiveFindings: this.stateManager.findings.filter(
            (f) =>
              f.status === "ACTIVE" &&
              f.evidence.every(
                (e) =>
                  e.revision >= (this.observedRevisions.get(e.spanId) ?? 0),
              ),
          ),
          timeoutMs: Math.floor(remainingForLlmMs),
          signal: controller.signal,
          syntheticDiagnostics: this.cfg.captureSyntheticDiagnostics,
        }),
        new Promise<null>((resolve) => {
          deadlineTimer = setTimeout(
            () => {
              controller.abort();
              resolve(null);
            },
            Math.max(0, remainingForLlmMs),
          );
          controller.signal.addEventListener("abort", () => resolve(null), {
            once: true,
          });
        }),
      ]).catch(() => null);
      if (deadlineTimer) clearTimeout(deadlineTimer);
      if (
        !this.stateManager.protectionActive ||
        epochAtDispatch !== this.stateManager.consentEpoch
      ) {
        this.inFlight = false;
        this.activeBatch = null;
        this.activeController = null;
        return;
      }
      if (this.cfg.captureSyntheticDiagnostics) providerDiagnostic = llmRes;
      admissionWaitMs = llmRes?.admissionWaitMs ?? 0;
      droppedByBackpressure = llmRes?.errorCode === "AI_CAPACITY_EXCEEDED" ||
        llmRes?.errorCode === "AI_QUEUE_TIMEOUT";
      providerLatencyMs = llmRes?.providerLatencyMs ?? remainingForLlmMs;

      if (
        performance.now() - batch.firstArrivalMonoMs <
          this.cfg.totalDecisionBudgetMs - this.cfg.postProcReserveMs &&
        llmRes?.ok &&
        llmRes.wireValid &&
        llmRes.canonicalExtractionJson
      ) {
        rawCanonicalJson = llmRes.canonicalExtractionJson;
        retractedTargets = llmRes.retractedTargets;
      } else {
        usedDegradedFallback = true;
        rawCanonicalJson = JSON.stringify(runSafeDegradedFallback(batchSpans));
      }
    }

    const staleSnapshot = recentMerged.some(
      (s) =>
        this.allAuthorizedSpans.get(s.spanId)?.revision !== s.revision ||
        (this.observedRevisions.get(s.spanId) ?? s.revision) > s.revision,
    );
    const postStartMono = performance.now();
    const val = validateExtractionOutput({
      rawJsonText: rawCanonicalJson,
      authorizedSpans: allSpansOrdered,
      callId: this.stateManager.callId,
      observedAtMs: watermarkMs,
      stateVersion: this.stateManager.stateVersion + 1,
      consentEpoch: epochAtDispatch,
      sourcePath: usedDegradedFallback ? "SAFE_DEGRADED_FALLBACK" : "FAST_LLM",
    });

    const analysisDegraded =
      staleSnapshot ||
      usedDegradedFallback ||
      !val.schemaValid ||
      val.rejectedFindingCount > 0 ||
      !!val.parsedExtraction?.truncated;
    // Real-pipeline Self-Test reports missing decisions explicitly. Its next
    // model request may reconsider the transcript, but must not inherit an
    // unpublished fallback guess or the accepted subset of an invalid response.
    const discardFindings =
      staleSnapshot || (this.syntheticCaller && analysisDegraded);
    const commitRes = this.stateManager.commit({
      jobId,
      sourcePath: usedDegradedFallback ? "SAFE_DEGRADED_FALLBACK" : "FAST_LLM",
      jobConsentEpoch: epochAtDispatch,
      inputWatermarkMs: watermarkMs,
      baseStateVersion: this.stateManager.stateVersion,
      validatedFindings: discardFindings ? [] : val.validatedFindings,
      retractedSpanIds: val.retractedTargets,
      updatedSpans: batchSpans,
      modelUncertainties: val.parsedExtraction?.uncertainties,
      analysisDegraded,
    });

    const completedMono = performance.now();
    const validateReducePolicyMs = completedMono - postStartMono;
    const totalDecisionPathMs = completedMono - batch.firstArrivalMonoMs;

    const metrics: ScheduledDecisionMetrics = {
      ...(this.cfg.captureSyntheticDiagnostics
        ? {
            diagnosticTrace: {
              transcriptSnapshot: recentMerged,
              stateBefore,
              provider: providerDiagnostic,
              canonicalJson: rawCanonicalJson,
              validation: val,
              staleSnapshot,
              stateAfter: structuredClone(this.stateManager.findings),
              decision: commitRes.decision,
              usedDegradedFallback,
            },
          }
        : {}),
      jobId,
      spanReadyAtMonoMs: Number(batch.firstArrivalMonoMs.toFixed(2)),
      dispatchedAtMonoMs: Number(dispatchMono.toFixed(2)),
      completedAtMonoMs: Number(completedMono.toFixed(2)),
      queueAndCoalesceWaitMs: Number((queueWaitMs + admissionWaitMs).toFixed(2)),
      allocatedLlmBudgetMs: Number(Math.max(0, remainingForLlmMs - admissionWaitMs).toFixed(2)),
      providerLatencyMs: Number(providerLatencyMs.toFixed(2)),
      validateReducePolicyMs: Number(validateReducePolicyMs.toFixed(3)),
      totalDecisionPathMs: Number(totalDecisionPathMs.toFixed(2)),
      within2sTarget:
        !usedDegradedFallback &&
        commitRes.accepted &&
        totalDecisionPathMs <= 2000,
      usedDegradedFallback,
      coalescedSpanCount: batchSpans.length,
      droppedByBackpressure,
      decision: commitRes.decision,
    };

    this.metricsLog.push(metrics);
    if (this.metricsLog.length > 256) this.metricsLog.shift();
    for (const r of batch.resolvers) r(metrics);

    this.inFlight = false;
    this.activeBatch = null;
    this.activeController = null;
    if (this.pending) {
      void this.flushNextBatch();
    }
  }
}
