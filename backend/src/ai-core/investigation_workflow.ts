import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { z } from "zod";
import type { PolicyDecision, ScenarioId } from "./contracts.js";
import type { CompiledKnowledgeBase } from "./kb_compiler.js";
import {
  inOrganizationScope,
  presentKnowledge,
} from "../self-test/knowledge.js";
import {
  investigationSchema,
  knowledgePresentationSchema,
} from "../self-test/output.js";

export type InvestigationRecord = z.infer<typeof investigationSchema>;
export type InvestigationKnowledge = z.infer<
  typeof knowledgePresentationSchema
>;
export type InvestigationToolId =
  InvestigationRecord["toolCalls"][number]["toolId"];
export type InvestigationQuery = {
  scenarioIds: ScenarioId[];
  organizationIds: string[];
};
export interface InvestigationRequest {
  record: InvestigationRecord;
  decision: PolicyDecision;
  usefulContext: boolean;
}
export interface ReadOnlyInvestigationTool {
  id: InvestigationToolId;
  authorization: "CURATED_READ_ONLY";
  execute(
    query: InvestigationQuery,
    signal: AbortSignal,
  ): Promise<InvestigationKnowledge>;
}

export function emptyInvestigationKnowledge(
  kbVersion: string,
): InvestigationKnowledge {
  return {
    status: "unavailable",
    kbVersion,
    cards: [],
    sources: [],
    verificationRoutes: [],
    gaps: [],
  };
}

function candidates(kb: CompiledKnowledgeBase, query: InvestigationQuery) {
  const context = { organizationIds: query.organizationIds };
  const facts = [...kb.facts.values()].filter(
    (fact) =>
      fact.scenarioIds.some((id) => query.scenarioIds.includes(id)) &&
      inOrganizationScope(fact.organizationScope, context),
  );
  const routeIds = new Set([
    ...facts.flatMap((fact) => fact.routeIds),
    ...[...kb.playbooks.values()]
      .filter((playbook) =>
        playbook.scenarioIds.some((id) => query.scenarioIds.includes(id)),
      )
      .flatMap((playbook) => playbook.routeIds),
  ]);
  return {
    facts,
    routeIds: [...routeIds].filter((id) =>
      inOrganizationScope(kb.routes.get(id)?.organizationScope, context),
    ),
  };
}

/** Server-owned allowlist. Queries never contain caller-provided URLs or executable tool instructions. */
export function createCuratedInvestigationTools(
  kb: CompiledKnowledgeBase,
): readonly ReadOnlyInvestigationTool[] {
  return ["curated_knowledge", "curated_routes"].map((id) => ({
    id: id as InvestigationToolId,
    authorization: "CURATED_READ_ONLY",
    async execute(query, signal) {
      signal.throwIfAborted();
      const selected = candidates(kb, query);
      return presentKnowledge(
        kb,
        {
          scenarioLabels: query.scenarioIds,
          knowledgeFactIds:
            id === "curated_knowledge"
              ? selected.facts.map((fact) => fact.id)
              : [],
          verificationRouteIds:
            id === "curated_routes" ? selected.routeIds : [],
        },
        { organizationIds: query.organizationIds },
      );
    },
  }));
}

export function planInvestigation(
  kb: CompiledKnowledgeBase,
  request: InvestigationRequest,
): InvestigationToolId[] {
  const { record, decision } = request;
  if (!request.usefulContext) return [];
  const selected = candidates(kb, record.input as InvestigationQuery);
  const existing = presentKnowledge(kb, decision, {
    organizationIds: record.input.organizationIds,
  });
  const tools: InvestigationToolId[] = [];
  if (
    selected.facts.some(
      (fact) => !existing.cards.some((card) => card.id === fact.id),
    )
  ) {
    record.informationGaps.push("safety_guidance");
    tools.push("curated_knowledge");
  }
  if (
    selected.routeIds.some(
      (id) => !existing.verificationRoutes.some((route) => route.id === id),
    )
  ) {
    record.informationGaps.push("verification_channel");
    tools.push("curated_routes");
  }
  return tools;
}

function mergeKnowledge(
  kbVersion: string,
  results: InvestigationKnowledge[],
): InvestigationKnowledge {
  const cards = new Map(
    results.flatMap((result) => result.cards).map((card) => [card.id, card]),
  );
  const routes = new Map(
    results
      .flatMap((result) => result.verificationRoutes)
      .map((route) => [route.id, route]),
  );
  const sources = new Map(
    results
      .flatMap((result) => result.sources)
      .map((source) => [source.id, source]),
  );
  const gaps = new Map(
    results
      .flatMap((result) => result.gaps)
      .map((gap) => [gap.kind + gap.id, gap]),
  );
  return knowledgePresentationSchema.parse({
    kbVersion,
    status:
      cards.size || routes.size
        ? "available"
        : [...gaps.values()].some(
              (gap) =>
                gap.status === "review_required" || gap.status === "unverified",
            )
          ? "pending_review"
          : "unavailable",
    cards: [...cards.values()].slice(0, 4),
    verificationRoutes: [...routes.values()],
    sources: [...sources.values()],
    gaps: [...gaps.values()],
  });
}

