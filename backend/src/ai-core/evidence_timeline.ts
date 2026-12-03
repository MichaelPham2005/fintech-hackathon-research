import type { PolicyDecision, ValidatedFinding } from "./contracts.js";
import type { z } from "zod";
import { investigationContextSchema } from "../self-test/output.js";

type Timeline = z.infer<typeof investigationContextSchema>;
/** Read-only view over the same authoritative findings and current transcript revisions. */
export function inspectEvidenceTimeline(
  decision: PolicyDecision,
  findings: readonly ValidatedFinding[],
  getSpan: (id: string) => { revision: number; text: string } | undefined,
): Timeline {
  const supportingRefs: Timeline["supportingRefs"] = [];
  const opposingRefs: Timeline["opposingRefs"] = [];
  const unknowns = new Set(decision.uncertainty);
  for (const finding of findings) {
    const supporting =
      finding.status === "ACTIVE" &&
      finding.assertion === "DIRECT" &&
      finding.observationSupport === "SUPPORTED" &&
      finding.actor === "REMOTE_PARTICIPANT";
    const opposing =
      finding.status !== "ACTIVE" ||
      (finding.assertion === "NEGATED" &&
        finding.observationSupport === "SUPPORTED");
    if (
      finding.status === "ACTIVE" &&
      (finding.assertion === "UNCERTAIN" ||
        finding.observationSupport === "AMBIGUOUS")
    )
      unknowns.add(
        "Ý nghĩa hoặc mức hỗ trợ của nhận định " +
          finding.findingId +
          " còn chưa rõ.",
      );
    if (!supporting && !opposing) continue;
    for (const ref of finding.evidence) {
      const span = getSpan(ref.spanId);
      const validity: Timeline["supportingRefs"][number]["validity"] = !span
        ? "missing"
        : span.revision !== ref.revision
          ? "superseded"
          : span.text.includes(ref.quote)
            ? "current"
            : "missing";
      const item = {
        findingId: finding.findingId,
        spanId: ref.spanId,
        revision: ref.revision,
        quoteVi: ref.quote,
        actor: finding.actor,
        speaker: ref.speaker,
        assertion: finding.assertion,
        status: finding.status,
        validity,
      };
      if (supporting && validity === "current") supportingRefs.push(item);
      if (opposing) opposingRefs.push(item);
      if (validity === "missing")
        unknowns.add(
          "Bằng chứng " + ref.spanId + " chưa có trong transcript hiện tại.",
        );
    }
  }
  if (supportingRefs.length > 64 || opposingRefs.length > 64)
    unknowns.add(
      "Đối chiếu hiển thị tối đa 64 tham chiếu gần nhất trong mỗi nhóm.",
    );
  return investigationContextSchema.parse({
    hypotheses: decision.scenarioLabels,
    supportingRefs: supportingRefs.slice(-64),
    opposingRefs: opposingRefs.slice(-64),
    unknowns: [...unknowns],
    identityVerificationStatus: "UNVERIFIED",
  });
}
