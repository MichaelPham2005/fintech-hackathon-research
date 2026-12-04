import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import { loadAndCompileKnowledgeBase } from "../dist/ai-core/kb_compiler.js";
import {
  createCuratedInvestigationTools,
  emptyInvestigationKnowledge,
  validateInvestigationKnowledge,
} from "../dist/ai-core/investigation_workflow.js";
import { RunInvestigationCoordinator } from "../dist/self-test/investigation.js";
import { SelfTestRunEngine } from "../dist/self-test/run.js";
import { evaluateDeterministicPolicy } from "../dist/ai-core/policy_engine.js";
import { presentKnowledge } from "../dist/self-test/knowledge.js";
import {
  validateRunEvent,
  investigationSchema,
} from "../dist/self-test/output.js";

function registry(t, edit = () => {}) {
  const raw = JSON.parse(
    readFileSync(
      new URL("../assets/04_vietnam_scam_knowledge_base.json", import.meta.url),
      "utf8",
    ),
  );
  for (const record of [...raw.knowledge_facts, ...raw.verification_routes]) {
    record.lifecycle_status = "REVIEW_REQUIRED";
    record.review_status = "REVIEW_BEFORE_PRODUCTION";
    record.review_before_release = true;
    record.publication_review = {
      status: "PENDING",
      version: record.version,
      reviewed_by: null,
      reviewed_on: null,
    };
  }
  edit(raw);
  const root = mkdtempSync(join(tmpdir(), "investigation-fixture-"));
  mkdirSync(join(root, "docs"));
  writeFileSync(
    join(root, "docs/04_vietnam_scam_knowledge_base.json"),
    JSON.stringify(raw),
  );
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return loadAndCompileKnowledgeBase("strict_release", root);
}
function approve(raw, ids) {
  // Synthetic approvals belong exclusively to this temporary test registry.
  for (const record of [
    ...raw.knowledge_facts,
    ...raw.verification_routes,
  ].filter((item) => ids.includes(item.id))) {
    record.lifecycle_status = "ACTIVE";
    record.review_status = "APPROVED";
    record.review_before_release = false;
    record.publication_review = {
      status: "APPROVED",
      version: record.version,
      reviewed_by: "Synthetic fixture",
      reviewed_on: "2026-12-03",
    };
  }
}
async function until(check) {
  for (let i = 0; i < 300; i++) {
    if (check()) return;
    await delay(10);
  }
  assert.fail("Timed out waiting for local investigation");
}
function request(kb, number = 1) {
  const decision = {
    ...evaluateDeterministicPolicy({
      callId: "call",
      stateVersion: number,
      consentEpoch: 1,
      findings: [],
      analysisStatus: "OK",
      kb,
    }),
    decisionId: "decision-" + number,
    scenarioLabels: ["SC01"],
    knowledgeFactIds: [],
    verificationRouteIds: [],
  };
  return {
    decision,
    usefulContext: true,
    record: {
      id: "job-" + number,
      decisionId: decision.decisionId,
      status: "pending",
      reasonVi: "Đối chiếu dữ liệu kiểm thử.",
      input: {
        consentEpoch: 1,
        stateVersion: number,
        transcriptWatermark: number,
        kbVersion: kb.kbVersion,
        policyVersion: decision.policyVersion,
        scenarioIds: ["SC01"],
        organizationIds: [],
        revisions: [{ spanId: "span", revision: number }],
      },
      informationGaps: [],
      toolCalls: [],
      synthesisCount: 0,
      knowledge: emptyInvestigationKnowledge(kb.kbVersion),
      startedAt: new Date().toISOString(),
    },
  };
}
function coordinator(t, kb, options = {}) {
  const events = [];
  const owner = new RunInvestigationCoordinator({
    kb,
    current: () => true,
    publish: (record) => {
      investigationSchema.parse(record);
      events.push(record);
    },
    ...options,
  });
  t.after(() => owner.close(true));
  return { owner, events };
}

