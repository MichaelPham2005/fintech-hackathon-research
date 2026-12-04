import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import { SelfTestRunEngine } from "../dist/self-test/run.js";
import { loadAndCompileKnowledgeBase } from "../dist/ai-core/kb_compiler.js";

test("a timed-out turn cannot seed unverified fallback findings into the next Gemini request", async () => {
  let calls = 0;
  const { engine, requests } = make((span) => {
    if (++calls === 1) throw Error("provider unavailable");
    return calls === 3 ? [finding(span, "ACTION", "TRANSFER", "DIRECT")] : [];
  });
  turn(engine, "advance");
  await until(() => engine.snapshot().status === "degraded");
  turn(engine, "advance");
  await until(() => requests.length === 2);
  assert.deepEqual(requests[1].priorActiveFindings, []);
  assert.equal(requests[1].recentSpans.length, 2);
  await until(() => engine.snapshot().policyDecisions.length === 1);
  turn(engine, "advance");
  await until(() => engine.snapshot().policyDecisions.length === 2);
  assert.equal(engine.snapshot().policyDecisions.at(-1).level, "info");
  assert.deepEqual(
    engine.snapshot().observations.map((o) => o.code),
    ["TRANSFER"],
  );
  engine.stop();
});

function make(extract, scenarioId = "police-impersonation") {
  const events = [];
  const requests = [];
  const opts = {
    id: randomUUID(),
    scenarioId,
    selfTestConsent: true,
    knowledge: loadAndCompileKnowledgeBase(),
    emit: (event) => events.push(event),
    extractor: {
      adapterId: "synthetic",
      promptVersion: "test",
      async extract(req) {
        requests.push(req);
        const findings = await extract(req.recentSpans.at(-1), req);
        return {
          ok: true,
          wireValid: true,
          canonicalExtractionJson: JSON.stringify({
            findings,
            scenarioHypotheses: [],
            uncertainties: [],
            truncated: false,
          }),
          providerLatencyMs: 1,
          retractedTargets: [],
        };
      },
    },
  };
  return { engine: new SelfTestRunEngine(opts), opts, events, requests };
}
const turn = (engine, type, text) =>
  engine.command({ type, text, commandId: randomUUID() });
