import { test } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as tick } from "node:timers/promises";
import { performance } from "node:perf_hooks";
import { createProtectionWorkflow } from "../dist/ai-core/protection_workflow.js";
import {
  DEFAULT_DEADLINE_CONFIG,
  StatefulHybridSessionCoordinator,
} from "../dist/ai-core/deadline_scheduler.js";
import { AuthoritativeSessionStateManager } from "../dist/ai-core/state_reducer.js";
import { loadAndCompileKnowledgeBase } from "../dist/ai-core/kb_compiler.js";
import { validateExtractionOutput } from "../dist/ai-core/validator.js";
import { presentKnowledge } from "../dist/self-test/knowledge.js";

const kb = loadAndCompileKnowledgeBase("strict_release");
const span = {
  spanId: "s1",
  revision: 1,
  speaker: "REMOTE_PARTICIPANT",
  startMs: 0,
  endMs: 100,
  textRedacted:
    "Tôi là cán bộ công an. Không được nói với ai. Chuyển tiền ngay.",
};
const canonical = JSON.stringify({
  findings: [
    ["CLAIM", "AUTHORITY_CLAIM", "Tôi là cán bộ công an."],
    ["TACTIC", "ISOLATION", "Không được nói với ai."],
    ["ACTION", "TRANSFER", "Chuyển tiền ngay."],
  ].map(([kind, taxonomyId, quote]) => ({
    kind,
    taxonomyId,
    actor: "REMOTE_PARTICIPANT",
    assertion: "DIRECT",
    observationSupport: "SUPPORTED",
    evidence: [{ spanId: "s1", quote }],
  })),
  scenarioHypotheses: [],
  uncertainties: [],
  truncated: false,
});
const response = (raw = canonical) => ({
  ok: true,
  httpStatus: 200,
  timedOut: false,
  rateLimited: false,
  errorCode: null,
  wireValid: true,
  canonicalExtractionJson: raw,
  retractedTargets: [],
  inputTokens: 0,
  outputTokens: 0,
  thoughtsTokens: 0,
  providerLatencyMs: 1,
});

function setup(raw = canonical, syntheticCaller = true) {
  const manager = new AuthoritativeSessionStateManager("call", kb);
  const current = new Map([[span.spanId, span.revision]]);
  const requests = [];
  const deps = {
    stateManager: manager,
    kb,
    syntheticCaller,
    config: { ...DEFAULT_DEADLINE_CONFIG },
    extractor: {
      adapterId: "fixture",
      promptVersion: "fixture",
      async extract(request) {
        requests.push(request);
        return response(raw);
      },
    },
    isSnapshotCurrent: (spans) =>
      spans.every((s) => current.get(s.spanId) === s.revision),
    latestRevision: (id) => current.get(id) ?? 0,
    revisionFence: (spans) =>
      JSON.stringify(spans.map((s) => [s.spanId, current.get(s.spanId)])),
  };
  return { manager, current, requests, deps };
}
function input(s = span) {
  return {
    input: {
      jobId: "job",
      firstArrivalMonoMs: performance.now(),
      epochAtDispatch: 1,
      batchSpans: [s],
      authorizedSpans: [s],
      recentMerged: [s],
      watermarkMs: s.endMs,
      controller: new AbortController(),
    },
    commitResult: null,
    knowledge: null,
  };
}

test("five typed graph stages preserve synchronous commit decisions, findings and duplicate alerts", async () => {
  const { deps, manager, requests } = setup();
  const graph = createProtectionWorkflow(deps);
  const direct = new AuthoritativeSessionStateManager("call", kb);
  for (let version = 1; version <= 2; version++) {
    const update = input();
    const stages = [];
    let commitResult, knowledge;
    for await (const step of await graph.stream(update, {
      streamMode: "updates",
    })) {
      stages.push(...Object.keys(step));
      if (step.evaluate_policy)
        commitResult = step.evaluate_policy.commitResult;
      if (step.present_knowledge) knowledge = step.present_knowledge.knowledge;
    }
    assert.deepEqual(stages, [
      "extract",
      "validate",
      "reduce_state",
      "evaluate_policy",
      "present_knowledge",
    ]);
    const validation = validateExtractionOutput({
      rawJsonText: canonical,
      authorizedSpans: [span],
      callId: "call",
      observedAtMs: span.endMs,
      stateVersion: version,
      consentEpoch: 1,
      sourcePath: "FAST_LLM",
    });
    const expected = direct.commit({
      jobId: "job",
      sourcePath: "FAST_LLM",
      jobConsentEpoch: 1,
      inputWatermarkMs: span.endMs,
      baseStateVersion: version - 1,
      validatedFindings: validation.validatedFindings,
      updatedSpans: [span],
      modelUncertainties: [],
      analysisDegraded: false,
    });
    assert.equal(expected.decision.riskLevel, "CRITICAL");
    assert.deepEqual(commitResult, expected);
    assert.deepEqual(manager.findings, direct.findings);
    assert.deepEqual(manager.emittedAlerts, direct.emittedAlerts);
    assert.deepEqual(knowledge, presentKnowledge(kb, expected.decision));
  }
  assert.equal(requests.length, 2);
  assert.equal(manager.suppressedDuplicateAlerts, 1);
});

