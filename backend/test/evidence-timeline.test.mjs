import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectEvidenceTimeline } from "../dist/ai-core/evidence_timeline.js";
import { evaluateDeterministicPolicy } from "../dist/ai-core/policy_engine.js";
import { loadAndCompileKnowledgeBase } from "../dist/ai-core/kb_compiler.js";

const kb = loadAndCompileKnowledgeBase("strict_release");
function finding(id, assertion, status, revision, quote) {
  return {
    findingId: id,
    callId: "call",
    observedAtMs: revision * 10,
    kind: "ACTION",
    taxonomyId: "DISCLOSE_SECRET",
    actor: "REMOTE_PARTICIPANT",
    assertion,
    observationSupport: "SUPPORTED",
    sourcePath: "FAST_LLM",
    stateVersion: revision,
    consentEpoch: 1,
    status,
    evidence: [
      {
        sourceCallId: "call",
        spanId: "span",
        revision,
        quote,
        startMs: 0,
        endMs: 10,
        speaker: "REMOTE_PARTICIPANT",
        provenance: "CURRENT_CALL",
      },
    ],
  };
}
test("timeline reuses authoritative supporting, negated and superseded references without changing policy", () => {
  const findings = [
    finding("old", "DIRECT", "RETRACTED", 1, "Đọc OTP cho tôi."),
    finding("new", "NEGATED", "ACTIVE", 2, "Không đọc OTP."),
  ];
  const decision = evaluateDeterministicPolicy({
    callId: "call",
    stateVersion: 2,
    consentEpoch: 1,
    findings,
    analysisStatus: "OK",
    kb,
  });
  const before = structuredClone(findings);
  const view = inspectEvidenceTimeline(decision, findings, () => ({
    revision: 2,
    text: "Không đọc OTP.",
  }));
  assert.equal(decision.riskLevel, "INFO");
  assert.equal(view.supportingRefs.length, 0);
  assert.equal(view.opposingRefs.length, 2);
  assert.equal(view.opposingRefs[0].validity, "superseded");
  assert.equal(view.opposingRefs[1].validity, "current");
  assert.equal(view.opposingRefs[1].speaker, "REMOTE_PARTICIPANT");
  assert.equal(view.identityVerificationStatus, "UNVERIFIED");
  assert.deepEqual(findings, before);
});
test("timeline support requires a current matching transcript and remains bounded", () => {
  const findings = Array.from({ length: 70 }, (_, i) =>
    finding("f" + i, "DIRECT", "ACTIVE", 1, "Đọc OTP cho tôi."),
  );
  const decision = evaluateDeterministicPolicy({
    callId: "call",
    stateVersion: 1,
    consentEpoch: 1,
    findings,
    analysisStatus: "OK",
    kb,
  });
  const view = inspectEvidenceTimeline(decision, findings, () => ({
    revision: 1,
    text: "Đọc OTP cho tôi.",
  }));
  assert.equal(view.supportingRefs.length, 64);
  const missing = inspectEvidenceTimeline(decision, findings, () => undefined);
  assert.equal(missing.supportingRefs.length, 0);
  assert.ok(missing.unknowns.some((message) => message.includes("transcript")));
});