async function until(check) {
  for (let i = 0; i < 250; i++) {
    if (check()) return;
    await delay(10);
  }
  assert.fail("timed out waiting for engine event");
}
function finding(s, kind, taxonomyId, assertion) {
  return {
    kind,
    taxonomyId,
    actor: s.speaker,
    assertion,
    observationSupport: "SUPPORTED",
    evidence: [{ spanId: s.spanId, quote: s.textRedacted }],
  };
}
test("one consent enables only the fixed synthetic caller; classify ordered prefixes and link exact evidence", async () => {
  const { engine, opts, requests, events } = make((s) => {
    if (s.textRedacted.includes("cán bộ"))
      return [finding(s, "CLAIM", "AUTHORITY_CLAIM", "DIRECT")];
    if (s.textRedacted.includes("với ai"))
      return [finding(s, "TACTIC", "ISOLATION", "DIRECT")];
    if (s.textRedacted.includes("chuyển tiền ngay"))
      return [finding(s, "ACTION", "TRANSFER", "DIRECT")];
    return [];
  });
  assert.throws(
    () => new SelfTestRunEngine({ ...opts, selfTestConsent: false }),
  );
  const cmd = { type: "advance", commandId: randomUUID() };
  engine.command(cmd);
  engine.command(cmd);
  await until(() => engine.snapshot().policyDecisions.length === 1);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].recentSpans.length, 1);
  assert.doesNotMatch(
    JSON.stringify(requests[0]),
    /police-impersonation|chuyển tiền ngay/,
  );
  for (let i = 2; i <= 3; i++) {
    turn(engine, "advance");
    await until(() => engine.snapshot().policyDecisions.length === i);
  }
  const snapshot = engine.snapshot();
  assert.equal(snapshot.policyDecisions.at(-1).level, "critical");
  assert.doesNotMatch(snapshot.policyDecisions.at(-1).summaryVi, /RULE_/);
  assert.ok(snapshot.policyDecisions.at(-1).actionVi.length > 0);
  assert.ok(
    snapshot
      .policyDecisions.at(-1)
      .summaryVi.endsWith(snapshot.policyDecisions.at(-1).actionVi),
  );
  assert.match(snapshot.policyDecisions.at(-1).reasonCodes.join(","), /RULE_CRIT_/);
  for (const oid of snapshot.policyDecisions.at(-1).observationIds) {
    const obs = snapshot.observations.find((o) => o.id === oid);
    for (const id of obs.evidenceIds) {
      const ev = snapshot.evidence.find((e) => e.id === id);
      assert.ok(
        snapshot.transcript
          .find((t) => t.id === ev.utteranceId)
          .text.includes(ev.quote),
      );
    }
  }
  assert.ok(
    events.findIndex((e) => e.type === "evidence.upserted") <
      events.findIndex((e) => e.type === "observation.upserted"),
  );
  assert.throws(() => turn(engine, "advance"));
  turn(engine, "text", "Tôi không đọc mã đâu.");
  await until(() => requests.length === 4);
  assert.equal(requests.at(-1).recentSpans.at(-1).speaker, "PROTECTED_USER");
  await until(() => engine.snapshot().policyDecisions.length === 4);
  turn(engine, "finish");
  assert.equal(engine.snapshot().status, "completed");
  assert.equal(engine.snapshot().transcript.length, 4);
  engine.stop();
  assert.deepEqual(engine.snapshot().transcript, []);
});
test("negated reminder remains informational; STT reply uses the protected speaker", async () => {
  const { engine, requests } = make(
    (s) => [finding(s, "ACTION", "DISCLOSE_SECRET", "NEGATED")],
    "otp-negation",
  );
  turn(engine, "advance");
  await until(() => engine.snapshot().policyDecisions.length === 1);
  assert.equal(engine.snapshot().policyDecisions[0].level, "info");
  assert.equal(engine.snapshot().evidence[0].assertionType, "negated");
  engine.voice("Tôi không đọc mã đâu.", randomUUID(), {
    durationMs: 600,
    sttMs: 100,
  });
  await until(() => requests.length === 2);
  assert.equal(requests[1].recentSpans.at(-1).speaker, "PROTECTED_USER");
  assert.equal(
    engine.snapshot().stages.find((s) => s.id === "speech_to_text").status,
    "complete",
  );
  engine.stop();
});
test("provider failure is degraded and does not produce an INFO decision; stop cancels a pending response", async () => {
  const failed = make(() => {
    throw Error("provider error");
  });
  turn(failed.engine, "advance");
  await until(() => failed.engine.snapshot().status === "degraded");
  assert.equal(failed.engine.snapshot().policyDecisions.length, 0);
  failed.engine.stop();
  let release;
  const running = make(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  turn(running.engine, "advance");
  await until(() => release);
  running.engine.stop();
  const version = running.engine.stateVersion;
  release([]);
  await delay(30);
  assert.equal(running.engine.stateVersion, version);
  assert.equal(running.engine.snapshot().transcript.length, 0);
  assert.throws(() => turn(running.engine, "text", "hello"));
});
test("STT failure produces a retryable speech-stage error and a successful typed reply restores analysis", async () => {
  const { engine, events } = make(() => []);
  engine.voiceFailed();
  const degraded = events.find((e) => e.type === "service.degraded");
  assert.deepEqual(degraded.degradation.affectedStages, ["speech_to_text"]);
  assert.equal(engine.snapshot().transcript.length, 0);
  turn(engine, "text", "Xin nhắc lại.");
  await until(() => engine.snapshot().policyDecisions.length === 1);
  assert.equal(engine.snapshot().status, "playing");
  assert.equal(engine.snapshot().degradation, undefined);
  engine.stop();
  const version = engine.stateVersion;
  engine.voiceFailed();
  assert.equal(engine.stateVersion, version);
});

test("continuous cadence queues latest revisions, does not repeat silence, and stop flushes retained memory", async () => {
  const { engine, requests } = make(() => []);
  assert.equal(typeof engine.startContinuous, "function");
  engine.startContinuous({ intervalMs: 3000, diagnostics: true });
  turn(engine, "advance");
  engine.streamTranscript({
    spanId: "speech-1",
    revision: 1,
    startMs: 0,
    endMs: 200,
    text: "Xin nghe",
    isFinal: false,
  });
  engine.streamTranscript({
    spanId: "speech-1",
    revision: 2,
    startMs: 0,
    endMs: 400,
    text: "Xin nghe lai",
    isFinal: true,
  });
  assert.equal(engine.snapshot().transcript.length, 2);
  assert.equal(engine.snapshot().transcript[1].text, "Xin nghe lai");
  assert.throws(() =>
    engine.streamTranscript({
      spanId: "speech-1",
      revision: 1,
      startMs: 0,
      endMs: 200,
      text: "stale",
      isFinal: false,
    }),
  );
  await delay(100);
  assert.equal(requests.length, 0);
  await delay(3100);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].recentSpans.length, 2);
  assert.equal(requests[0].recentSpans[1].revision, 2);
  assert.equal(requests[0].syntheticDiagnostics, true);
  await delay(3000);
  assert.equal(requests.length, 1);
  turn(engine, "text", "Toi dang nghe");
  await engine.stopContinuous();
  assert.equal(requests.length, 2);
  assert.equal(engine.continuousActive, false);
  assert.equal(engine.snapshot().status, "completed");
  assert.equal(engine.snapshot().transcript.length, 3);
  const trace = engine.traces().traces[0];
  assert.equal(typeof trace.diagnostics.input, "string");
  assert.equal(typeof trace.diagnostics.validation, "string");
  assert.match(trace.diagnostics.jobId, /^job_/);
  engine.stop();
  assert.deepEqual(engine.traces(), { traces: [] });
});