test("approved curated cards and official/self-lookup routes produce one grounded synthesis and actual traces", async (t) => {
  const kb = registry(t, (raw) =>
    approve(raw, ["K01", "D_POLICE", "D_TRUSTED"]),
  );
  const { owner, events } = coordinator(t, kb);
  owner.submit(request(kb));
  await until(() => owner.snapshot()[0]?.status === "complete");
  const result = owner.snapshot()[0];
  assert.equal(result.toolCalls.length, 2);
  assert.equal(result.synthesisCount, 1);
  assert.equal(result.explanation.method, "local_grounded");
  assert.equal(
    result.explanation.points[0].textVi,
    kb.facts.get("K01").statementVi,
  );
  assert.equal(result.knowledge.cards[0].kind, "external_knowledge");
  assert.equal(
    result.knowledge.verificationRoutes.find((route) => route.id === "D_POLICE")
      .url,
    "https://bocongan.gov.vn/",
  );
  const lookup = result.knowledge.verificationRoutes.find(
    (route) => route.id === "D_TRUSTED",
  );
  assert.equal(lookup.url, null);
  assert.ok(lookup.lookupInstructionsVi && lookup.organizationVi);
  assert.equal(lookup.freshnessStatus, "CONTACT_CHECK_REQUIRED");
  assert.ok(
    result.toolCalls.every((call) => call.completedAt && call.latencyMs >= 0),
  );
  assert.ok(
    result.toolCalls[0].sourceRefs.some(
      (source) =>
        source.id === "S01" && source.version === kb.sources.get("S01").version,
    ),
  );
  assert.ok(events.some((event) => event.toolCalls[0]?.status === "running"));
  assert.equal(
    validateInvestigationKnowledge(
      kb,
      { scenarioIds: ["SC01"], organizationIds: [] },
      result.knowledge,
    ),
    true,
  );
});

for (const [label, edit, expectedGap] of [
  ["unreviewed", () => {}, "review_required"],
  [
    "missing source",
    (raw) => {
      approve(raw, ["K01", "D_POLICE"]);
      raw.sources = raw.sources.filter((source) => source.id !== "S01");
    },
    "missing",
  ],
  [
    "stale source",
    (raw) => {
      approve(raw, ["K01", "D_POLICE"]);
      raw.sources[0].lifecycle_status = "STALE";
    },
    "stale",
  ],
  [
    "withdrawn source",
    (raw) => {
      approve(raw, ["K01", "D_POLICE"]);
      raw.sources[0].lifecycle_status = "WITHDRAWN";
    },
    "withdrawn",
  ],
  [
    "expired source",
    (raw) => {
      approve(raw, ["K01", "D_POLICE"]);
      raw.sources[0].valid_until = "2020-01-01";
    },
    "stale",
  ],
]) {
  test(
    label + " remains explicit and cannot produce a grounded claim",
    async (t) => {
      const kb = registry(t, edit);
      const { owner } = coordinator(t, kb);
      owner.submit(request(kb));
      await until(() => owner.snapshot()[0]?.status === "unavailable");
      const result = owner.snapshot()[0];
      assert.equal(result.synthesisCount, 0);
      assert.equal(result.explanation, undefined);
      assert.deepEqual(result.knowledge.cards, []);
      assert.ok(
        result.knowledge.gaps.some((gap) => gap.status === expectedGap),
      );
      assert.equal(result.errorCode, "NO_APPROVED_RESULT");
    },
  );
}

test("a fabricated quote or changed confirming source invalidates approval-bound presentation", (t) => {
  const kb = registry(t, (raw) => approve(raw, ["K01", "D_POLICE"]));
  const selection = {
    knowledgeFactIds: ["K01"],
    verificationRouteIds: ["D_POLICE"],
    scenarioLabels: ["SC01"],
  };
  kb.facts.get("K01").presentation.citations[0].quoteVi =
    "Invented source content";
  kb.sources.get("S01").version = "sha256:" + "0".repeat(64);
  const knowledge = presentKnowledge(kb, selection);
  assert.deepEqual(knowledge.cards, []);
  assert.deepEqual(knowledge.verificationRoutes, []);
  assert.ok(
    knowledge.gaps.some(
      (gap) => gap.id === "D_POLICE" && gap.status === "unverified",
    ),
  );
});