/** Reconstruct eligible records and compare the actual retrieved content before publication. */
export function validateInvestigationKnowledge(
  kb: CompiledKnowledgeBase,
  query: InvestigationQuery,
  knowledge: InvestigationKnowledge,
): boolean {
  const selected = candidates(kb, query);
  if (knowledge.kbVersion !== kb.kbVersion) return false;
  if (
    knowledge.cards.some(
      (card) => !selected.facts.some((fact) => fact.id === card.id),
    ) ||
    knowledge.verificationRoutes.some(
      (route) => !selected.routeIds.includes(route.id),
    )
  )
    return false;
  const current = presentKnowledge(
    kb,
    {
      scenarioLabels: query.scenarioIds,
      knowledgeFactIds: knowledge.cards.map((card) => card.id),
      verificationRouteIds: knowledge.verificationRoutes.map(
        (route) => route.id,
      ),
    },
    { organizationIds: query.organizationIds },
  );
  const content = (value: InvestigationKnowledge) =>
    JSON.stringify([
      value.cards,
      value.verificationRoutes,
      [...value.sources].sort((a, b) => a.id.localeCompare(b.id)),
    ]);
  return content(current) === content(knowledge);
}

const InvestigationState = Annotation.Root({
  request: Annotation<InvestigationRequest>(),
  tools: Annotation<InvestigationToolId[]>(),
  results: Annotation<InvestigationKnowledge[]>(),
  nextTool: Annotation<number>(),
});

