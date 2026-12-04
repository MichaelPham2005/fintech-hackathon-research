import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { performance } from "node:perf_hooks";
import type { InferenceSpanInput } from "./contracts.js";
import type { DeadlineCoordinatorConfig } from "./deadline_scheduler.js";
import type {
  ScheduledDecisionMetrics,
  SemanticExtractorAdapter,
} from "./interfaces.js";
import type { CompiledKnowledgeBase } from "./kb_compiler.js";
import { runSafeDegradedFallback } from "./safe_fallback.js";
import type {
  AuthoritativeSessionStateManager,
  ReducedSessionCommit,
} from "./state_reducer.js";
import { validateExtractionOutput } from "./validator.js";
import { presentKnowledge, organizationContext } from "../self-test/knowledge.js";

/** Internal result only. HTTP, WebSocket and core policy contracts stay in their existing projections. */
export interface ProtectionDecisionMetrics extends ScheduledDecisionMetrics {
  knowledge: ReturnType<typeof presentKnowledge> | null;
}

interface WorkflowInput {
  jobId: string;
  firstArrivalMonoMs: number;
  epochAtDispatch: number;
  batchSpans: InferenceSpanInput[];
  authorizedSpans: InferenceSpanInput[];
  recentMerged: InferenceSpanInput[];
  watermarkMs: number;
  controller: AbortController;
}

interface ExtractionOutcome {
  remainingForLlmMs: number;
  rawCanonicalJson: string;
  usedDegradedFallback: boolean;
  droppedByBackpressure: boolean;
  providerLatencyMs: number;
  admissionWaitMs: number;
  providerDiagnostic: unknown;
}

type CommitResult = ReturnType<
  AuthoritativeSessionStateManager["evaluateCommit"]
>;
type SpanRevision = Pick<InferenceSpanInput, "spanId" | "revision">;

export const ProtectionWorkflowState = Annotation.Root({
  input: Annotation<WorkflowInput>(),
  extraction: Annotation<ExtractionOutcome>(),
  validation: Annotation<ReturnType<typeof validateExtractionOutput>>(),
  staleSnapshot: Annotation<boolean>(),
  postStartMono: Annotation<number>(),
  reduced: Annotation<ReducedSessionCommit | null>(),
  revisionFence: Annotation<string>(),
  commitResult: Annotation<CommitResult | null>(),
  knowledge: Annotation<ReturnType<typeof presentKnowledge> | null>(),
});
type WorkflowState = typeof ProtectionWorkflowState.State;

