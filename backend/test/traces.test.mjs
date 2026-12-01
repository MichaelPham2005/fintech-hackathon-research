import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { SelfTestRunEngine } from "../dist/self-test/run.js";
import { loadAndCompileKnowledgeBase } from "../dist/ai-core/kb_compiler.js";

const response = (extra = {}) => ({
  ok: true,
  httpStatus: 200,
  timedOut: false,
  rateLimited: false,
  errorCode: null,
  wireValid: true,
  canonicalExtractionJson: JSON.stringify({
    findings: [],
    scenarioHypotheses: [],
    uncertainties: [],
    truncated: false,
  }),
  retractedTargets: [],
  inputTokens: 12,
  outputTokens: 7,
  thoughtsTokens: 0,
  providerLatencyMs: 999999,
  diagnostic: {
    payload: "PRIVATE PROMPT",
    rawText: "PRIVATE CONTENT",
    finishReason: null,
    wireErrors: [],
  },
  ...extra,
});
const make = (extract) =>
  new SelfTestRunEngine({
    id: randomUUID(),
    scenarioId: "otp-negation",
    selfTestConsent: true,
    modelId: "local-model",
    knowledge: loadAndCompileKnowledgeBase(),
    emit() {},
    extractor: {
      adapterId: "fake-provider",
      promptVersion: "compact-test",
      extract,
    },
  });
const turn = (engine) =>
  engine.command({
    type: "text",
    text: "PRIVATE TRANSCRIPT",
    commandId: randomUUID(),
  });
async function until(check) {
  for (let i = 0; i < 350; i++) {
    if (check()) return;
    await delay(10);
  }
  assert.fail("timed out waiting");
}

test("real extraction wrapper stores strict metadata, measured latency, tokens and independent snapshots", async () => {
  const engine = make(async () => response());
  try {
    turn(engine);
    assert.equal(typeof engine.traces, "function");
    await until(() => engine.traces().traces.length === 1);
    const trace = engine.traces().traces[0];
    assert.deepEqual(
      Object.keys(trace).sort(),
      [
        "id",
        "at",
        "stage",
        "status",
        "model",
        "promptVersion",
        "latencyMs",
        "inputTokens",
        "outputTokens",
        "errorCode",
        "httpStatus",
        "wireValid",
      ].sort(),
    );
    assert.match(trace.id, /^[0-9a-f-]{36}$/);
    assert.equal(new Date(trace.at).toISOString(), trace.at);
    assert.equal(trace.stage, "semantic_analysis");
    assert.equal(trace.status, "ok");
    assert.equal(trace.model, "local-model");
    assert.equal(trace.promptVersion, "compact-test");
    assert.ok(trace.latencyMs >= 0 && trace.latencyMs < 999999);
    assert.equal(trace.inputTokens, 12);
    assert.equal(trace.outputTokens, 7);
    assert.equal(trace.errorCode, null);
    assert.equal(trace.httpStatus, 200);
    assert.equal(trace.wireValid, true);
    assert.doesNotMatch(JSON.stringify(engine.traces()), /PRIVATE/);
    trace.model = "mutated";
    assert.equal(engine.traces().traces[0].model, "local-model");
  } finally {
    engine.stop();
  }
});

for (const kind of ["invalid-wire", "provider-error", "thrown", "timeout"]) {
  test(
    "wrapper records " + kind + " without private error details",
    async () => {
      const engine = make(async () => {
        if (kind === "thrown") throw Error("PRIVATE CREDENTIAL");
        if (kind === "timeout") return new Promise(() => {});
        return response(
          kind === "invalid-wire"
            ? { wireValid: false, errorCode: "WIRE_SCHEMA_INVALID" }
            : {
                ok: false,
                httpStatus: 429,
                errorCode: "RESOURCE_EXHAUSTED",
                wireValid: false,
              },
        );
      });
      try {
        turn(engine);
        assert.equal(typeof engine.traces, "function");
        await until(() => engine.traces().traces.length === 1);
        const [trace] = engine.traces().traces;
        assert.equal(trace.status, "error");
        assert.equal(
          trace.errorCode,
          {
            "invalid-wire": "WIRE_SCHEMA_INVALID",
            "provider-error": "RESOURCE_EXHAUSTED",
            thrown: "EXTRACTOR_ERROR",
            timeout: "TIMEOUT",
          }[kind],
        );
        assert.equal(
          trace.inputTokens,
          kind === "thrown" || kind === "timeout" ? null : 12,
        );
        assert.doesNotMatch(JSON.stringify(trace), /PRIVATE/);
      } finally {
        engine.stop();
      }
    },
  );
}