for (const [name, raw] of [
  ["malformed JSON", "{"],
  [
    "unmatched evidence",
    JSON.stringify({
      ...JSON.parse(canonical),
      findings: JSON.parse(canonical).findings.map((finding) => ({
        ...finding,
        evidence: [{ spanId: "s1", quote: "invented quote" }],
      })),
    }),
  ],
  [
    "truncated output",
    canonical.replace('"truncated":false', '"truncated":true'),
  ],
]) {
  test(
    name + " cannot seed synthetic session memory or retry its provider",
    async () => {
      const { manager, requests, deps } = setup(raw);
      const result = await createProtectionWorkflow(deps).invoke(input());
      assert.equal(requests.length, 1);
      assert.deepEqual(manager.findings, []);
      assert.equal(result.commitResult.decision.analysisStatus, "DEGRADED");
      assert.equal(result.commitResult.decision.riskLevel, "INFO");
    },
  );
}

test("a revision between validation and reduction discards stale findings", async () => {
  const { manager, deps, current } = setup();
  const original = deps.isSnapshotCurrent;
  let first = true;
  deps.isSnapshotCurrent = (spans) => {
    const valid = original(spans);
    if (first) {
      first = false;
      queueMicrotask(() => current.set(span.spanId, 2));
    }
    return valid;
  };
  const result = await createProtectionWorkflow(deps).invoke(input());
  assert.equal(result.staleSnapshot, true);
  assert.deepEqual(manager.findings, []);
  assert.equal(result.commitResult.decision.analysisStatus, "DEGRADED");
});

test("consent revocation between reduction and policy purges state and stops presentation", async () => {
  const { manager, deps } = setup();
  const reduce = manager.reduce.bind(manager);
  manager.reduce = (envelope) => {
    const result = reduce(envelope);
    queueMicrotask(() => manager.revokeConsent());
    return result;
  };
  const result = await createProtectionWorkflow(deps).invoke(input());
  assert.equal(result.commitResult, null);
  assert.equal(result.knowledge, null);
  assert.deepEqual(manager.findings, []);
  assert.deepEqual(manager.emittedAlerts, []);
});

test("a revision after reduction fences policy and excludes stale memory from the next request", async () => {
  const { manager, deps, current, requests } = setup();
  const reduce = manager.reduce.bind(manager);
  manager.reduce = (envelope) => {
    const result = reduce(envelope);
    queueMicrotask(() => current.set(span.spanId, 2));
    return result;
  };
  const graph = createProtectionWorkflow(deps);
  const first = await graph.invoke(input());
  assert.equal(first.commitResult, null);
  assert.equal(first.knowledge, null);
  assert.deepEqual(manager.emittedAlerts, []);
  manager.reduce = reduce;
  deps.extractor.extract = async (request) => {
    requests.push(request);
    return response(
      JSON.stringify({
        findings: [],
        scenarioHypotheses: [],
        uncertainties: [],
        truncated: false,
      }),
    );
  };
  const second = await graph.invoke(input({ ...span, revision: 2 }));
  assert.deepEqual(requests[1].priorActiveFindings, []);
  assert.equal(second.commitResult.decision.riskLevel, "INFO");
  assert.ok(
    manager.findings.every((finding) => finding.status === "RETRACTED"),
  );
});

test("a newer authoritative commit prevents an older graph reduction from evaluating policy", () => {
  const manager = new AuthoritativeSessionStateManager("call", kb);
  const envelope = {
    jobId: "first",
    sourcePath: "FAST_LLM",
    jobConsentEpoch: 1,
    inputWatermarkMs: 100,
    baseStateVersion: 0,
    validatedFindings: [],
  };
  const reduced = manager.reduce(envelope);
  const next = manager.commit({
    ...envelope,
    jobId: "next",
    baseStateVersion: 1,
  });
  assert.equal(next.accepted, true);
  assert.deepEqual(manager.evaluateCommit(reduced), {
    accepted: false,
    decision: null,
    alertEmitted: false,
  });
});