/** Invocation-local graph state never checkpoints or replaces the coordinator's session owner. */
export function createProtectionWorkflow(deps: {
  stateManager: AuthoritativeSessionStateManager;
  kb: CompiledKnowledgeBase;
  extractor: SemanticExtractorAdapter;
  config: DeadlineCoordinatorConfig;
  syntheticCaller: boolean;
  isSnapshotCurrent: (spans: readonly SpanRevision[]) => boolean;
  latestRevision: (spanId: string) => number;
  revisionFence: (spans: readonly SpanRevision[]) => string;
}) {
  const { stateManager, config } = deps;
  const authorized = (state: WorkflowState) =>
    stateManager.protectionActive &&
    stateManager.consentEpoch === state.input.epochAtDispatch;
  const proceed = (state: WorkflowState) =>
    authorized(state) ? "continue" : END;

  return new StateGraph(ProtectionWorkflowState)
    .addNode("extract", async (state) => {
      const { input } = state;
      if (!authorized(state)) return {};
      // Graph dispatch and shared admission both spend the original arrival-based budget.
      const remainingForLlmMs =
        config.totalDecisionBudgetMs -
        (performance.now() - input.firstArrivalMonoMs) -
        config.postProcReserveMs;
      const fallback: ExtractionOutcome = {
        remainingForLlmMs,
        rawCanonicalJson: JSON.stringify(
          runSafeDegradedFallback(input.batchSpans),
        ),
        usedDegradedFallback: true,
        droppedByBackpressure: remainingForLlmMs < config.minLlmTimeoutMs,
        providerLatencyMs: 0,
        admissionWaitMs: 0,
        providerDiagnostic: null,
      };
      if (fallback.droppedByBackpressure) return { extraction: fallback };

      let deadlineTimer: NodeJS.Timeout | undefined;
      let onAbort: (() => void) | undefined;
      try {
        const response = await Promise.race([
          Promise.resolve().then(() => {
            if (!authorized(state) || input.controller.signal.aborted)
              return null;
            return deps.extractor.extract({
              jobId: input.jobId,
              callId: stateManager.callId,
              consentEpoch: input.epochAtDispatch,
              recentSpans: input.recentMerged,
              priorActiveFindings: stateManager.findings.filter(
                (finding) =>
                  finding.status === "ACTIVE" &&
                  finding.evidence.every(
                    (evidence) =>
                      evidence.revision >= deps.latestRevision(evidence.spanId),
                  ),
              ),
              timeoutMs: Math.floor(remainingForLlmMs),
              signal: input.controller.signal,
              syntheticDiagnostics: config.captureSyntheticDiagnostics,
            });
          }),
          new Promise<null>((resolve) => {
            onAbort = () => resolve(null);
            input.controller.signal.addEventListener("abort", onAbort, {
              once: true,
            });
            if (input.controller.signal.aborted) resolve(null);
            deadlineTimer = setTimeout(
              () => {
                input.controller.abort();
                resolve(null);
              },
              Math.max(0, remainingForLlmMs),
            );
          }),
        ]).catch(() => null);

        const extraction = {
          ...fallback,
          admissionWaitMs: response?.admissionWaitMs ?? 0,
          providerLatencyMs: response?.providerLatencyMs ?? remainingForLlmMs,
          droppedByBackpressure:
            response?.errorCode === "AI_CAPACITY_EXCEEDED" ||
            response?.errorCode === "AI_QUEUE_TIMEOUT",
          providerDiagnostic: config.captureSyntheticDiagnostics
            ? response
            : null,
        };
        if (
          performance.now() - input.firstArrivalMonoMs <
            config.totalDecisionBudgetMs - config.postProcReserveMs &&
          response?.ok &&
          response.wireValid &&
          response.canonicalExtractionJson
        ) {
          extraction.rawCanonicalJson = response.canonicalExtractionJson;
          extraction.usedDegradedFallback = false;
        }
        return { extraction };
      } finally {
        if (deadlineTimer) clearTimeout(deadlineTimer);
        if (onAbort)
          input.controller.signal.removeEventListener("abort", onAbort);
      }
    })
    .addNode("validate", (state) => {
      if (!authorized(state)) return {};
      const { input, extraction } = state;
      const postStartMono = performance.now();
      const validation = validateExtractionOutput({
        rawJsonText: extraction.rawCanonicalJson,
        authorizedSpans: input.authorizedSpans,
        callId: stateManager.callId,
        observedAtMs: input.watermarkMs,
        stateVersion: stateManager.stateVersion + 1,
        consentEpoch: input.epochAtDispatch,
        sourcePath: extraction.usedDegradedFallback
          ? "SAFE_DEGRADED_FALLBACK"
          : "FAST_LLM",
      });
      return {
        validation,
        postStartMono,
        staleSnapshot: !deps.isSnapshotCurrent(input.recentMerged),
      };
    })
    .addNode("reduce_state", (state) => {
      if (!authorized(state)) return { reduced: null };
      const { input, extraction, validation } = state;
      // A revision can arrive after validation while LangGraph advances to the next node.
      const staleSnapshot =
        state.staleSnapshot || !deps.isSnapshotCurrent(input.recentMerged);
      const analysisDegraded =
        staleSnapshot ||
        extraction.usedDegradedFallback ||
        !validation.schemaValid ||
        validation.rejectedFindingCount > 0 ||
        !!validation.parsedExtraction?.truncated;
      const discardFindings =
        staleSnapshot || (deps.syntheticCaller && analysisDegraded);
      const reduced = stateManager.reduce({
        jobId: input.jobId,
        sourcePath: extraction.usedDegradedFallback
          ? "SAFE_DEGRADED_FALLBACK"
          : "FAST_LLM",
        jobConsentEpoch: input.epochAtDispatch,
        inputWatermarkMs: input.watermarkMs,
        baseStateVersion: stateManager.stateVersion,
        validatedFindings: discardFindings ? [] : validation.validatedFindings,
        retractedSpanIds: validation.retractedTargets,
        updatedSpans: input.batchSpans,
        modelUncertainties: validation.parsedExtraction?.uncertainties,
        analysisDegraded,
      });
      return {
        reduced,
        staleSnapshot,
        revisionFence: deps.revisionFence(state.input.recentMerged),
      };
    })
    .addNode("evaluate_policy", (state) => {
      if (
        !authorized(state) ||
        !state.reduced ||
        state.revisionFence !== deps.revisionFence(state.input.recentMerged)
      )
        return { commitResult: null };
      return { commitResult: stateManager.evaluateCommit(state.reduced) };
    })
    .addNode("present_knowledge", (state) => {
      if (
        !authorized(state) ||
        state.revisionFence !== deps.revisionFence(state.input.recentMerged) ||
        !state.commitResult?.decision
      )
        return { knowledge: null };
      return {
        knowledge: presentKnowledge(deps.kb, state.commitResult.decision,
          organizationContext([
            ...state.input.recentMerged.map((span) => span.textRedacted),
            ...stateManager.findings.filter((finding) => finding.status === "ACTIVE")
              .flatMap((finding) => finding.evidence.map((ref) => ref.quote)),
          ])),
      };
    })
    .addEdge(START, "extract")
    .addConditionalEdges("extract", proceed, {
      continue: "validate",
      [END]: END,
    })
    .addConditionalEdges("validate", proceed, {
      continue: "reduce_state",
      [END]: END,
    })
    .addConditionalEdges("reduce_state", proceed, {
      continue: "evaluate_policy",
      [END]: END,
    })
    .addConditionalEdges(
      "evaluate_policy",
      (state) =>
        authorized(state) && state.commitResult?.decision ? "continue" : END,
      { continue: "present_knowledge", [END]: END },
    )
    .addEdge("present_knowledge", END)
    .compile();
}