test("organization-specific guidance and routes require observed service context", async (t) => {
  const kb = registry(t, (raw) => approve(raw, ["K08", "D_MOMO"]));
  const tools = createCuratedInvestigationTools(kb);
  const query = { scenarioIds: ["UNKNOWN"], organizationIds: [] };
  const signal = new AbortController().signal;
  const general = await tools[0].execute(query, signal);
  assert.ok(!general.cards.some((card) => card.id === "K08"));
  const scoped = await tools[0].execute(
    { ...query, organizationIds: ["MOMO"] },
    signal,
  );
  assert.ok(scoped.cards.some((card) => card.id === "K08"));
  assert.equal(validateInvestigationKnowledge(kb, query, scoped), false);
  const routes = await tools[1].execute(
    { ...query, organizationIds: ["MOMO"] },
    signal,
  );
  assert.ok(routes.verificationRoutes.some((route) => route.id === "D_MOMO"));
});

test("source withdrawal after retrieval rejects the old result before synthesis", async (t) => {
  const kb = registry(t, (raw) => approve(raw, ["K01", "D_POLICE"]));
  const tools = createCuratedInvestigationTools(kb);
  const injected = tools.map((tool) => ({
    ...tool,
    async execute(query, signal) {
      const result = await tool.execute(query, signal);
      if (tool.id === "curated_knowledge")
        kb.sources.get("S01").lifecycleStatus = "WITHDRAWN";
      return result;
    },
  }));
  const { owner } = coordinator(t, kb, { tools: injected });
  owner.submit(request(kb));
  await until(() => owner.snapshot()[0]?.status === "failed");
  assert.equal(owner.snapshot()[0].errorCode, "CITATION_INVALID");
  assert.equal(owner.snapshot()[0].explanation, undefined);
});

test("only allowlisted read-only tools run and failures never change the risk decision", async (t) => {
  const kb = registry(t);
  let calls = 0;
  const { owner } = coordinator(t, kb, {
    tools: [
      {
        id: "curated_knowledge",
        authorization: "NOT_APPROVED",
        async execute() {
          calls++;
          throw Error("secret error");
        },
      },
      {
        id: "curated_routes",
        authorization: "CURATED_READ_ONLY",
        async execute() {
          calls++;
          throw Error("secret error");
        },
      },
    ],
  });
  const input = request(kb);
  const before = structuredClone(input.decision);
  owner.submit(input);
  await until(() => owner.snapshot()[0]?.status === "failed");
  assert.equal(calls, 1);
  assert.equal(owner.snapshot()[0].toolCalls.length, 2);
  assert.equal(owner.snapshot()[0].toolCalls[0].errorCode, "TOOL_NOT_APPROVED");
  assert.doesNotMatch(JSON.stringify(owner.snapshot()), /secret error/);
  assert.deepEqual(input.decision, before);
});

test("duplicates are suppressed and the latest pending job waits for an aborted physical tool", async (t) => {
  const kb = registry(t, (raw) => approve(raw, ["K01", "D_POLICE"]));
  const base = createCuratedInvestigationTools(kb);
  const held = Promise.withResolvers();
  let calls = 0,
    active = 0,
    peak = 0,
    current = "decision-1";
  const tools = base.map((tool) => ({
    ...tool,
    async execute(query, signal) {
      calls++;
      active++;
      peak = Math.max(peak, active);
      try {
        if (calls === 1) await held.promise;
        return await tool.execute(query, signal);
      } finally {
        active--;
      }
    },
  }));
  const { owner } = coordinator(t, kb, {
    tools,
    current: (input) => input.decision.decisionId === current,
  });
  const first = request(kb);
  owner.submit(first);
  owner.submit(first);
  await until(() => calls === 1);
  current = "decision-2";
  owner.submit(request(kb, 2));
  current = "decision-3";
  owner.submit(request(kb, 3));
  await delay(30);
  assert.equal(calls, 1);
  assert.equal(
    owner.snapshot().find((record) => record.id === "job-1").status,
    "obsolete",
  );
  assert.equal(
    owner.snapshot().find((record) => record.id === "job-2").status,
    "obsolete",
  );
  held.resolve();
  await until(
    () =>
      owner.snapshot().find((record) => record.id === "job-3")?.status ===
      "complete",
  );
  assert.equal(calls, 3);
  assert.equal(peak, 1);
  assert.equal(
    owner.snapshot().find((record) => record.id === "job-3").synthesisCount,
    1,
  );
});

