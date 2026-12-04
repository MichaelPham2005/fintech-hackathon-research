import type {
  AssertionStatus,
  InferenceSpanInput,
  PolicyDecision,
  ValidatedFinding,
} from "../ai-core/contracts.js";
import type { CompiledKnowledgeBase } from "../ai-core/kb_compiler.js";
import { presentKnowledge } from "./knowledge.js";

const assertionLabels = {
  DIRECT: "direct",
  NEGATED: "negated",
  REPORTED: "reported",
  UNCERTAIN: "uncertain",
} as const satisfies Record<AssertionStatus, string>;
type Assertion = (typeof assertionLabels)[keyof typeof assertionLabels];
type Clause = { start: number; end: number; assertionType: Assertion };

export function utterance(
  runId: string,
  span: InferenceSpanInput,
  source: "script" | "text" | "voice",
) {
  const labels = {
    script: "Người gọi mẫu",
    text: "Bạn (văn bản)",
    voice: "Bạn (giọng nói)",
  };
  return {
    id: span.spanId,
    runId,
    speakerId: span.speaker,
    speakerLabelVi: labels[source],
    startedAtMs: span.startMs,
    endedAtMs: span.endMs,
    text: span.textRedacted,
    isFinal: true,
    revision: span.revision,
    turnId: undefined as string | undefined,
    audioState: undefined as "observed" | undefined,
    assertionClauses: [] as Clause[],
  };
}
type Utterance = ReturnType<typeof utterance>;
type Evidence = {
  id: string;
  utteranceId: string;
  assertionType: Assertion;
  quote: string;
  source: "current_run";
  status: "validated" | "retracted";
  createdAt: string;
};
type Observation = {
  id: string;
  code: string;
  labelVi: string;
  summaryVi: string;
  uncertaintyVi?: string;
  evidenceIds: string[];
  status: "validated" | "retracted";
  createdAt: string;
  updatedAt: string;
};
const level = {
  CRITICAL: "critical",
  WARNING: "warning",
  CAUTION: "caution",
  INFO: "info",
} as const;
const levelLabels = {
  CRITICAL: "Nguy cơ nghiêm trọng",
  WARNING: "Cảnh báo",
  CAUTION: "Cần thận trọng",
  INFO: "Thông tin",
};
function policy(
  d: PolicyDecision,
  observationIds: string[],
  issuedAt: string,
  kb: CompiledKnowledgeBase,
  supersedesDecisionId?: string,
  knowledge?: ReturnType<typeof presentKnowledge>,
) {
  return {
    id: d.decisionId,
    level: level[d.riskLevel],
    labelVi: levelLabels[d.riskLevel],
    summaryVi:
      d.reasonVi.replace(/\s*\(RULE_[A-Z0-9_]+(?:,\s*RULE_[A-Z0-9_]+)*\)/g, "") +
      " " + d.recommendedActionVi,
    actionVi: d.recommendedActionVi,
    reasonCodes: d.reasonCodes,
    observationIds,
    policyVersion: d.policyVersion,
    issuedAt,
    supersedesDecisionId,
    knowledge: knowledge ?? presentKnowledge(kb, d),
  };
}

export type AnalysisChange =
  | { type: "transcript.upserted"; utterance: Utterance }
  | { type: "evidence.upserted"; evidence: Evidence }
  | { type: "evidence.retracted"; evidenceId: string }
  | { type: "observation.upserted"; observation: Observation }
  | { type: "policy.issued"; decision: ReturnType<typeof policy> };

/** This projection accepts only core-validated findings. Each citation identifies
 * an assertion-bearing clause within the original final, redacted turn. */
export class AnalysisProjection {
  readonly transcript: Utterance[] = [];
  readonly evidence: Evidence[] = [];
  readonly observations: Observation[] = [];
  readonly policyDecisions: ReturnType<typeof policy>[] = [];

  clear() {
    this.transcript.length =
      this.evidence.length =
      this.observations.length =
      this.policyDecisions.length =
        0;
  }

  retractSpan(spanId: string, publish: (change: AnalysisChange) => void) {
    const ids = new Set<string>();
    for (const evidence of this.evidence) {
      if (evidence.utteranceId !== spanId || evidence.status !== "validated")
        continue;
      evidence.status = "retracted";
      ids.add(evidence.id);
      publish({ type: "evidence.retracted", evidenceId: evidence.id });
    }
    for (const observation of this.observations) {
      if (
        observation.status !== "validated" ||
        !observation.evidenceIds.some((id) => ids.has(id))
      )
        continue;
      observation.status = "retracted";
      observation.updatedAt = new Date().toISOString();
      publish({ type: "observation.upserted", observation });
    }
  }