export function createInvestigationWorkflow(deps: {
  kb: CompiledKnowledgeBase;
  tools: readonly ReadOnlyInvestigationTool[];
  signal: AbortSignal;
  current: () => boolean;
  publish: (record: InvestigationRecord) => void;
}) {
  const authorized = () => !deps.signal.aborted && deps.current();
  const update = (record: InvestigationRecord) => {
    if (authorized()) deps.publish(investigationSchema.parse(record));
  };
  return new StateGraph(InvestigationState)
    .addNode("identify_gaps", (state) => {
      const record = structuredClone(state.request.record);
      const tools = planInvestigation(deps.kb, { ...state.request, record });
      record.status = tools.length ? "running" : "skipped";
      if (!tools.length) {
        record.errorCode = "NO_USEFUL_GAP";
        record.completedAt = new Date().toISOString();
      }
      update(record);
      return {
        request: { ...state.request, record },
        tools,
        results: [],
        nextTool: 0,
      };
    })
    .addNode("retrieve", async (state) => {
      if (!authorized()) return {};
      const record = structuredClone(state.request.record);
      const toolId = state.tools[state.nextTool]!;
      const query: InvestigationQuery = {
        scenarioIds: record.input.scenarioIds as ScenarioId[],
        organizationIds: record.input.organizationIds,
      };
      const trace: InvestigationRecord["toolCalls"][number] = {
        id: record.id + "-tool-" + (state.nextTool + 1),
        toolId,
        reasonVi:
          toolId === "curated_knowledge"
            ? "Tìm hướng dẫn có nguồn đã duyệt cho yêu cầu đang được kiểm chứng."
            : "Tìm kênh tự xác minh phù hợp với ngữ cảnh và dịch vụ được nhắc đến.",
        query,
        status: "running",
        resultIds: [],
        sourceIds: [],
        sourceRefs: [],
        startedAt: new Date().toISOString(),
      };
      record.toolCalls.push(trace);
      update(record);
      const started = performance.now();
      let result = emptyInvestigationKnowledge(deps.kb.kbVersion);
      try {
        const tool = deps.tools.find((item) => item.id === toolId);
        if (!tool || tool.authorization !== "CURATED_READ_ONLY") {
          trace.status = "failed";
          trace.errorCode = "TOOL_NOT_APPROVED";
        } else {
          const raw = await tool.execute(structuredClone(query), deps.signal);
          if (!authorized()) return {};
          result = knowledgePresentationSchema.parse(raw);
          if (!validateInvestigationKnowledge(deps.kb, query, result)) {
            const allowed = candidates(deps.kb, query);
            const outOfScope =
              result.cards.some(
                (card) => !allowed.facts.some((fact) => fact.id === card.id),
              ) ||
              result.verificationRoutes.some(
                (route) => !allowed.routeIds.includes(route.id),
              );
            record.errorCode = outOfScope
              ? "SCOPE_MISMATCH"
              : "CITATION_INVALID";
            result = emptyInvestigationKnowledge(deps.kb.kbVersion);
            trace.status = "failed";
            trace.errorCode = "TOOL_FAILED";
          } else {
            trace.status =
              result.status === "available" ? "complete" : "unavailable";
            trace.resultIds = [
              ...result.cards.map((card) => card.id),
              ...result.verificationRoutes.map((route) => route.id),
            ];
            trace.sourceIds = result.sources.map((source) => source.id);
            trace.sourceRefs = result.sources.map(
              ({ id, publisher, url, version, checkedAt }) => ({
                id,
                publisher,
                url,
                version,
                checkedAt,
              }),
            );
            if (trace.status === "unavailable")
              trace.errorCode = "NO_APPROVED_RESULT";
          }
        }
      } catch {
        if (!authorized()) return {};
        trace.status = "failed";
        trace.errorCode = "TOOL_FAILED";
      }
      trace.completedAt = new Date().toISOString();
      trace.latencyMs = performance.now() - started;
      update(record);
      return {
        request: { ...state.request, record },
        nextTool: state.nextTool + 1,
        results: [...state.results, result],
      };
    })
    .addNode("grounded_synthesis", (state) => {
      if (!authorized()) return {};
      const synthesisStart = performance.now();
      const record = structuredClone(state.request.record);
      const knowledge = mergeKnowledge(deps.kb.kbVersion, state.results);
      const query = record.input as InvestigationQuery;
      if (
        record.errorCode === "CITATION_INVALID" ||
        record.errorCode === "SCOPE_MISMATCH" ||
        !validateInvestigationKnowledge(deps.kb, query, knowledge)
      ) {
        record.status = "failed";
        record.errorCode ??= "CITATION_INVALID";
      } else if (knowledge.status !== "available") {
        const failure = record.toolCalls.find(
          (call) => call.status === "failed",
        );
        record.status = failure ? "failed" : "unavailable";
        record.errorCode =
          failure?.errorCode === "TOOL_NOT_APPROVED"
            ? "TOOL_NOT_APPROVED"
            : failure
              ? "TOOL_FAILED"
              : "NO_APPROVED_RESULT";
        record.knowledge = knowledge;
      } else {
        record.synthesisCount = 1;
        record.status = "complete";
        record.knowledge = knowledge;
        record.explanation = {
          method: "local_grounded",
          points: knowledge.cards.map((card) => ({
            cardId: card.id,
            cardVersion: card.version,
            textVi: card.statementVi,
            scopeLimitVi: card.scopeLimitVi,
            citations: card.citations,
          })),
          routeIds: knowledge.verificationRoutes.map((route) => route.id),
        };
        if (record.toolCalls.some((call) => call.status === "failed"))
          record.errorCode = "TOOL_FAILED";
      }
      record.completedAt = new Date().toISOString();
      record.timings = { totalMs: Math.max(0, Date.now() - Date.parse(record.startedAt)),
        ...(record.synthesisCount ? { synthesisMs: performance.now() - synthesisStart } : {}) };
      return { request: { ...state.request, record } };
    })
    .addNode("validate_result", (state) => {
      if (!authorized()) return {};
      const record = structuredClone(state.request.record);
      if (
        record.status === "complete" &&
        !validateInvestigationKnowledge(
          deps.kb,
          record.input as InvestigationQuery,
          record.knowledge,
        )
      ) {
        record.status = "failed";
        record.errorCode = "CITATION_INVALID";
        record.explanation = undefined;
        record.knowledge = emptyInvestigationKnowledge(deps.kb.kbVersion);
      }
      record.completedAt = new Date().toISOString();
      record.timings = { ...record.timings, totalMs: Math.max(0, Date.now() - Date.parse(record.startedAt)) };
      update(record);
      return { request: { ...state.request, record } };
    })
    .addEdge(START, "identify_gaps")
    .addConditionalEdges(
      "identify_gaps",
      (state) => (authorized() && state.tools.length ? "retrieve" : END),
      { retrieve: "retrieve", [END]: END },
    )
    .addConditionalEdges(
      "retrieve",
      (state) =>
        !authorized()
          ? END
          : state.nextTool < state.tools.length && state.nextTool < 2
            ? "retrieve"
            : "synthesize",
      { retrieve: "retrieve", synthesize: "grounded_synthesis", [END]: END },
    )
    .addEdge("grounded_synthesis", "validate_result")
    .addEdge("validate_result", END)
    .compile();
}