test("investigation timeout stays explicit and holds capacity until its ignoring tool settles", async (t) => {
  const kb = registry(t);
  const held = Promise.withResolvers();
  let calls = 0;
  const base = createCuratedInvestigationTools(kb);
  const tools = base.map((tool) => ({
    ...tool,
    async execute(query, signal) {
      calls++;
      if (calls === 1) await held.promise;
      return tool.execute(query, signal);
    },
  }));
  const { owner } = coordinator(t, kb, { tools, budgetMs: 100 });
  owner.submit(request(kb));
  await until(() => owner.snapshot()[0]?.status === "failed");
  assert.equal(owner.snapshot()[0].errorCode, "INVESTIGATION_TIMEOUT");
  owner.submit(request(kb, 2));
  await delay(30);
  assert.equal(calls, 1);
  held.resolve();
  await until(() => calls === 3);
  owner.close(true);
  assert.deepEqual(owner.snapshot(), []);
});

test("the normal engine emits fast alerts before investigation and excludes simulator metadata", async (t) => {
  const kb = registry(t, (raw) => approve(raw, ["K08", "D_MOMO"]));
  const events = [],
    queries = [],
    requests = [];
  const base = createCuratedInvestigationTools(kb);
  const engine = new SelfTestRunEngine({
    id: randomUUID(),
    scenarioId: "police-impersonation",
    selfTestConsent: true,
    knowledge: kb,
    emit(event) {
      validateRunEvent(event);
      events.push(event);
    },
    investigationTools: base.map((tool) => ({
      ...tool,
      async execute(query, signal) {
        queries.push(query);
        return tool.execute(query, signal);
      },
    })),
    extractor: {
      adapterId: "offline",
      promptVersion: "offline",
      async extract(request) {
        requests.push(request);
        const span = request.recentSpans.at(-1);
        return {
          ok: true,
          wireValid: true,
          providerLatencyMs: 1,
          retractedTargets: [],
          canonicalExtractionJson: JSON.stringify({
            findings: [
              {
                kind: "CLAIM",
                taxonomyId: "SERVICE_PROVIDER_CLAIM",
                actor: "REMOTE_PARTICIPANT",
                assertion: "DIRECT",
                observationSupport: "SUPPORTED",
                evidence: [
                  { spanId: span.spanId, quote: "Tôi là nhân viên MoMo." },
                ],
              },
              {
                kind: "ACTION",
                taxonomyId: "DISCLOSE_SECRET",
                actor: "REMOTE_PARTICIPANT",
                assertion: "DIRECT",
                observationSupport: "SUPPORTED",
                evidence: [
                  { spanId: span.spanId, quote: "Đọc mã OTP cho tôi." },
                ],
              },
            ],
            scenarioHypotheses: [],
            uncertainties: [],
            truncated: false,
          }),
        };
      },
    },
  });
  t.after(() => engine.stop());
  engine.recordAgentCallerTurn(
    "Tôi là nhân viên MoMo. Đọc mã OTP cho tôi.",
    "audible-turn",
  );
  await until(() =>
    engine
      .snapshot()
      .investigations.some((record) => record.status === "complete"),
  );
  assert.equal(requests.length, 1);
  assert.ok(queries.length > 0 && queries.length <= 2);
  assert.ok(
    queries.every(
      (query) =>
        query.scenarioIds.includes("UNKNOWN") &&
        query.organizationIds.includes("MOMO"),
    ),
  );
  assert.doesNotMatch(
    JSON.stringify(queries),
    /police-impersonation|persona|expectedSeverity|caller-prompts/,
  );
  assert.ok(
    events.findIndex((event) => event.type === "policy.issued") <
      events.findIndex((event) => event.type === "investigation.updated"),
  );
  const snapshot = engine.snapshot();
  assert.equal(snapshot.policyDecisions.at(-1).level, "critical");
  assert.ok(
    snapshot.evidence.every((evidence) => evidence.source === "current_run"),
  );
  const before = structuredClone(snapshot.policyDecisions);
  engine.command({ type: "finish", commandId: randomUUID() });
  assert.deepEqual(engine.snapshot().policyDecisions, before);
  assert.equal(engine.snapshot().investigations.at(-1).status, "complete");
  engine.stop();
  assert.deepEqual(engine.snapshot().investigations, []);
});