test("an expired arrival budget skips extraction and keeps the fallback degraded", async () => {
  const { deps, requests, manager } = setup();
  const update = input();
  update.input.firstArrivalMonoMs -= deps.config.totalDecisionBudgetMs;
  const result = await createProtectionWorkflow(deps).invoke(update);
  assert.equal(requests.length, 0);
  assert.equal(result.extraction.droppedByBackpressure, true);
  assert.equal(result.extraction.usedDegradedFallback, true);
  assert.deepEqual(manager.findings, []);
  assert.equal(result.commitResult.decision.analysisStatus, "DEGRADED");
});

function coordinator(t, extract, config = {}) {
  const owner = new StatefulHybridSessionCoordinator({
    callId: "call",
    kb,
    sourceMode: "self_test_script",
    extractor: { adapterId: "fixture", promptVersion: "fixture", extract },
    config: { coalesceWindowMs: 0, ...config },
  });
  owner.grantConsent("PROTECTED_USER");
  t.after(() => owner.revokeConsent());
  return owner;
}

test("coordinator deadline aborts once and a late provider cannot append a second decision", async (t) => {
  const deferred = Promise.withResolvers();
  const started = Promise.withResolvers();
  let calls = 0;
  const owner = coordinator(
    t,
    (request) => {
      calls++;
      started.resolve(request);
      return deferred.promise;
    },
    { totalDecisionBudgetMs: 120, minLlmTimeoutMs: 10, postProcReserveMs: 10 },
  );
  const pending = owner.ingestSpan(span);
  const request = await started.promise;
  const metrics = await pending;
  assert.equal(request.signal.aborted, true);
  assert.ok(request.timeoutMs <= 110);
  assert.equal(metrics.usedDegradedFallback, true);
  assert.equal(metrics.within2sTarget, false);
  assert.deepEqual(owner.stateManager.findings, []);
  deferred.resolve(response());
  await tick();
  assert.equal(calls, 1);
  assert.equal(owner.metricsLog.length, 1);
  assert.deepEqual(owner.stateManager.findings, []);
});

test("revocation rejects both the in-flight and coalesced pending batch", async (t) => {
  const deferred = Promise.withResolvers();
  const started = Promise.withResolvers();
  let calls = 0;
  const owner = coordinator(t, () => {
    calls++;
    started.resolve();
    return deferred.promise;
  });
  const first = owner.ingestSpan(span);
  const firstRejected = assert.rejects(first, /Consent revoked/);
  await started.promise;
  const second = owner.ingestSpan({ ...span, spanId: "s2", endMs: 200 });
  const secondRejected = assert.rejects(second, /Consent revoked/);
  owner.revokeConsent();
  await Promise.all([firstRejected, secondRejected]);
  deferred.resolve(response());
  await tick();
  assert.equal(calls, 1);
  assert.equal(owner.metricsLog.length, 0);
  assert.deepEqual(owner.stateManager.findings, []);
});

test("a revision between policy and presentation prevents coordinator publication", async (t) => {
  const owner = coordinator(t, async () => response());
  const evaluate = owner.stateManager.evaluateCommit.bind(owner.stateManager);
  owner.stateManager.evaluateCommit = (reduced) => {
    const result = evaluate(reduced);
    queueMicrotask(() => owner.observeRevision({ ...span, revision: 2 }));
    return result;
  };
  const metrics = await owner.ingestSpan(span);
  assert.equal(metrics.decision, null);
  assert.equal(metrics.knowledge, null);
  assert.equal(metrics.within2sTarget, false);
  assert.ok(
    owner.stateManager.findings.every(
      (finding) => finding.status === "RETRACTED",
    ),
  );
});

test("unrelated newly admitted spans preserve a still-current decision", async (t) => {
  const owner = coordinator(t, async () => response());
  const evaluate = owner.stateManager.evaluateCommit.bind(owner.stateManager);
  owner.stateManager.evaluateCommit = (reduced) => {
    const result = evaluate(reduced);
    queueMicrotask(() =>
      owner.observeRevision({ ...span, spanId: "unrelated" }),
    );
    return result;
  };
  const metrics = await owner.ingestSpan(span);
  assert.equal(metrics.decision.riskLevel, "CRITICAL");
  assert.deepEqual(metrics.knowledge, presentKnowledge(kb, metrics.decision));
});