test("continuous stable revisions validate evidence and retain accepted findings across cadence calls", async () => {
  const { engine, requests } = make((s) => [
    finding(s, "ACTION", "DISCLOSE_SECRET", "NEGATED"),
  ]);
  engine.startContinuous({ intervalMs: 3000, diagnostics: false });
  engine.streamTranscript({
    spanId: "one",
    revision: 1,
    startMs: 0,
    endMs: 100,
    text: "Toi khong doc ma",
    isFinal: false,
  });
  await delay(3100);
  assert.equal(requests.length, 0);
  engine.streamTranscript({
    spanId: "one",
    revision: 2,
    startMs: 0,
    endMs: 200,
    text: "Toi khong doc ma dau",
    isFinal: true,
  });
  await until(() => requests.length === 1).catch(async () => {
    await delay(600);
  });
  await until(() => engine.snapshot().observations.length === 1);
  assert.equal(engine.snapshot().transcript[0].revision, 2);
  assert.equal(engine.snapshot().evidence[0].status, "validated");
  turn(engine, "text", "Xin nhac lai");
  await engine.stopContinuous();
  assert.equal(requests[1].priorActiveFindings.length, 1);
  assert.equal(
    engine.traces().traces.some((t) => t.diagnostics),
    false,
  );
  engine.stop();
});

test("continuous stop is bounded and revocation clears an ignoring provider", async () => {
  let release;
  const { engine, requests } = make(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  engine.startContinuous({ intervalMs: 3000, diagnostics: true });
  turn(engine, "text", "Xin nghe lai");
  const started = performance.now();
  await engine.stopContinuous();
  assert.ok(performance.now() - started < 3800);
  assert.equal(requests.length, 1);
  assert.equal(engine.snapshot().policyDecisions.length, 0);
  const trace = engine.traces().traces[0];
  assert.equal(trace.errorCode, "TIMEOUT");
  assert.equal(trace.diagnostics.rawModelOutput, null);
  assert.equal(trace.diagnostics.canonicalOutput, null);
  assert.equal(trace.diagnostics.usedDegradedFallback, true);
  engine.stop();
  release([]);
  await delay(30);
  assert.deepEqual(engine.traces(), { traces: [] });
});

test("a revision arriving during extraction rejects stale findings and future prompts omit obsolete memory", async () => {
  let release;
  let count = 0;
  const { engine, requests } = make((s) =>
    ++count === 1
      ? new Promise((resolve) => {
          release = () =>
            resolve([finding(s, "ACTION", "DISCLOSE_SECRET", "NEGATED")]);
        })
      : [],
  );
  engine.startContinuous({ intervalMs: 3000, diagnostics: true });
  engine.streamTranscript({
    spanId: "changing",
    revision: 1,
    startMs: 0,
    endMs: 100,
    text: "Toi khong doc ma",
    isFinal: true,
  });
  await delay(3100);
  assert.equal(typeof release, "function");
  engine.streamTranscript({
    spanId: "changing",
    revision: 2,
    startMs: 0,
    endMs: 200,
    text: "Toi dang nghe",
    isFinal: false,
  });
  release();
  await until(() => engine.snapshot().status === "degraded");
  assert.equal(engine.snapshot().observations.length, 0);
  engine.streamTranscript({
    spanId: "changing",
    revision: 3,
    startMs: 0,
    endMs: 300,
    text: "Toi dang nghe lai",
    isFinal: true,
  });
  await engine.stopContinuous();
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1].priorActiveFindings, []);
  assert.equal(requests[1].recentSpans[0].revision, 3);
  engine.stop();
});