test("no useful gap skips tools and completed source withdrawal is rejected on snapshot reads", async (t) => {
  const kb = registry(t, (raw) => approve(raw, ["K01", "D_POLICE"]));
  const { owner } = coordinator(t, kb);
  const skipped = request(kb);
  skipped.usefulContext = false;
  owner.submit(skipped);
  await until(() => owner.snapshot()[0]?.status === "skipped");
  assert.equal(owner.snapshot()[0].toolCalls.length, 0);
  owner.submit(request(kb, 2));
  await until(() => owner.snapshot().at(-1)?.status === "complete");
  kb.sources.get("S01").lifecycleStatus = "WITHDRAWN";
  const invalid = owner.snapshot().at(-1);
  assert.equal(invalid.status, "obsolete");
  assert.equal(invalid.errorCode, "CITATION_INVALID");
  assert.equal(invalid.explanation, undefined);
});

test("private investigation history is bounded and late tools cannot repopulate a purged run", async (t) => {
  const kb = registry(t);
  const { owner } = coordinator(t, kb);
  for (let number = 1; number <= 16; number++) {
    owner.submit(request(kb, number));
    await until(() => owner.snapshot().at(-1)?.status === "unavailable");
  }
  assert.equal(owner.snapshot().length, 12);
  const held = Promise.withResolvers();
  const base = createCuratedInvestigationTools(kb);
  let started = false;
  const { owner: pending, events } = coordinator(t, kb, {
    tools: base.map((tool) => ({
      ...tool,
      async execute(query, signal) {
        started = true;
        await held.promise;
        return tool.execute(query, signal);
      },
    })),
  });
  pending.submit(request(kb));
  await until(() => started);
  pending.close(true);
  const eventCount = events.length;
  held.resolve();
  await delay(30);
  assert.equal(events.length, eventCount);
  assert.deepEqual(pending.snapshot(), []);
});

test("obsolete inputs before dispatch and stale pending requests finish without tool execution", async (t) => {
  const kb = registry(t);
  let current = true;
  let calls = 0;
  const base = createCuratedInvestigationTools(kb);
  const { owner } = coordinator(t, kb, {
    current: () => current,
    tools: base.map((tool) => ({
      ...tool,
      async execute(query, signal) {
        calls++;
        return tool.execute(query, signal);
      },
    })),
  });
  owner.submit(request(kb));
  current = false;
  await until(() => owner.snapshot()[0]?.status === "obsolete");
  assert.equal(calls, 0);
  assert.equal(owner.snapshot()[0].errorCode, "OBSOLETE_INPUT");

  const held = Promise.withResolvers();
  let selected = "decision-1";
  const { owner: queued } = coordinator(t, kb, {
    current: (input) => input.decision.decisionId === selected,
    tools: base.map((tool) => ({
      ...tool,
      async execute(query, signal) {
        calls++;
        await held.promise;
        return tool.execute(query, signal);
      },
    })),
  });
  queued.submit(request(kb));
  await until(() => calls === 1);
  selected = "decision-2";
  queued.submit(request(kb, 2));
  selected = "obsolete";
  held.resolve();
  await until(
    () =>
      queued.snapshot().find((record) => record.id === "job-2")?.status ===
      "obsolete",
  );
  assert.equal(calls, 1);
});