  apply(
    decision: PolicyDecision,
    findings: ValidatedFinding[],
    kb: CompiledKnowledgeBase,
    publish: (change: AnalysisChange) => void,
    now: string,
    knowledge?: ReturnType<typeof presentKnowledge>,
  ) {
    for (const f of findings) {
      const previous = this.observations.find((o) => o.id === f.findingId);
      if (
        previous &&
        previous.status === "validated" &&
        f.status !== "ACTIVE"
      ) {
        previous.status = "retracted";
        previous.updatedAt = now;
        for (const id of previous.evidenceIds) {
          const cited = this.evidence.find((e) => e.id === id)!;
          cited.status = "retracted";
          publish({ type: "evidence.retracted", evidenceId: id });
        }
        publish({ type: "observation.upserted", observation: previous });
      }
      if (
        previous ||
        f.status !== "ACTIVE" ||
        f.sourcePath === "SAFE_DEGRADED_FALLBACK"
      )
        continue;
      const assertionType = assertionLabels[f.assertion];
      const refs = f.evidence.map((ref, i) => {
        const u = this.transcript.find((t) => t.id === ref.spanId);
        const start = u?.text.indexOf(ref.quote) ?? -1;
        if (
          !u ||
          ref.sourceCallId !== decision.callId ||
          ref.revision !== u.revision ||
          u.speakerId !== ref.speaker ||
          start < 0 ||
          start !== u.text.lastIndexOf(ref.quote)
        )
          return undefined;
        return {
          u,
          clause: { start, end: start + ref.quote.length, assertionType },
          item: {
            id: f.findingId + "-e" + i,
            utteranceId: u.id,
            quote: ref.quote,
            assertionType,
            source: "current_run",
            status: "validated",
            createdAt: now,
          } satisfies Evidence,
        };
      });
      if (!refs.length || refs.some((r) => !r)) continue;
      const evidenceIds: string[] = [];
      for (const ref of refs) {
        if (!ref) continue;
        const { u, clause, item } = ref;
        if (
          !u.assertionClauses.some(
            (c) =>
              c.start === clause.start &&
              c.end === clause.end &&
              c.assertionType === assertionType,
          )
        ) {
          u.assertionClauses.push(clause);
          publish({ type: "transcript.upserted", utterance: u });
        }
        this.evidence.push(item);
        evidenceIds.push(item.id);
        publish({ type: "evidence.upserted", evidence: item });
      }
      const registry =
        f.kind === "CLAIM"
          ? kb.claims
          : f.kind === "TACTIC"
            ? kb.tactics
            : kb.actions;
      const entry = registry.find((item) => item.id === f.taxonomyId);
      const obs: Observation = {
        id: f.findingId,
        code: f.taxonomyId,
        labelVi: entry?.labelVi ?? f.taxonomyId,
        summaryVi: f.evidence.map((e) => e.quote).join(" … "),
        status: "validated",
        evidenceIds,
        ...(f.observationSupport === "AMBIGUOUS" || f.assertion === "UNCERTAIN"
          ? { uncertaintyVi: "Ý nghĩa trong ngữ cảnh còn chưa rõ." }
          : {}),
        createdAt: now,
        updatedAt: now,
      };
      this.observations.push(obs);
      publish({ type: "observation.upserted", observation: obs });
    }

    // The core lists contextual refs more broadly than rule-triggering direct
    // findings. Restrict non-INFO links to findings actually supplied to policy.
    let support = findings.filter(
      (f) =>
        f.status === "ACTIVE" &&
        f.sourcePath !== "SAFE_DEGRADED_FALLBACK" &&
        f.evidence.every((e) =>
          decision.evidenceRefs.some(
            (r) =>
              r.spanId === e.spanId &&
              r.revision === e.revision &&
              r.quote === e.quote,
          ),
        ),
    );
    if (decision.riskLevel === "CRITICAL")
      support = support.filter((f) =>
        decision.activeFindingIds.includes(f.findingId),
      );
    else if (decision.riskLevel === "WARNING")
      support = support.filter(
        (f) => f.actor === "REMOTE_PARTICIPANT" && f.assertion === "DIRECT",
      );
    else if (decision.riskLevel === "CAUTION")
      support = support.filter(
        (f) =>
          f.actor === "REMOTE_PARTICIPANT" &&
          ["DIRECT", "UNCERTAIN"].includes(f.assertion),
      );
    if (
      (decision.riskLevel !== "INFO" && !support.length) ||
      support.some(
        (f) =>
          !this.observations.some(
            (o) => o.id === f.findingId && o.status === "validated",
          ),
      )
    )
      throw new Error("Evidence cannot be presented exactly");
    const projected = policy(
      decision,
      support.map((f) => f.findingId),
      now,
      kb,
      this.policyDecisions.at(-1)?.id,
      knowledge,
    );
    this.policyDecisions.push(projected);
    publish({ type: "policy.issued", decision: projected });
  }
}
