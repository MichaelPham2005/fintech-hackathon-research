import type { z } from "zod";
import type { PolicyDecision } from "../ai-core/contracts.js";
import type {
  CompiledKnowledgeBase,
  CompiledKnowledgeReview,
} from "../ai-core/kb_compiler.js";
import { knowledgePresentationSchema } from "./output.js";

type Presentation = z.infer<typeof knowledgePresentationSchema>;
type GapStatus = Presentation["gaps"][number]["status"];
export interface KnowledgeContext { organizationIds: string[] }
export function organizationContext(texts: string[]): KnowledgeContext {
  return { organizationIds: texts.some((text) => /\bmomo\b/iu.test(text)) ? ["MOMO"] : [] };
}
export function inOrganizationScope(scope: string[] = [], context: KnowledgeContext): boolean {
  if (!Array.isArray(scope)) return false;
  return !scope.length || scope.some((id) => context.organizationIds.includes(id));
}

function eligibleReview(
  review?: CompiledKnowledgeReview,
): review is CompiledKnowledgeReview & {
  reviewedAt: string;
  reviewedBy: string;
} {
  return (
    !!review?.approved &&
    review.lifecycleStatus === "ACTIVE" &&
    review.sourceSupport === "SUPPORTED" &&
    !!review.reviewedAt &&
    !!review.reviewedBy
  );
}
function lifecycleGap(status?: string): GapStatus {
  if (status === "STALE") return "stale";
  if (status === "WITHDRAWN") return "withdrawn";
  return "review_required";
}
function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function presentKnowledge(
  kb: CompiledKnowledgeBase,
  decision: Pick<PolicyDecision, "knowledgeFactIds" | "verificationRouteIds" | "scenarioLabels">,
  context: KnowledgeContext = { organizationIds: [] },
): Presentation {
  const cards: Presentation["cards"] = [];
  const verificationRoutes: Presentation["verificationRoutes"] = [];
  const sources = new Map<string, Presentation["sources"][number]>();
  const gaps = new Map<string, Presentation["gaps"][number]>();
  function gap(
    kind: Presentation["gaps"][number]["kind"],
    id: string,
    status: GapStatus,
  ) {
    gaps.set(kind + ":" + id, { kind, id, status });
  }
  function readSources(ids: string[]) {
    if (!ids.length) {
      gap("registry", "source_references", "missing");
      return undefined;
    }
    const resolved: Presentation["sources"] = [];
    for (const id of ids) {
      const source = kb.sources?.get(id);
      if (!source) {
        gap("source", id, "missing");
        return undefined;
      }
      if (source.lifecycleStatus !== "ACTIVE") {
        gap("source", id, lifecycleGap(source.lifecycleStatus));
        return undefined;
      }
      if (source.validUntil && (!Number.isFinite(Date.parse(source.validUntil)) || Date.parse(source.validUntil) < Date.now())) {
        gap("source", id, Number.isFinite(Date.parse(source.validUntil)) ? "stale" : "unverified");
        return undefined;
      }
      if (!source.version || !source.checkedAt || !safeUrl(source.url)) {
        gap("source", id, "unverified");
        return undefined;
      }
      resolved.push({
        id,
        titleVi: source.titleVi,
        publisher: source.publisher,
        url: source.url,
        scopeVi: source.scopeVi,
        checkedAt: source.checkedAt,
        version: source.version,
        ...(source.provenanceGroup
          ? { provenanceGroup: source.provenanceGroup }
          : {}),
      });
    }
    return resolved;
  }

  // Policy-selected IDs determine published cards. Context-matching pending seeds
  // explain their absence without supplying extra facts to the risk policy.
  const candidates = new Set(decision.knowledgeFactIds);
  for (const fact of kb.facts.values()) {
    if (
      !eligibleReview(fact.presentation) &&
      fact.scenarioIds.some((scenario) =>
        decision.scenarioLabels.includes(scenario),
      )
    )
      candidates.add(fact.id);
  }
  for (const id of candidates) {
    const fact = kb.facts.get(id);
    if (!fact) {
      gap("fact", id, "missing");
      continue;
    }
    const review = fact.presentation;
    if (!eligibleReview(review) || fact.lifecycleStatus !== "ACTIVE") {
      gap(
        "fact",
        id,
        lifecycleGap(review?.lifecycleStatus ?? fact.lifecycleStatus),
      );
      continue;
    }
    const supporting = readSources(fact.sourceIds);
    if (!supporting) continue;
    if (!fact.scenarioIds.some((id) => decision.scenarioLabels.includes(id)) ||
        !inOrganizationScope(fact.organizationScope, context)) {
      gap("fact", id, "out_of_scope");
      continue;
    }
    if (
      !review.citations.length ||
      review.citations.some(
        (citation) =>
          !citation.quoteVi ||
          supporting.find((source) => source.id === citation.sourceId)
            ?.version !== citation.sourceVersion ||
          !kb.sources?.get(citation.sourceId)?.supportingQuotes?.some((quote) =>
            quote.normalize("NFC").replace(/\s+/gu, " ").trim() ===
            citation.quoteVi.normalize("NFC").replace(/\s+/gu, " ").trim()),
      )
    ) {
      gap("fact", id, "unverified");
      continue;
    }
    if (!decision.knowledgeFactIds.includes(id) || cards.length >= 4) continue;
    cards.push({
      id,
      kind: "external_knowledge",
      statementVi: fact.statementVi,
      scopeLimitVi: fact.scopeLimitVi,
      lifecycleStatus: "ACTIVE",
      version: review.version,
      reviewedAt: review.reviewedAt,
      reviewedBy: review.reviewedBy,
      sourceIds: fact.sourceIds,
      citations: review.citations,
    });
    for (const source of supporting) sources.set(source.id, source);
  }
  for (const id of new Set(decision.verificationRouteIds)) {
    const route = kb.routes.get(id);
    if (!route) {
      gap("route", id, "missing");
      continue;
    }
    const review = route.presentation;
    if (!eligibleReview(review) || route.lifecycleStatus !== "ACTIVE") {
      gap(
        "route",
        id,
        lifecycleGap(review?.lifecycleStatus ?? route.lifecycleStatus),
      );
      continue;
    }
    if (!inOrganizationScope(route.organizationScope, context)) {
      gap("route", id, "out_of_scope");
      continue;
    }
    if (
      ![
        "OFFICIAL_PORTAL",
        "USER_SELECTED_CONTACT",
        "USER_SELECTED_OFFICIAL_CHANNEL",
      ].includes(route.kind) ||
      (route.kind === "OFFICIAL_PORTAL"
        ? !route.url || !safeUrl(route.url) || !route.linkVerified
        : route.url !== null)
    ) {
      gap("route", id, "unverified");
      continue;
    }
    const supporting = readSources(route.sourceIds ?? []);
    if (!supporting) continue;
    if (supporting.some((source) => route.confirmingSourceVersions?.[source.id] !== source.version)) {
      gap("route", id, "unverified");
      continue;
    }
    verificationRoutes.push({
      id,
      kind: route.kind as Presentation["verificationRoutes"][number]["kind"],
      labelVi: route.labelVi,
      url: route.url,
      scopeLimitVi: route.limitVi,
      lifecycleStatus: "ACTIVE",
      version: review.version,
      reviewedAt: review.reviewedAt,
      reviewedBy: review.reviewedBy,
      sourceIds: route.sourceIds!,
      ...(route.organizationVi ? { organizationVi: route.organizationVi } : {}),
      ...(route.lookupInstructionsVi ? { lookupInstructionsVi: route.lookupInstructionsVi } : {}),
      ...(route.checkedAt ? { checkedAt: route.checkedAt } : {}),
      ...(route.freshnessStatus === "LINK_VERIFIED" || route.freshnessStatus === "CONTACT_CHECK_REQUIRED"
        ? { freshnessStatus: route.freshnessStatus } : {}),
    });
    for (const source of supporting) sources.set(source.id, source);
  }
  const pending = [...gaps.values()].some((gap) =>
    ["review_required", "unverified"].includes(gap.status),
  );
  return knowledgePresentationSchema.parse({
    kbVersion: kb.kbVersion,
    status:
      cards.length || verificationRoutes.length
        ? "available"
        : pending
          ? "pending_review"
          : "unavailable",
    cards,
    sources: [...sources.values()],
    verificationRoutes,
    gaps: [...gaps.values()],
  });
}
