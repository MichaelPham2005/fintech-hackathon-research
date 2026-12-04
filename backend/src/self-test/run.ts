import { createHash, randomUUID } from "node:crypto";
import type { InferenceSpanInput, PolicyDecision } from "../ai-core/contracts.js";
import { StatefulHybridSessionCoordinator } from "../ai-core/deadline_scheduler.js";
import type { SemanticExtractorAdapter } from "../ai-core/interfaces.js";
import type { CompiledKnowledgeBase } from "../ai-core/kb_compiler.js";
import type { ProtectionDecisionMetrics } from "../ai-core/protection_workflow.js";
import { redactAndNormalizeVietnamese } from "../ai-core/validator.js";
import {
  AnalysisProjection,
  utterance,
  type AnalysisChange,
} from "./projection.js";
import { getScript, scriptVersion } from "./scripts.js";
import { CONVERSATION_DURATION_MS } from "./conversation.js";
import { LocalExtractionTraces } from "./traces.js";
import { RunInvestigationCoordinator } from "./investigation.js";
import { organizationContext } from "./knowledge.js";
import type { InvestigationRecord, ReadOnlyInvestigationTool } from "../ai-core/investigation_workflow.js";
import { inspectEvidenceTimeline } from "../ai-core/evidence_timeline.js";

const stageLabels = {
  audio_ingestion: "Nhận âm thanh",
  speech_to_text: "Chuyển giọng nói thành văn bản",
  semantic_analysis: "Phân tích ngữ nghĩa",
  evidence_validation: "Xác thực bằng chứng",
  policy_evaluation: "Đánh giá rủi ro",
};
type StageId = keyof typeof stageLabels;
type Stage = {
  id: StageId;
  labelVi: string;
  status: "waiting" | "skipped" | "active" | "complete" | "degraded";
  measuredLatencyMs?: number;
};
type Status = "ready" | "playing" | "degraded" | "completed" | "stopped";
type UserDecision = {
  id: string;
  action: "continue_protected" | "stop_protection";
  at: string;
};
const degradation = {
  code: "ANALYSIS_INCOMPLETE",
  messageVi: "Chưa thể hoàn tất phân tích lượt nói.",
  affectedStages: [
    "semantic_analysis",
    "evidence_validation",
    "policy_evaluation",
  ] as StageId[],
  userImpactVi: "Chưa có kết luận mới cho lượt này.",
  canRetry: true,
};
const sttDegradation: typeof degradation = {
  code: "STT_UNAVAILABLE",
  messageVi: "Không thể chuyển giọng nói thành văn bản.",
  affectedStages: ["speech_to_text"],
  userImpactVi: "Bạn có thể nhập câu trả lời bằng văn bản.",
  canRetry: true,
};
export type TurnCommand = {
  type:
    "advance" | "text" | "finish" | "stop_protection" | "continue_protected";
  commandId: string;
  text?: string;
  expectedPosition?: number;
};
type Lifecycle =
  | { type: "investigation.updated"; investigation: InvestigationRecord }
  | { type: "run.started"; fixtureVersion: string }
  | { type: "run.completed" | "service.restored" }
  | { type: "run.snapshot"; run: ReturnType<SelfTestRunEngine["snapshot"]> }
  | { type: "stage.updated"; stage: Stage }
  | { type: "user.decision"; decision: UserDecision }
  | { type: "service.degraded"; degradation: typeof degradation };
export type RunEvent = (AnalysisChange | Lifecycle) & {
  runId: string;
  epoch: number;
  at: string;
  eventId: string;
  stateVersion: number;
};
type RunOptions = {
  id: string;
  scenarioId: string;
  selfTestConsent: true;
  extractor: SemanticExtractorAdapter;
  knowledge: CompiledKnowledgeBase;
  modelId?: string;
  emit: (event: RunEvent) => void;
  investigationTools?: readonly ReadOnlyInvestigationTool[];
  investigationBudgetMs?: number;
};
const maxTurns = 64;
const maxCommands = maxTurns * 2;

function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

