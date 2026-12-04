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
import { loadAndCompileKnowledgeBase } from "../dist/ai-core/kb_compiler.js";
import { evaluateDeterministicPolicy } from "../dist/ai-core/policy_engine.js";
import { presentKnowledge } from "../dist/self-test/knowledge.js";
import { SelfTestRunEngine } from "../dist/self-test/run.js";
import { validateRunEvent } from "../dist/self-test/output.js";

function approve(record) {
  record.lifecycle_status = "ACTIVE";
  record.review_status = "APPROVED";
  record.review_before_release = false;
  record.publication_review = {
    status: "APPROVED",
    version: record.version,
    reviewed_by: "Fixture reviewer",
    reviewed_on: "2026-12-03",
  };
}
function fixture(t, edit = () => {}, mode = "strict_release") {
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
  const root = mkdtempSync(join(tmpdir(), "knowledge-fixture-"));
  mkdirSync(join(root, "docs"));
  writeFileSync(
    join(root, "docs", "04_vietnam_scam_knowledge_base.json"),
    JSON.stringify(raw),
  );
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return loadAndCompileKnowledgeBase(mode, root);
}
function decision(kb, findings = []) {
  return evaluateDeterministicPolicy({
    callId: "call",
    stateVersion: 1,
    consentEpoch: 0,
    findings,
    analysisStatus: "OK",
    kb,
  });
}
const selected = {
  knowledgeFactIds: ["K01"],
  verificationRouteIds: ["D_POLICE", "D_TRUSTED"],
  scenarioLabels: ["SC01"],
};

test("the registry has complete source, card, route and per-advice references", () => {
  const raw = JSON.parse(
    readFileSync(
      new URL("../assets/04_vietnam_scam_knowledge_base.json", import.meta.url),
      "utf8",
    ),
  );
  const groups = [
    [raw.sources, 15],
    [raw.knowledge_facts, 9],
    [raw.verification_routes, 9],
    [raw.playbooks, 7],
  ];
  for (const [records, count] of groups) {
    assert.equal(records.length, count);
    assert.equal(new Set(records.map((record) => record.id)).size, count);
  }
  const sourceIds = new Set(raw.sources.map((source) => source.id));
  const cardIds = new Set(raw.knowledge_facts.map((card) => card.id));
  const routeIds = new Set(raw.verification_routes.map((route) => route.id));
  for (const source of raw.sources) {
    assert.equal(source.official_source, true);
    assert.ok(source.publisher && source.title && source.scope_vi);
    assert.equal(new URL(source.url).protocol, "https:");
    assert.equal(source.checked_at, source.retrieval_check.checked_on);
    const content = source.supporting_content;
    assert.ok(content.checked_on && source.access_note_vi);
    if (content.kind === "VERBATIM_EXCERPT") {
      assert.ok(content.excerpts_vi.length > 0);
      assert.ok(content.excerpts_vi.every((quote) => quote.trim()));
      assert.equal(content.provenance.http_status, 200);
    } else {
      assert.equal(content.kind, "INDIRECT_SUMMARY");
      assert.ok(content.text_vi && content.note_vi);
      assert.ok(content.source_ids.every((id) => sourceIds.has(id)));
      assert.equal(source.lifecycle_status, "REVIEW_REQUIRED");
    }
  }
  for (const record of [...raw.knowledge_facts, ...raw.verification_routes]) {
    assert.ok(record.source_ids.length > 0);
    assert.ok(record.source_ids.every((id) => sourceIds.has(id)));
    assert.equal(record.lifecycle_status, "ACTIVE");
    assert.equal(record.publication_review.status, "APPROVED");
    assert.equal(record.publication_review.version, record.version);
    assert.equal(
      record.publication_review.approval_basis,
      "EXPLICIT_USER_CHAT",
    );
    assert.equal(record.publication_review.reviewed_on, "2026-12-03");
  }
  for (const route of raw.verification_routes) {
    assert.ok(route.organization_vi && route.lookup_instructions_vi);
    assert.ok(route.freshness_status && route.freshness_note_vi);
    assert.equal(route.review_before_release, false);
    if (route.kind === "OFFICIAL_PORTAL") {
      assert.equal(new URL(route.url).protocol, "https:");
      assert.ok(route.retrieval_check);
    } else {
      assert.equal(route.url, null);
      assert.equal(route.freshness_status, "CONTACT_CHECK_REQUIRED");
    }
  }
  for (const playbook of raw.playbooks) {
    assert.equal(
      playbook.advice_support.map((advice) => advice.advice_vi).join(" "),
      playbook.advice_vi,
    );
    for (const advice of playbook.advice_support) {
      assert.ok(advice.knowledge_fact_ids.length && advice.route_ids.length);
      assert.ok(advice.knowledge_fact_ids.every((id) => cardIds.has(id)));
      assert.ok(advice.route_ids.every((id) => routeIds.has(id)));
      assert.ok(advice.source_ids.every((id) => sourceIds.has(id)));
      assert.ok(advice.support_scope_vi);
      assert.equal(advice.review_status, "REVIEW_BEFORE_PRODUCTION");
    }
  }
  for (const card of raw.knowledge_facts) {
    assert.ok(card.statement_vi && card.scope_limit_vi && card.version);
    assert.ok(card.scenario_ids.length && card.advice_refs.length);
    assert.ok(card.route_ids.every((id) => routeIds.has(id)));
    assert.equal(card.review_status, "APPROVED");
    for (const ref of card.advice_refs) {
      const playbook = raw.playbooks.find(
        (item) => item.id === ref.playbook_id,
      );
      assert.ok(card.playbook_ids.includes(playbook.id));
      const advice = playbook.advice_support.find(
        (item) => item.id === ref.advice_id,
      );
      assert.ok(advice.knowledge_fact_ids.includes(card.id));
    }
  }
});