test("later-turn interim STT spans anchor after the latest caller turn and stay stable on finalization", async () => {
  const { engine } = make(() => []);
  try {
    engine.startContinuous({ intervalMs: 3000, diagnostics: false });
    // Caller turn 1 at 1s-5s
    engine.recordAgentCallerTurn("Chào anh, tôi là cán bộ.", "caller-1", 4000, 1000);
    // User turn 1 finalizes at 8s
    engine.streamTranscript({
      spanId: "turn-1",
      revision: 1,
      startMs: 0,
      endMs: 8000,
      text: "Tôi nghe đây",
      isFinal: true,
    });
    // Caller turn 2 plays later at 10s-16s (startMs=10000, duration=6000)
    engine.recordAgentCallerTurn("Anh cần xác minh gấp.", "caller-2", 6000, 10000);
    const caller2 = engine.snapshot().transcript.find((t) => t.id === "caller-2");
    assert.ok(caller2);

    // User turn 2 interim arrives with previous utterance's endMs (8000, BEFORE caller-2's 10000!)
    engine.streamTranscript({
      spanId: "turn-2",
      revision: 1,
      startMs: 8000,
      endMs: 18500,
      text: "Tôi không",
      isFinal: false,
    });
    const interimTurn2 = engine.snapshot().transcript.find((t) => t.id === "stt-turn-2");
    assert.ok(interimTurn2);
    assert.ok(
      interimTurn2.startedAtMs >= caller2.startedAtMs,
      `Expected interim turn 2 (${interimTurn2.startedAtMs}) >= caller 2 (${caller2.startedAtMs})`,
    );

    // User turn 2 finalizes with word startOffset (17500); displayed timestamp must not jump
    engine.streamTranscript({
      spanId: "turn-2",
      revision: 2,
      startMs: 17500,
      endMs: 19500,
      text: "Tôi không chuyển tiền đâu.",
      isFinal: true,
    });
    const finalTurn2 = engine.snapshot().transcript.find((t) => t.id === "stt-turn-2");
    assert.ok(finalTurn2);
    assert.equal(finalTurn2.startedAtMs, interimTurn2.startedAtMs);
    assert.ok(finalTurn2.startedAtMs >= caller2.startedAtMs);
  } finally {
    engine.stop();
  }
});

test("callerContext unlocks on high-stability interim and ignores same-text final watermark churn", async () => {
  const { engine } = make(() => []);
  try {
    engine.startContinuous({ intervalMs: 3000, diagnostics: false });
    engine.streamTranscript({
      spanId: "u1",
      revision: 1,
      startMs: 0,
      endMs: 1000,
      text: "Tôi không tin",
      isFinal: false,
      stability: 0.01,
    });
    const unstableCtx = engine.callerContext();
    assert.equal(unstableCtx.pendingTranscript, true);

    // High stability with identical text unlocks caller without bumping watermark
    engine.streamTranscript({
      spanId: "u1",
      revision: 2,
      startMs: 0,
      endMs: 1200,
      text: "Tôi không tin",
      isFinal: false,
      stability: 0.9,
    });
    const stableCtx = engine.callerContext();
    assert.equal(stableCtx.pendingTranscript, false);
    assert.equal(stableCtx.transcriptWatermark, unstableCtx.transcriptWatermark);

    // Late isFinal=true with punctuation/case-only changes does NOT invalidate in-flight caller generation
    engine.streamTranscript({
      spanId: "u1",
      revision: 3,
      startMs: 0,
      endMs: 1300,
      text: "tôi không tin.",
      isFinal: true,
    });
    const finalCtx = engine.callerContext();
    assert.equal(finalCtx.pendingTranscript, false);
    assert.equal(finalCtx.transcriptWatermark, stableCtx.transcriptWatermark);

    // Actual new words DO bump caller watermark
    engine.streamTranscript({
      spanId: "u2",
      revision: 1,
      startMs: 1500,
      endMs: 2000,
      text: "Tôi cúp máy đây",
      isFinal: false,
      stability: 0.01,
    });
    const newWordsCtx = engine.callerContext();
    assert.equal(newWordsCtx.pendingTranscript, true);
    assert.ok(newWordsCtx.transcriptWatermark > finalCtx.transcriptWatermark);
  } finally {
    engine.stop();
  }
});