test("stop clears metadata and suppresses providers that ignore abort", async () => {
  let release;
  const engine = make(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  turn(engine);
  await until(() => release);
  assert.equal(typeof engine.traces, "function");
  engine.stop();
  assert.deepEqual(engine.traces(), { traces: [] });
  release(response());
  await delay(30);
  assert.deepEqual(engine.traces(), { traces: [] });
});

test("trace collection is bounded by the 64-turn admission limit", async () => {
  const engine = make(async () => response());
  try {
    assert.equal(typeof engine.traces, "function");
    for (let i = 1; i <= 64; i++) {
      turn(engine);
      await until(() => engine.traces().traces.length === i);
    }
    assert.throws(() => turn(engine));
    assert.equal(engine.traces().traces.length, 64);
  } finally {
    engine.stop();
  }
});

test("an already aborted trace request never invokes its provider", async () => {
  const { LocalExtractionTraces } = await import("../dist/self-test/traces.js");
  const traces = new LocalExtractionTraces();
  let calls = 0;
  const adapter = traces.wrap({
    adapterId: "test",
    promptVersion: "test",
    extract: async () => {
      calls++;
      return response();
    },
  });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(adapter.extract({ signal: controller.signal }));
  assert.equal(calls, 0);
});

for (const kind of [
  "http-error",
  "missing-usage",
  "reported-zero",
  "invalid-wire",
]) {
  test("Gemini trace usage distinguishes " + kind, async (t) => {
    const { GeminiCompactExtractorAdapter } =
      await import("../dist/ai-core/gemini_adapter.js");
    const { LocalExtractionTraces } =
      await import("../dist/self-test/traces.js");
    const saved = globalThis.fetch;
    t.after(() => {
      globalThis.fetch = saved;
    });
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          ...(kind === "http-error"
            ? { error: { status: "RESOURCE_EXHAUSTED" } }
            : {
                candidates: [
                  {
                    content: { parts: [{ text: "INVALID PRIVATE CONTENT" }] },
                    finishReason: "STOP",
                  },
                ],
              }),
          ...(kind === "invalid-wire"
            ? {
                usageMetadata: {
                  promptTokenCount: 25,
                  candidatesTokenCount: 9,
                },
              }
            : kind === "reported-zero"
              ? {
                  usageMetadata: {
                    promptTokenCount: 0,
                    candidatesTokenCount: 0,
                  },
                }
              : {}),
        }),
        { status: kind === "http-error" ? 429 : 200 },
      );
    const traces = new LocalExtractionTraces();
    const adapter = traces.wrap(
      new GeminiCompactExtractorAdapter({ apiKey: "PRIVATE CREDENTIAL" }),
    );
    const result = await adapter.extract({
      callId: randomUUID(),
      consentEpoch: 1,
      recentSpans: [],
      priorActiveFindings: [],
      timeoutMs: 1000,
    });
    const known = kind === "invalid-wire" || kind === "reported-zero";
    assert.equal(result.usageAvailable, known);
    const [trace] = traces.snapshot().traces;
    assert.equal(
      trace.inputTokens,
      kind === "invalid-wire" ? 25 : known ? 0 : null,
    );
    assert.equal(
      trace.outputTokens,
      kind === "invalid-wire" ? 9 : known ? 0 : null,
    );
    assert.doesNotMatch(JSON.stringify(trace), /PRIVATE/);
  });
}

test("continuous explicit diagnostics retain bounded actual wire output, validation and policy by job", async () => {
  const engine = make(async (req) => {
    assert.equal(req.syntheticDiagnostics, true);
    return response({
      diagnostic: {
        payload: '{"input":"PRIVATE TRANSCRIPT"}',
        rawText: '{"wire":"actual"}',
        finishReason: "STOP",
        wireErrors: [],
      },
    });
  });
  engine.startContinuous({ intervalMs: 3000, diagnostics: true });
  turn(engine);
  await engine.stopContinuous();
  const [trace] = engine.traces().traces;
  assert.deepEqual(JSON.parse(trace.diagnostics.rawModelOutput), {
    wire: "actual",
  });
  assert.equal(
    JSON.parse(trace.diagnostics.canonicalOutput).findings.length,
    0,
  );
  assert.equal(JSON.parse(trace.diagnostics.validation).schemaValid, true);
  assert.equal(JSON.parse(trace.diagnostics.policyDecision).riskLevel, "INFO");
  assert.equal(trace.diagnostics.analysisIntervalMs, 3000);
  assert.ok(
    trace.diagnostics.transcriptToDecisionMs >= trace.diagnostics.cadenceWaitMs,
  );
  engine.stop();
});

test("diagnostic private strings are bounded with a visible truncation marker", async () => {
  const engine = make(async () =>
    response({
      diagnostic: {
        payload: "x".repeat(50000),
        rawText: "y".repeat(50000),
        finishReason: "STOP",
        wireErrors: [],
      },
    }),
  );
  engine.startContinuous({ intervalMs: 3000, diagnostics: true });
  turn(engine);
  await engine.stopContinuous();
  const { diagnostics } = engine.traces().traces[0];
  assert.ok(diagnostics.input.length <= 32768);
  assert.match(diagnostics.input, /\[TRUNCATED\]$/);
  assert.match(diagnostics.rawModelOutput, /\[TRUNCATED\]$/);
  engine.stop();
});

test("opted-in diagnostics distinguish rejected canonical evidence from actual raw output", async () => {
  const engine = make(async (req) =>
    response({
      canonicalExtractionJson: JSON.stringify({
        findings: [
          {
            kind: "ACTION",
            taxonomyId: "TRANSFER",
            actor: "PROTECTED_USER",
            assertion: "DIRECT",
            observationSupport: "SUPPORTED",
            evidence: [
              { spanId: req.recentSpans[0].spanId, quote: "absent quote" },
            ],
          },
        ],
        scenarioHypotheses: [],
        uncertainties: [],
        truncated: false,
      }),
      diagnostic: {
        payload: "{}",
        rawText: '{"provider":"actual raw"}',
        finishReason: "STOP",
        wireErrors: [],
      },
    }),
  );
  engine.startContinuous({ intervalMs: 3000, diagnostics: true });
  turn(engine);
  await engine.stopContinuous();
  const { diagnostics } = engine.traces().traces[0];
  assert.equal(JSON.parse(diagnostics.rawModelOutput).provider, "actual raw");
  assert.equal(JSON.parse(diagnostics.canonicalOutput).findings.length, 1);
  const validation = JSON.parse(diagnostics.validation);
  assert.equal(validation.rejectedFindingCount, 1);
  assert.ok(JSON.stringify(validation).includes("quote"));
  assert.equal(engine.snapshot().observations.length, 0);
  engine.stop();
});