test("no matching result returns unavailable knowledge without unrelated cards or routes", (t) => {
  const kb = fixture(t);
  const knowledge = presentKnowledge(kb, {
    knowledgeFactIds: [],
    verificationRouteIds: [],
    scenarioLabels: [],
  });
  assert.equal(knowledge.status, "unavailable");
  assert.deepEqual(knowledge.cards, []);
  assert.deepEqual(knowledge.verificationRoutes, []);
  assert.deepEqual(knowledge.sources, []);
  assert.deepEqual(knowledge.gaps, []);
});

test("explicit user approvals remain version-bound and all nine cards and routes have usable evidence", () => {
  const kb = loadAndCompileKnowledgeBase("strict_release");
  assert.equal(
    [...kb.sources.values()].filter((source) => source.version).length,
    14,
  );
  assert.equal(
    [...kb.facts.values()].filter((fact) => fact.presentation.approved).length,
    9,
  );
  assert.equal(
    [...kb.routes.values()].filter((route) => route.presentation.approved)
      .length,
    9,
  );
  for (const fact of kb.facts.values()) {
    const knowledge = presentKnowledge(
      kb,
      {
        knowledgeFactIds: [fact.id],
        verificationRouteIds: [],
        scenarioLabels: fact.scenarioIds,
      },
      { organizationIds: fact.organizationScope ?? [] },
    );
    assert.equal(knowledge.cards.length, 1, fact.id);
  }
  const routes = presentKnowledge(
    kb,
    {
      knowledgeFactIds: [],
      verificationRouteIds: [...kb.routes.keys()],
      scenarioLabels: ["SC01", "SC02", "SC03", "SC04", "SC05", "UNKNOWN"],
    },
    { organizationIds: ["MOMO"] },
  );
  assert.equal(routes.verificationRoutes.length, 9);
  const icd = routes.verificationRoutes.find((route) => route.id === "D_ICD");
  assert.equal(icd.url, null);
  assert.match(icd.lookupInstructionsVi, /403/);
});

test("approved version-bound facts expose external cards, supporting citations and reviewed routes", (t) => {
  const kb = fixture(t, (raw) => {
    approve(raw.knowledge_facts.find((fact) => fact.id === "K01"));
    for (const route of raw.verification_routes.filter((route) =>
      ["D_POLICE", "D_TRUSTED"].includes(route.id),
    ))
      approve(route);
  });
  const knowledge = presentKnowledge(kb, selected);
  assert.equal(knowledge.status, "available");
  assert.equal(knowledge.cards.length, 1);
  const card = knowledge.cards[0];
  assert.equal(card.kind, "external_knowledge");
  assert.equal(card.version, "1.0.0");
  assert.equal(card.reviewedBy, "Fixture reviewer");
  assert.equal(card.scopeLimitVi, kb.facts.get("K01").scopeLimitVi);
  assert.equal(card.citations[0].sourceVersion, kb.sources.get("S01").version);
  assert.equal("utteranceId" in card, false);
  assert.equal(
    knowledge.verificationRoutes.find((route) => route.id === "D_POLICE").url,
    "https://bocongan.gov.vn/",
  );
  assert.equal(
    knowledge.verificationRoutes.find((route) => route.id === "D_TRUSTED").url,
    null,
  );
  assert.ok(
    knowledge.sources.every((source) => source.checkedAt === "2026-12-03"),
  );
});