function stripSealedPrefix(sealedText: string, incomingText: string): string {
  const sealedWords = sealedText
    .trim()
    .split(/\s+/)
    .map(normalizeWord)
    .filter(Boolean);
  const incomingTokens = incomingText.trim().split(/\s+/).filter(Boolean);
  if (!sealedWords.length) return incomingText.trim();
  let matched = 0;
  for (let i = 0; i < incomingTokens.length && matched < sealedWords.length; i++) {
    if (normalizeWord(incomingTokens[i]!) === sealedWords[matched]) {
      matched++;
    } else {
      break;
    }
  }
  if (matched === 0) return incomingText.trim();
  return incomingTokens.slice(matched).join(" ").trim();
}

export class SelfTestRunEngine {
  private readonly extractionTraces = new LocalExtractionTraces();
  private readonly script: readonly string[];
  private readonly coordinator: StatefulHybridSessionCoordinator;
  private readonly investigation: RunInvestigationCoordinator;
  private readonly analysis = new AnalysisProjection();
  private readonly commands = new Map<string, string>();
  private readonly stages: Stage[] = (
    Object.keys(stageLabels) as StageId[]
  ).map((id) => ({
    id,
    labelVi: stageLabels[id],
    status: "waiting",
  }));
  private readonly userDecisions: UserDecision[] = [];
  private readonly degradationHistory: {
    at: string;
    info: typeof degradation;
    restoredAt?: string;
  }[] = [];
  private clockStart = performance.now();
  private version = 0;
  private watermark = 0;
  private protectedUserWatermark = 0;
  private callerWatermark = 0;
  private callerProtectedUserWatermark = 0;
  private deadlineAt?: number;
  private generation = 0;
  private scriptPosition = 0;
  private turnCount = 0;
  private status: Status = "ready";
  private startedAt?: string;
  private endedAt?: string;
  private protectionStoppedAt?: string;
  private usedVoice = false;
  private pending = 0;
  private continuousTimer?: NodeJS.Timeout;
  private continuousStopping = false;
  private intervalMs?: number;
  private continuousOriginMs = 0;
  private queuedAt?: number;
  private readonly queuedSpans = new Map<string, InferenceSpanInput>();
  private readonly streamRevisions = new Map<string, number>();
  private readonly submittedRevisions = new Map<string, number>();
  private readonly rawSpanRevisions = new Map<string, number>();
  private readonly sealedSttPrefixes = new Map<string, string>();
  private readonly sttFirstSeenMs = new Map<string, number>();
  private readonly sttStableIds = new Set<string>();
  private readonly sttTextChangedAtMs = new Map<string, number>();
  private readonly sttLastText = new Map<string, string>();
  private sttSegment = 0;
  private readonly tasks = new Set<Promise<void>>();

  get continuousActive() {
    return !!this.continuousTimer;
  }

  startContinuous(options: {
    intervalMs: 3000 | 4000 | 5000 | 8000;
    diagnostics: boolean;
    deadlineAt?: number;
  }) {
    if (
      !this.acceptsInput ||
      this.continuousActive ||
      this.pending ||
      this.continuousStopping
    )
      throw new Error("Continuous run unavailable");
    if (
      ![3000, 4000, 5000, 8000].includes(options.intervalMs) ||
      typeof options.diagnostics !== "boolean"
    )
      throw new Error("Invalid continuous configuration");
    this.deadlineAt = options.deadlineAt;
    this.start();
    this.intervalMs = options.intervalMs;
    this.continuousOriginMs = Math.round(performance.now() - this.clockStart);
    this.extractionTraces.setDiagnosticCapture(options.diagnostics);
    this.coordinator.setDiagnosticCapture(options.diagnostics);
    this.coordinator.setDecisionBudgetMs(3500);
    this.continuousTimer = setInterval(() => {
      if (!this.pending) this.flushContinuous();
    }, options.intervalMs);
  }

  async stopContinuous() {
    if (!this.continuousActive || this.continuousStopping)
      throw new Error("Continuous run inactive");
    clearInterval(this.continuousTimer);
    this.continuousTimer = undefined;
    this.continuousStopping = true;
    this.investigation.close();
    const generation = this.generation;
    this.flushContinuous();
    // Completion can drain a newer coalesced batch; wait for that work as well.
    while (this.tasks.size) await Promise.allSettled([...this.tasks]);
    this.continuousStopping = false;
    if (generation !== this.generation || !this.acceptsInput) return;
    this.investigation.close();
    this.coordinator.revokeConsent();
    this.status = "completed";
    this.endedAt = new Date().toISOString();
    this.publish({ type: "run.completed" });
  }