for (const lifecycle of ["STALE", "WITHDRAWN"]) {
  test(lifecycle + " facts stay outside verified cards", (t) => {
    const kb = fixture(t, (raw) => {
      const fact = raw.knowledge_facts[0];
      approve(fact);
      fact.lifecycle_status = lifecycle;
    });
    const knowledge = presentKnowledge(kb, selected);
    assert.equal(knowledge.cards.length, 0);
    assert.ok(
      knowledge.gaps.some(
        (gap) => gap.id === "K01" && gap.status === lifecycle.toLowerCase(),
      ),
    );
  });
}

test("a changed version invalidates prior publication approval", (t) => {
  const kb = fixture(t, (raw) => {
    const fact = raw.knowledge_facts[0];
    approve(fact);
    fact.version = "1.0.1";
  });
  assert.equal(kb.facts.get("K01").presentation.approved, false);
  assert.equal(presentKnowledge(kb, selected).cards.length, 0);
});

test("source-version mismatches and missing sources prevent publication", (t) => {
  const mismatched = fixture(t, (raw) => {
    const fact = raw.knowledge_facts[0];
    approve(fact);
    fact.documentary_review.supporting_quotes[0].source_version =
      "sha256:" + "0".repeat(64);
  });
  assert.equal(presentKnowledge(mismatched, selected).cards.length, 0);
  const missing = fixture(t, (raw) => {
    approve(raw.knowledge_facts[0]);
    raw.sources = raw.sources.filter((source) => source.id !== "S01");
  });
  const knowledge = presentKnowledge(missing, selected);
  assert.equal(knowledge.cards.length, 0);
  assert.ok(
    knowledge.gaps.some(
      (gap) =>
        gap.kind === "source" && gap.id === "S01" && gap.status === "missing",
    ),
  );
});

test("unreviewed, unavailable and unsafe directory URLs are withheld", (t) => {
  const kb = fixture(t, (raw) => {
    const route = raw.verification_routes.find(
      (route) => route.id === "D_POLICE",
    );
    approve(route);
    route.url = "javascript:alert(1)";
  });
  const knowledge = presentKnowledge(kb, selected);
  assert.equal(knowledge.verificationRoutes.length, 0);
  assert.ok(
    knowledge.gaps.some(
      (gap) => gap.id === "D_POLICE" && gap.status === "unverified",
    ),
  );
  const original = loadAndCompileKnowledgeBase("strict_release");
  assert.equal(original.routes.get("D_ICD").url, null);
  assert.equal(original.routes.get("D_MOET").linkVerified, true);
});

test("knowledge availability cannot establish risk or modify rules and generic advice", (t) => {
  const findings = [
    ["CLAIM", "AUTHORITY_CLAIM"],
    ["TACTIC", "ISOLATION"],
    ["ACTION", "TRANSFER"],
  ].map(([kind, taxonomyId], i) => ({
    findingId: "f" + i,
    callId: "call",
    observedAtMs: 0,
    kind,
    taxonomyId,
    actor: "REMOTE_PARTICIPANT",
    assertion: "DIRECT",
    observationSupport: "SUPPORTED",
    evidence: [
      {
        sourceCallId: "call",
        spanId: "s" + i,
        revision: 1,
        quote: "Lời thoại",
        startMs: 0,
        endMs: 1,
        speaker: "REMOTE_PARTICIPANT",
        provenance: "CURRENT_CALL",
      },
    ],
    status: "ACTIVE",
    sourcePath: "DETERMINISTIC",
    stateVersion: 1,
    consentEpoch: 0,
  }));
  const pending = fixture(t);
  const approved = fixture(t, (raw) => approve(raw.knowledge_facts[0]));
  const missing = fixture(t, (raw) => {
    delete raw.knowledge_facts;
    delete raw.verification_routes;
    delete raw.sources;
  });
  const baseline = decision(pending, findings);
  assert.equal(baseline.riskLevel, "CRITICAL");
  for (const kb of [approved, missing]) {
    const actual = decision(kb, findings);
    for (const key of [
      "riskLevel",
      "reasonCodes",
      "reasonVi",
      "recommendedActionVi",
      "intervention",
      "policyVersion",
      "evidenceRefs",
    ])
      assert.deepEqual(actual[key], baseline[key]);
    assert.equal(decision(kb).riskLevel, "INFO");
  }
  const unavailable = presentKnowledge(missing, {
    ...selected,
    verificationRouteIds: ["missing-route"],
  });
  assert.equal(unavailable.status, "unavailable");
  assert.ok(unavailable.gaps.every((gap) => gap.status === "missing"));
});

test("invalid external knowledge cannot discard a valid risk decision", () => {
  const envelope = {
    type: "policy.issued",
    runId: "run",
    epoch: 0,
    at: "2026-12-03T00:00:00Z",
    decision: {
      id: "decision",
      level: "critical",
      labelVi: "Rủi ro",
      summaryVi: "Yêu cầu cần xác minh.",
      reasonCodes: [],
      observationIds: [],
      policyVersion: "v1",
      issuedAt: "2026-12-03T00:00:00Z",
      knowledge: {
        status: "available",
        kbVersion: "v1",
        cards: [],
        verificationRoutes: [],
        gaps: [],
        sources: [
          {
            id: "s",
            titleVi: "Source",
            publisher: "Publisher",
            url: "not-a-url",
            scopeVi: "Scope",
            checkedAt: "2026-12-03",
            version: "v1",
          },
        ],
      },
    },
  };
  const parsed = validateRunEvent(envelope);
  assert.equal(parsed.decision.level, "critical");
  assert.equal(parsed.decision.knowledge.status, "unavailable");
  assert.deepEqual(parsed.decision.knowledge.sources, []);
});

test("normal engine snapshots and issued policy events carry knowledge separately from call evidence", async (t) => {
  const events = [];
  const engine = new SelfTestRunEngine({
    id: "run",
    scenarioId: "police-impersonation",
    selfTestConsent: true,
    knowledge: loadAndCompileKnowledgeBase("strict_release"),
    emit: (event) => events.push(event),
    extractor: {
      adapterId: "fixture",
      promptVersion: "fixture",
      async extract(request) {
        const span = request.recentSpans.at(-1);
        return {
          ok: true,
          wireValid: true,
          canonicalExtractionJson: JSON.stringify({
            findings: [
              {
                kind: "CLAIM",
                taxonomyId: "AUTHORITY_CLAIM",
                actor: span.speaker,
                assertion: "DIRECT",
                observationSupport: "SUPPORTED",
                evidence: [{ spanId: span.spanId, quote: span.textRedacted }],
              },
            ],
            scenarioHypotheses: [],
            uncertainties: [],
            truncated: false,
          }),
          providerLatencyMs: 1,
          retractedTargets: [],
        };
      },
    },
  });
  t.after(() => engine.stop());
  engine.command({ type: "advance", commandId: "fixture-command" });
  for (
    let i = 0;
    i < 100 && !events.some((event) => event.type === "policy.issued");
    i++
  )
    await new Promise((resolve) => setTimeout(resolve, 10));
  const event = events.find((event) => event.type === "policy.issued");
  assert.ok(event);
  assert.equal(validateRunEvent(event).decision.knowledge.status, "available");
  assert.equal(
    engine.snapshot().policyDecisions.at(-1).knowledge.status,
    "available",
  );
  assert.ok(
    engine
      .snapshot()
      .evidence.every((evidence) => evidence.source === "current_run"),
  );
});

test("legacy release-review flags cannot be bypassed in seed mode by an inconsistent approval stamp", (t) => {
  const kb = fixture(
    t,
    (raw) => {
      const fact = raw.knowledge_facts[0];
      approve(fact);
      fact.review_status = "REVIEW_BEFORE_PRODUCTION";
      const route = raw.verification_routes[0];
      approve(route);
      route.review_before_release = true;
    },
    "feasibility_seed",
  );
  const knowledge = presentKnowledge(kb, selected);
  assert.equal(knowledge.cards.length, 0);
  assert.equal(knowledge.verificationRoutes.length, 0);
});

test("malformed optional source-review data cannot prevent the risk policy from running", (t) => {
  const kb = fixture(t, (raw) => {
    approve(raw.knowledge_facts[0]);
    raw.knowledge_facts[0].documentary_review.supporting_quotes = [null];
    raw.sources.push(null);
  });
  assert.equal(decision(kb).riskLevel, "INFO");
  assert.equal(presentKnowledge(kb, selected).cards.length, 0);
});