  beginAudioTimeline() {
    if (!this.continuousActive || !this.acceptsInput) throw new Error("Continuous run inactive");
    // The STT clock starts with the first PCM frame, after microphone permission.
    if (this.turnCount === 0) this.clockStart = performance.now();
    this.continuousOriginMs = Math.round(performance.now() - this.clockStart);
  }

  streamTranscript(input: {
    spanId: string;
    revision: number;
    startMs: number;
    endMs: number;
    text: string;
    isFinal: boolean;
    stability?: number;
  }) {
    if (!this.continuousActive || !this.acceptsInput || this.continuousStopping)
      throw new Error("Continuous run inactive");
    if (
      !/^[a-zA-Z0-9_-]{1,100}$/.test(input.spanId) ||
      !Number.isSafeInteger(input.revision) ||
      input.revision < 1 ||
      !Number.isFinite(input.startMs) ||
      !Number.isFinite(input.endMs) ||
      input.startMs < 0 ||
      input.endMs < input.startMs ||
      (input.stability !== undefined &&
        (!Number.isFinite(input.stability) ||
          input.stability < 0 ||
          input.stability > 1)) ||
      typeof input.isFinal !== "boolean" ||
      typeof input.text !== "string" ||
      !input.text.trim() ||
      input.text.length > 2000
    )
      throw new Error("Invalid transcript span");
    const rawId = input.spanId;
    const prevRawRev = this.rawSpanRevisions.get(rawId);
    if (prevRawRev !== undefined && input.revision <= prevRawRev)
      throw new Error("Stale transcript revision");
    this.rawSpanRevisions.set(rawId, input.revision);

    const normalizedText = redactAndNormalizeVietnamese(input.text).textRedacted;
    let displayText = normalizedText;
    let id = "stt-" + rawId;
    const sealedPrefix = this.sealedSttPrefixes.get(rawId);
    if (sealedPrefix !== undefined) {
      displayText = stripSealedPrefix(sealedPrefix, normalizedText);
      if (!displayText) return;
      id = `stt-${rawId}_s${this.sttSegment}`;
    }

    const previous = this.streamRevisions.get(id);
    const previousEntry = this.analysis.transcript.find((item) => item.id === id);
    // Transport revisions include stability/finality updates. Only exact content
    // changes invalidate evidence; caller watermark normalization is separate.
    const contentChanged = previousEntry?.text !== displayText;
    if (previous === undefined) this.turnCount++;
    const revision = contentChanged ? (previous ?? 0) + 1 : previous!;
    this.streamRevisions.set(id, revision);
    this.usedVoice = true;
    this.setStage("audio_ingestion", "complete");
    this.setStage("speech_to_text", input.isFinal ? "complete" : "active");
    let startMs = this.continuousOriginMs + input.startMs;
    const existingFirstSeen = this.sttFirstSeenMs.get(id);
    if (existingFirstSeen !== undefined) {
      startMs = existingFirstSeen;
    } else if (
      !input.isFinal ||
      sealedPrefix !== undefined ||
      input.startMs === 0
    ) {
      // Interim STT spans carry the previous utterance's end offset (not word offsets),
      // so anchor each new utterance at the wall-clock position when it is first seen
      // and keep that timestamp stable when the final revision arrives.
      const firstSeen = Math.max(
        this.lastTurnEnd,
        Math.round(performance.now() - this.clockStart),
      );
      this.sttFirstSeenMs.set(id, firstSeen);
      startMs = firstSeen;
    }
    const endMs = Math.max(startMs, this.continuousOriginMs + input.endMs);
    this.lastTurnEnd = Math.max(this.lastTurnEnd, endMs);
    const span: InferenceSpanInput = {
      spanId: id,
      revision,
      speaker: "PROTECTED_USER",
      startMs,
      endMs,
      textRedacted: displayText,
    };
    const entry = {
      ...utterance(this.opts.id, span, "voice"),
      assertionClauses: contentChanged ? [] : previousEntry!.assertionClauses,
      isFinal: input.isFinal,
      turnId: id,
      audioState: "observed" as const,
    };
    const normalizedForCaller =
      displayText
        .normalize("NFC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .replace(/\s+/g, " ")
        .trim() || displayText.trim();
    const previousText = this.sttLastText.get(id);
    const textChanged = previousText !== normalizedForCaller;
    this.sttLastText.set(id, normalizedForCaller);
    if (textChanged) {
      this.sttTextChangedAtMs.set(id, performance.now());
      this.callerWatermark++;
      this.callerProtectedUserWatermark = this.callerWatermark;
    }
    if (input.isFinal || (input.stability ?? 0) >= 0.85) {
      this.sttStableIds.add(id);
    } else {
      this.sttStableIds.delete(id);
    }
    const index = this.analysis.transcript.findIndex((t) => t.id === id);
    if (index < 0) this.analysis.transcript.push(entry);
    else this.analysis.transcript[index] = entry;
    this.publish({ type: "transcript.upserted", utterance: entry });
    if (contentChanged) {
      this.coordinator.observeRevision(span);
      this.analysis.retractSpan(id, (change) => this.publish(change));
    }
    if (input.isFinal || (input.stability ?? 0) >= 0.85) {
      if (this.submittedRevisions.get(id) !== revision) this.queue(span);
    } else {
      this.queuedSpans.delete(id);
      if (!this.queuedSpans.size) this.queuedAt = undefined;
    }
  }

  private queue(span: InferenceSpanInput) {
    this.queuedAt ??= performance.now();
    this.queuedSpans.set(span.spanId, span);
  }

  private flushContinuous() {
    if (
      this.pending || !this.queuedSpans.size || !this.acceptsInput ||
      (!this.continuousActive && !this.continuousStopping) ||
      !this.coordinator.stateManager.protectionActive ||
      (this.deadlineAt !== undefined && Date.now() >= this.deadlineAt)
    ) return;
    const spans = [...this.queuedSpans.values()];
    const cadenceWaitMs = Math.max(
      0,
      performance.now() - (this.queuedAt ?? performance.now()),
    );
    this.queuedSpans.clear();
    this.queuedAt = undefined;
    this.analyze(spans, cadenceWaitMs);
  }

  private analyze(spans: InferenceSpanInput[], cadenceWaitMs?: number) {
    for (const span of spans) this.submittedRevisions.set(span.spanId, span.revision);
    this.setStage("semantic_analysis", "active");
    const generation = this.generation;
    this.pending++;
    const result =
      cadenceWaitMs === undefined
        ? this.coordinator.ingestSpan(spans[0]!).then((m) => [m])
        : this.coordinator.ingestSpans(spans);
    const task = result
      .then((results) => {
        for (const metrics of results) {
          if (this.generation !== generation || metrics.jobId === this.lastJob)
            continue;
          this.lastJob = metrics.jobId;
          this.extractionTraces.apply(
            metrics,
            cadenceWaitMs === undefined
              ? undefined
              : {
                  analysisIntervalMs: this.intervalMs!,
                  cadenceWaitMs,
                  transcriptToDecisionMs:
                    cadenceWaitMs + metrics.totalDecisionPathMs,
                },
          );
          delete metrics.diagnosticTrace;
          this.apply(metrics);
        }
      })
      .catch(() => {
        if (this.generation === generation) this.degrade();
      })
      .finally(() => {
        this.pending--;
        this.tasks.delete(task);
        if (this.generation === generation) this.flushContinuous();
      });
    this.tasks.add(task);
  }
  private lastJob?: string;
  private lastTurnEnd = 0;
  private analyzed = false;
  private limited?: typeof degradation;

  constructor(private readonly opts: RunOptions) {
    if (opts.selfTestConsent !== true)
      throw new Error("Self-Test consent required");
    this.script = getScript(opts.scenarioId);
    this.coordinator = new StatefulHybridSessionCoordinator({
      callId: opts.id,
      kb: opts.knowledge,
      extractor: this.extractionTraces.wrap(opts.extractor, opts.modelId),
      sourceMode: "self_test_script",
    });
    this.coordinator.grantConsent("PROTECTED_USER");
    this.investigation = new RunInvestigationCoordinator({
      kb: opts.knowledge, tools: opts.investigationTools, budgetMs: opts.investigationBudgetMs,
      current: (request) => this.acceptsInput && this.coordinator.stateManager.protectionActive &&
        (this.deadlineAt === undefined || Date.now() < this.deadlineAt) &&
        request.record.input.consentEpoch === this.coordinator.stateManager.consentEpoch &&
        request.record.input.stateVersion === this.coordinator.stateManager.stateVersion &&
        request.record.input.kbVersion === this.opts.knowledge.kbVersion &&
        request.record.input.transcriptWatermark === this.watermark &&
        request.decision.decisionId === this.analysis.policyDecisions.at(-1)?.id &&
        request.record.input.revisions.every((ref) =>
          this.analysis.transcript.some((span) => span.id === ref.spanId && span.revision === ref.revision)),
      publish: (investigation) => this.publish({ type: "investigation.updated", investigation }),
    });
  }

  get stateVersion() {
    return this.version;
  }
  traces() {
    return this.extractionTraces.snapshot();
  }
  get epoch() {
    return this.generation;
  }
  get scenario() {
    return this.opts.scenarioId;
  }
  get acceptsInput() {
    return this.status !== "stopped" && this.status !== "completed";
  }
  remoteTurnCount() {
    return this.analysis.transcript.filter(
      (t) => t.speakerId === "REMOTE_PARTICIPANT",
    ).length;
  }
  conversationHistory() {
    return this.analysis.transcript
      .filter(
        (t): t is typeof t & { speakerId: "REMOTE_PARTICIPANT" | "PROTECTED_USER" } =>
          t.speakerId === "REMOTE_PARTICIPANT" || t.speakerId === "PROTECTED_USER",
      )
      .map((t) => ({ speaker: t.speakerId, text: t.text }));
  }
  callerContext() {
    const now = performance.now();
    // Google Speech v2 model='long' can hold isFinal=false for 3-5s of silence even
    // after the full sentence has stabilized. Allow the caller simulator to respond
    // once an interim utterance reaches high stability (>=0.85) or its text has been
    // unchanged for 850ms, while keeping isFinal strict for final report/evidence state.
    const pendingTranscript = this.analysis.transcript.some((item) => {
      if (item.isFinal) return false;
      if (this.sttStableIds.has(item.id)) return false;
      const changedAt = this.sttTextChangedAtMs.get(item.id);
      if (changedAt !== undefined && now - changedAt >= 850) return false;
      return true;
    });
    return {
      transcriptWatermark: this.callerWatermark,
      protectedUserWatermark: this.callerProtectedUserWatermark,
      pendingTranscript,
    };
  }
  get conversationDeadlineAt() {
    return this.deadlineAt;
  }
  get audioPositionMs() {
    return Math.max(0, Math.round(performance.now() - this.clockStart));
  }
  recordAgentCallerTurn(text: string, turnId: string, durationMs = 0, startMs?: number) {
    this.runOnce(turnId, "agent", text, () =>
      this.ingest(text, "script", { durationMs, sttMs: 0, startMs }, turnId),
    );
  }

  get hasStarted() {
    return this.startedAt !== undefined;
  }

  snapshot() {
    const { transcript, evidence, observations, policyDecisions } =
      this.analysis;
    const latest = policyDecisions.at(-1)?.level;
    const protectionState = !this.acceptsInput
      ? "stopped"
      : this.limited
        ? latest && latest !== "info"
          ? latest
          : "degraded"
        : this.status === "ready"
          ? "not_started"
          : !latest || latest === "info"
            ? "active"
            : latest;
    return structuredClone({
      id: this.opts.id,
      scenarioId: this.opts.scenarioId,
      mode: "replay_real_pipeline" as const,
      status: this.status,
      protectionState,
      fixtureVersion: scriptVersion,
      scriptTurnCount: this.script.length,
      transcriptWatermark: this.watermark,
      conversationDeadlineAt: this.deadlineAt,
      conversationDurationMs: CONVERSATION_DURATION_MS,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      protectionStoppedAt: this.protectionStoppedAt,
      transcript,
      evidence,
      observations,
      policyDecisions,
      investigations: this.investigation.snapshot(),
      stages: this.stages,
      userDecisions: this.userDecisions,
      degradation: this.limited,
      degradationHistory: this.degradationHistory,
      technicalProof: {
        source: "backend" as const,
        usedPrecomputedVerdict: false,
        knowledgeVersion: this.opts.knowledge.kbVersion,
        semanticModelLabel: this.analyzed
          ? (this.opts.modelId ?? this.opts.extractor.adapterId)
          : undefined,
        speechToTextProviderLabel: this.usedVoice
          ? "Google Speech-to-Text v2"
          : undefined,
      },
    });
  }

  private publish(change: AnalysisChange | Lifecycle) {
    if (change.type === "transcript.upserted") {
      this.investigation.invalidate();
      this.watermark++;
      if (change.utterance.speakerId === "PROTECTED_USER")
        this.protectedUserWatermark = this.watermark;
    }
    this.opts.emit(
      structuredClone({
        ...change,
        runId: this.opts.id,
        epoch: this.generation,
        stateVersion: ++this.version,
        transcriptWatermark: this.watermark,
        eventId: randomUUID(),
        at: new Date().toISOString(),
      }),
    );
  }

  private setStage(
    id: StageId,
    status: Stage["status"],
    measuredLatencyMs?: number,
  ) {
    const stage = this.stages.find((s) => s.id === id)!;
    Object.assign(stage, { status, measuredLatencyMs });
    this.publish({ type: "stage.updated", stage });
  }

  private runOnce(
    id: string,
    type: string,
    value: string,
    process: () => void,
  ) {
    if (typeof id !== "string" || !id.length || id.length > 128)
      throw new Error("Invalid command ID");
    const fingerprint = createHash("sha256")
      .update(JSON.stringify([type, value]))
      .digest("hex");
    if (this.commands.has(id)) {
      if (this.commands.get(id) !== fingerprint)
        throw new Error("Conflicting command ID");
      return;
    }
    if (!this.acceptsInput || this.continuousStopping)
      throw new Error("Run closed");
    if (
      !this.continuousActive &&
      this.commands.size >= maxCommands &&
      type !== "finish" &&
      type !== "stop_protection"
    )
      throw new Error("Run command limit reached");
    process();
    if (this.status !== "stopped") this.commands.set(id, fingerprint);
  }

  command(command: TurnCommand) {
    const { commandId, type, text, expectedPosition } = command;
    this.runOnce(commandId, type, type === "advance" ? String(expectedPosition) : text ?? "", () => {
      switch (type) {
        case "advance": {
          if (expectedPosition !== undefined && expectedPosition !== this.scriptPosition)
            throw new Error("Stale caller position");
          const line = this.script[this.scriptPosition];
          if (!line) throw new Error("Script complete");
          this.ingest(line, "script");
          this.scriptPosition++;
          return;
        }
        case "text":
          this.ingest(text ?? "", "text");
          return;
        case "continue_protected":
          if (!this.startedAt) throw new Error("Run has not started");
          this.recordDecision("continue_protected", commandId);
          return;
        case "finish":
          if (this.continuousActive)
            throw new Error("Stop continuous run first");
          if (this.pending) throw new Error("Analysis in progress");
          if (!this.startedAt) throw new Error("Run has not started");
          this.investigation.close();
          this.coordinator.revokeConsent();
          this.status = "completed";
          this.endedAt = new Date().toISOString();
          this.publish({ type: "run.completed" });
          return;
        case "stop_protection":
          this.recordDecision("stop_protection", commandId);
          this.stop();
          return;
        default:
          throw new Error("Unknown command");
      }
    });
  }

  private recordDecision(action: UserDecision["action"], id: string) {
    const decision = { id, action, at: new Date().toISOString() };
    this.userDecisions.push(decision);
    this.publish({ type: "user.decision", decision });
  }

  voice(
    text: string,
    commandId: string,
    timing?: { durationMs: number; sttMs: number },
  ) {
    this.runOnce(commandId, "voice", text, () =>
      this.ingest(text, "voice", timing),
    );
  }

  voiceFailed() {
    if (!this.acceptsInput) return;
    this.start();
    this.setStage("audio_ingestion", "complete");
    this.setStage("speech_to_text", "degraded");
    this.degrade(sttDegradation);
  }

  private start() {
    if (this.startedAt) return;
    this.clockStart = performance.now();
    this.startedAt = new Date().toISOString();
    this.status = "playing";
    this.publish({ type: "run.started", fixtureVersion: scriptVersion });
  }

  private ingest(
    raw: string,
    source: "script" | "text" | "voice",
    timing?: { durationMs: number; sttMs: number; startMs?: number },
    turnId?: string,
  ) {
    if (
      typeof raw !== "string" ||
      !raw.trim() ||
      raw.length > 2000 ||
      (!this.continuousActive && this.turnCount >= maxTurns)
    )
      throw new Error("Invalid turn");
    const text = redactAndNormalizeVietnamese(raw).textRedacted;
    this.start();
    if (source === "script" && !turnId) {
      // Seal any still-open user STT box from the previous turn so speech during/after
      // this new scammer turn always appears in a new box below the scammer.
      this.sttSegment++;
      for (const item of this.analysis.transcript) {
        if (
          item.speakerId === "PROTECTED_USER" &&
          item.id.startsWith("stt-") &&
          !item.isFinal
        ) {
          const baseRawId = item.id.slice(4).replace(/_s\d+$/, "");
          const existingPrefix = this.sealedSttPrefixes.get(baseRawId);
          this.sealedSttPrefixes.set(
            baseRawId,
            existingPrefix ? `${existingPrefix} ${item.text}` : item.text,
          );
          item.isFinal = true;
          this.publish({ type: "transcript.upserted", utterance: item });
        }
      }
    }
    if (source === "voice") {
      this.usedVoice = true;
      this.setStage("audio_ingestion", "complete");
      this.setStage("speech_to_text", "complete", timing?.sttMs);
    } else if (
      (!this.usedVoice && this.turnCount === 0) ||
      this.limited === sttDegradation
    ) {
      this.setStage("audio_ingestion", "skipped");
      this.setStage("speech_to_text", "skipped");
    }
    const rawEndMs = Math.max(
      this.lastTurnEnd + 1,
      Math.round(performance.now() - this.clockStart),
    );
    const startMs = timing?.startMs ?? Math.max(0, rawEndMs - (timing?.durationMs ?? 0));
    const endMs = Math.max(startMs, rawEndMs);
    this.lastTurnEnd = endMs;
    this.turnCount++;
    const span: InferenceSpanInput = {
      spanId: turnId ?? "t" + this.turnCount,
      revision: 1,
      speaker: source === "script" ? "REMOTE_PARTICIPANT" : "PROTECTED_USER",
      startMs,
      endMs,
      textRedacted: text,
    };
    const entry = utterance(this.opts.id, span, source);
    if (turnId) {
      entry.turnId = turnId;
      entry.audioState = "observed";
      entry.speakerLabelVi = "Người gọi";
    }
    this.analysis.transcript.push(entry);
    if (turnId) this.analysis.transcript.sort((a, b) => a.startedAtMs - b.startedAtMs);
    this.callerWatermark++;
    if (span.speaker === "PROTECTED_USER") {
      this.callerProtectedUserWatermark = this.callerWatermark;
    }
    this.publish({ type: "transcript.upserted", utterance: entry });
    if (this.continuousActive) {
      this.queue(span);
      // Interactive caller audio has completed: no need to wait for the STT cadence.
      if (source === "script" && turnId) this.flushContinuous();
    } else this.analyze([span]);
  }

  private apply(metrics: ProtectionDecisionMetrics) {
    const { decision } = metrics;
    if (
      !decision ||
      metrics.usedDegradedFallback ||
      decision.analysisStatus !== "OK"
    ) {
      this.degrade();
      return;
    }
    this.analyzed = true;
    this.setStage("semantic_analysis", "complete", metrics.providerLatencyMs);
    this.setStage("evidence_validation", "complete");
    this.analysis.apply(
      decision,
      this.coordinator.stateManager.findings,
      this.opts.knowledge,
      (change) => this.publish(change),
      new Date().toISOString(),
      metrics.knowledge ?? undefined,
    );
    this.setStage("policy_evaluation", "complete");
    if (this.limited && !this.stages.some((s) => s.status === "degraded")) {
      this.limited = undefined;
      this.status = "playing";
      this.degradationHistory.at(-1)!.restoredAt = new Date().toISOString();
      this.publish({ type: "service.restored" });
    }
    this.investigate(decision);
  }

  private investigate(decision: PolicyDecision) {
    const evidenceContext = inspectEvidenceTimeline(decision, this.coordinator.stateManager.findings, (id) => {
      const span = this.analysis.transcript.find((item) => item.id === id);
      return span ? { revision: span.revision!, text: span.text } : undefined;
    });
    const contextSpans = this.analysis.transcript.filter((span) => span.isFinal).slice(-4);
    const revisions = new Map(decision.evidenceRefs.map((ref) =>
      [ref.spanId, { spanId: ref.spanId, revision: ref.revision }]));
    for (const span of contextSpans) revisions.set(span.id, { spanId: span.id, revision: span.revision! });
    for (const ref of [...evidenceContext.supportingRefs, ...evidenceContext.opposingRefs]) {
      const span = this.analysis.transcript.find((item) => item.id === ref.spanId);
      if (span) revisions.set(span.id, { spanId: span.id, revision: span.revision! });
    }
    const context = organizationContext([
      ...contextSpans.map((span) => span.text),
      ...decision.evidenceRefs.map((ref) => ref.quote),
    ]);
    const usefulContext = decision.riskLevel !== "INFO" ||
      decision.scenarioLabels.some((scenario) => scenario !== "UNKNOWN") ||
      (context.organizationIds.length > 0 && this.coordinator.stateManager.findings.some((finding) =>
        finding.status === "ACTIVE" && finding.kind === "CLAIM")) ||
      this.coordinator.stateManager.findings.some((finding) =>
        finding.status === "ACTIVE" && finding.kind === "ACTION" &&
        finding.assertion === "DIRECT" && finding.actor === "REMOTE_PARTICIPANT" &&
        ["TRANSFER", "DISCLOSE_SECRET", "DEPOSIT_OR_ADVANCE"].includes(finding.taxonomyId));
    const record: InvestigationRecord = {
      id: randomUUID(), decisionId: decision.decisionId, status: "pending",
      context: evidenceContext,
      reasonVi: "Đối chiếu hướng dẫn và kênh tự xác minh cho ngữ cảnh vừa được phân tích.",
      input: {
        consentEpoch: this.coordinator.stateManager.consentEpoch,
        stateVersion: this.coordinator.stateManager.stateVersion, transcriptWatermark: this.watermark,
        kbVersion: this.opts.knowledge.kbVersion, policyVersion: decision.policyVersion,
        scenarioIds: decision.scenarioLabels, organizationIds: context.organizationIds,
        revisions: [...revisions.values()],
      },
      informationGaps: [], toolCalls: [], synthesisCount: 0,
      knowledge: { status: "unavailable", kbVersion: this.opts.knowledge.kbVersion,
        cards: [], sources: [], verificationRoutes: [], gaps: [] },
      startedAt: new Date().toISOString(),
    };
    this.investigation.submit({ record, decision, usefulContext });
  }

  private degrade(info = degradation) {
    if (info === degradation) this.setStage("semantic_analysis", "degraded");
    if (this.limited === info) return;
    this.limited = info;
    this.status = "degraded";
    this.degradationHistory.push({ at: new Date().toISOString(), info });
    this.publish({ type: "service.degraded", degradation: info });
  }

  /** Revocation removes all private content, including the report and command hashes. */
  stop() {
    if (this.status === "stopped") return;
    this.investigation.close(true);
    this.generation++;
    clearInterval(this.continuousTimer);
    this.continuousTimer = undefined;
    this.queuedSpans.clear();
    this.queuedAt = undefined;
    this.streamRevisions.clear();
    this.submittedRevisions.clear();
    this.rawSpanRevisions.clear();
    this.sealedSttPrefixes.clear();
    this.sttFirstSeenMs.clear();
    this.sttStableIds.clear();
    this.sttTextChangedAtMs.clear();
    this.sttLastText.clear();
    this.sttSegment = 0;
    this.extractionTraces.clear();
    this.coordinator.revokeConsent();
    this.analysis.clear();
    this.commands.clear();
    this.degradationHistory.length = this.userDecisions.length = 0;
    this.limited = undefined;
    this.status = "stopped";
    this.endedAt = this.protectionStoppedAt = new Date().toISOString();
    this.publish({ type: "run.snapshot", run: this.snapshot() });
  }
}
