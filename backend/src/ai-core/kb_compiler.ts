import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ActionIdSchema,
  ClaimIdSchema,
  LegacyFamilyId,
  ScenarioId,
  TacticIdSchema,
} from './contracts.js';

// ============================================================================
// Knowledge Base Compiler & Legacy Identifier Migrator
// Reads the knowledge registry from legacy docs/ or the frontend/docs/ layout without mutation,
// migrates legacy UC01-UC05 fraud-family IDs -> SC01-SC05, NONE -> INFO,
// and enforces v2.1 §6 lifecycle status (`ACTIVE` vs `REVIEW_REQUIRED`).
// ============================================================================

export const FAMILY_TO_SCENARIO_MAP: Record<LegacyFamilyId, ScenarioId> = {
  AUTHORITY: 'SC01',
  EMERGENCY: 'SC02',
  TRUST: 'SC03',
  OPPORTUNITY: 'SC04',
  REWARD: 'SC05',
  UNKNOWN: 'UNKNOWN',
};

export const SCENARIO_TO_FAMILY_MAP: Record<ScenarioId, LegacyFamilyId> = {
  SC01: 'AUTHORITY',
  SC02: 'EMERGENCY',
  SC03: 'TRUST',
  SC04: 'OPPORTUNITY',
  SC05: 'REWARD',
  UNKNOWN: 'UNKNOWN',
};

export interface CompiledKnowledgeFact {
  id: string;
  scenarioIds: ScenarioId[];
  statementVi: string;
  scopeLimitVi: string;
  sourceIds: string[];
  routeIds: string[];
  lifecycleStatus: 'ACTIVE' | 'REVIEW_REQUIRED' | 'STALE' | 'WITHDRAWN';
  presentation?: CompiledKnowledgeReview;
  organizationScope?: string[];
}

export interface CompiledKnowledgeReview {
  version: string;
  lifecycleStatus: 'ACTIVE' | 'REVIEW_REQUIRED' | 'STALE' | 'WITHDRAWN';
  approved: boolean;
  reviewedAt: string | null;
  reviewedBy: string | null;
  sourceSupport: 'SUPPORTED' | 'PARTIAL' | 'UNVERIFIED';
  citations: { sourceId: string; sourceVersion: string; quoteVi: string }[];
}

export interface CompiledKnowledgeSource {
  id: string;
  titleVi: string;
  publisher: string;
  url: string;
  scopeVi: string;
  checkedAt: string | null;
  version: string | null;
  provenanceGroup?: string;
  lifecycleStatus: 'ACTIVE' | 'REVIEW_REQUIRED' | 'STALE' | 'WITHDRAWN';
  supportingQuotes?: string[];
  validUntil?: string;
}

function compileKnowledgeReview(raw: any, fallbackVersion: string): CompiledKnowledgeReview {
  const version = raw.version ?? fallbackVersion;
  const review = raw.publication_review;
  const lifecycleStatus = raw.lifecycle_status ?? 'REVIEW_REQUIRED';
  const approved = raw.review_status !== 'REVIEW_BEFORE_PRODUCTION' && !raw.review_before_release &&
    review?.status === 'APPROVED' && review.version === version &&
    typeof review.reviewed_by === 'string' && !!review.reviewed_by.trim() &&
    typeof review.reviewed_on === 'string' && Number.isFinite(Date.parse(review.reviewed_on));
  return {
    version, lifecycleStatus, approved,
    reviewedAt: approved ? review.reviewed_on : null,
    reviewedBy: approved ? review.reviewed_by : null,
    sourceSupport: raw.documentary_review?.status ?? 'UNVERIFIED',
    citations: (Array.isArray(raw.documentary_review?.supporting_quotes) ? raw.documentary_review.supporting_quotes : [])
    .filter((citation: any) => citation && typeof citation.source_id === 'string' && typeof citation.source_version === 'string' && typeof citation.quote_vi === 'string')
    .map((citation: any) => ({
      sourceId: citation.source_id, sourceVersion: citation.source_version, quoteVi: citation.quote_vi,
    })),
  };
}

export interface CompiledVerificationRoute {
  id: string;
  labelVi: string;
  kind: string;
  url: string | null;
  limitVi: string;
  lifecycleStatus: 'ACTIVE' | 'REVIEW_REQUIRED';
  sourceIds?: string[];
  presentation?: CompiledKnowledgeReview;
  linkVerified?: boolean;
  organizationScope?: string[];
  organizationVi?: string;
  lookupInstructionsVi?: string;
  freshnessStatus?: string;
  checkedAt?: string;
  confirmingSourceVersions?: Record<string, string>;
}

export interface CompiledPlaybook {
  id: string;
  scenarioIds: ScenarioId[];
  headlineVi: string;
  adviceVi: string;
  routeIds: string[];
  limitVi: string;
}

export interface CompiledKnowledgeBase {
  kbVersion: string;
  compiledAt: string;
  mode: 'feasibility_seed' | 'strict_release';
  scenarios: {
    scenarioId: ScenarioId;
    legacyFamilyId: LegacyFamilyId;
    legacyUseCaseFieldMigratedFrom: string | null;
    labelVi: string;
    playbookId: string;
    contextClaimIds: string[];
  }[];
  claims: { id: string; labelVi: string; definitionVi: string; excludeVi: string; hintsVi: string[] }[];
  tactics: { id: string; labelVi: string; definitionVi: string; excludeVi: string; hintsVi: string[] }[];
  actions: { id: string; labelVi: string; definitionVi: string; excludeVi: string; hintsVi: string[] }[];
  facts: Map<string, CompiledKnowledgeFact>;
  sources?: Map<string, CompiledKnowledgeSource>;
  routes: Map<string, CompiledVerificationRoute>;
  playbooks: Map<string, CompiledPlaybook>;
  compactTaxonomyPromptBlock: string;
}

export function loadAndCompileKnowledgeBase(
  mode: 'feasibility_seed' | 'strict_release' = 'feasibility_seed',
  repoRoot = process.cwd()
): CompiledKnowledgeBase {
  const candidates = [
    path.join(repoRoot, '..', 'docs', '04_vietnam_scam_knowledge_base.json'),
    path.join(repoRoot, 'docs', '04_vietnam_scam_knowledge_base.json'),
    path.join(repoRoot, 'docs', 'docs', '04_vietnam_scam_knowledge_base.json'),
    path.join(repoRoot, '..', 'frontend', 'docs', '04_vietnam_scam_knowledge_base.json'),
    path.join(repoRoot, 'frontend', 'docs', '04_vietnam_scam_knowledge_base.json'),
    fileURLToPath(new URL('../../assets/04_vietnam_scam_knowledge_base.json', import.meta.url)),
  ];
  const kbPath = candidates.find((p) => fs.existsSync(p));
  if (!kbPath) {
    throw new Error(`Could not locate 04_vietnam_scam_knowledge_base.json in ${candidates.join(', ')}`);
  }
  const raw = JSON.parse(fs.readFileSync(kbPath, 'utf-8'));

  const scenarios = (raw.families as any[]).map((f) => {
    const legacyId = f.id as LegacyFamilyId;
    const scenarioId = FAMILY_TO_SCENARIO_MAP[legacyId];
    if (!scenarioId) {
      throw new Error(`Unmapped legacy family ID in KB: ${f.id}`);
    }
    return {
      scenarioId,
      legacyFamilyId: legacyId,
      legacyUseCaseFieldMigratedFrom: f.use_case ?? null,
      labelVi: f.label_vi,
      playbookId: f.playbook_id,
      contextClaimIds: f.context_claim_ids ?? [],
    };
  });

  const claims = (raw.claims as any[]).map((c) => {
    ClaimIdSchema.parse(c.id);
    return {
      id: c.id,
      labelVi: c.label_vi,
      definitionVi: c.definition_vi,
      excludeVi: c.exclude_vi,
      hintsVi: c.lexical_hints_vi ?? [],
    };
  });

  const tactics = (raw.tactics as any[]).map((t) => {
    TacticIdSchema.parse(t.id);
    return {
      id: t.id,
      labelVi: t.label_vi,
      definitionVi: t.definition_vi,
      excludeVi: t.exclude_vi,
      hintsVi: t.lexical_hints_vi ?? [],
    };
  });

  const actions = (raw.requested_actions as any[]).map((a) => {
    ActionIdSchema.parse(a.id);
    return {
      id: a.id,
      labelVi: a.label_vi,
      definitionVi: a.definition_vi,
      excludeVi: a.exclude_vi,
      hintsVi: a.lexical_hints_vi ?? [],
    };
  });

  const facts = new Map<string, CompiledKnowledgeFact>();
  for (const kf of (raw.knowledge_facts ?? []) as any[]) {
    const scenarioIds = (kf.families as LegacyFamilyId[]).map((fam) => FAMILY_TO_SCENARIO_MAP[fam]);
    const needsReview = kf.review_status === 'REVIEW_BEFORE_PRODUCTION';
    facts.set(kf.id, {
      id: kf.id,
      scenarioIds,
      statementVi: kf.statement_vi,
      scopeLimitVi: kf.scope_limit_vi,
      sourceIds: kf.source_ids ?? [],
      routeIds: kf.route_ids ?? [],
      lifecycleStatus: mode === 'strict_release' && needsReview ? 'REVIEW_REQUIRED' : 'ACTIVE',
      presentation: compileKnowledgeReview(kf, raw.version),
      organizationScope: kf.organization_scope ?? [],
    });
  }

  const routes = new Map<string, CompiledVerificationRoute>();
  for (const r of (raw.verification_routes ?? []) as any[]) {
    const needsReview = Boolean(r.review_before_release);
    routes.set(r.id, {
      id: r.id,
      labelVi: r.label_vi,
      kind: r.kind,
      // In strict_release mode, unreviewed URLs are suppressed in favor of independent channel lookup
      url: mode === 'strict_release' && needsReview ? null : r.url,
      limitVi: r.limit_vi,
      lifecycleStatus: mode === 'strict_release' && needsReview ? 'REVIEW_REQUIRED' : 'ACTIVE',
      sourceIds: r.source_ids ?? [],
      presentation: compileKnowledgeReview(r, raw.version),
      organizationScope: r.organization_scope ?? [],
      organizationVi: r.organization_vi,
      lookupInstructionsVi: r.lookup_instructions_vi,
      freshnessStatus: r.freshness_status,
      checkedAt: r.retrieval_check?.checked_on ?? r.last_checked,
      confirmingSourceVersions: r.documentary_review?.source_versions,
      linkVerified: r.url === null || (r.retrieval_check?.status === 'VERIFIED' &&
        r.retrieval_check.requested_url === r.url && r.retrieval_check.http_status === 200),
    });
  }

  const sources = new Map<string, CompiledKnowledgeSource>();
  for (const source of Array.isArray(raw.sources) ? raw.sources : []) {
    if (!source || typeof source.id !== 'string') continue;
    const check = source.retrieval_check;
    const verified = check?.status === 'VERIFIED' && check.http_status === 200 &&
      check.requested_url === source.url && /^[a-f0-9]{64}$/.test(check.content_sha256 ?? '');
    sources.set(source.id, {
      id: source.id, titleVi: source.title, publisher: source.publisher,
      url: source.url, scopeVi: source.scope_vi ?? source.scope,
      checkedAt: verified ? check.checked_on : null,
      version: verified ? 'sha256:' + check.content_sha256 : null,
      provenanceGroup: source.provenance_group,
      supportingQuotes: source.supporting_content?.kind === 'VERBATIM_EXCERPT' &&
        Array.isArray(source.supporting_content.excerpts_vi) &&
        source.supporting_content.provenance?.content_sha256 === check?.content_sha256
        ? source.supporting_content.excerpts_vi?.filter((quote: unknown) => typeof quote === 'string') ?? []
        : [],
      validUntil: source.valid_until,
      lifecycleStatus: source.lifecycle_status ?? (verified ? 'ACTIVE' : 'REVIEW_REQUIRED'),
    });
  }

  const playbooks = new Map<string, CompiledPlaybook>();
  for (const pb of raw.playbooks as any[]) {
    playbooks.set(pb.id, {
      id: pb.id,
      scenarioIds: (pb.families as LegacyFamilyId[]).map((fam) => FAMILY_TO_SCENARIO_MAP[fam]),
      headlineVi: pb.headline_vi,
      adviceVi: pb.advice_vi,
      routeIds: pb.route_ids ?? [],
      limitVi: pb.limit_vi,
    });
  }

  const compactLines: string[] = [
    'CLAIMS:',
    ...claims.map((c) => `- ${c.id}: ${c.definitionVi} (Loại trừ: ${c.excludeVi})`),
    'TACTICS:',
    ...tactics.map((t) => `- ${t.id}: ${t.definitionVi} (Loại trừ: ${t.excludeVi})`),
    'ACTIONS:',
    ...actions
      .filter((a) => a.id !== 'NONE' && a.id !== 'UNKNOWN')
      .map((a) => `- ${a.id}: ${a.definitionVi} (Loại trừ: ${a.excludeVi})`),
    'SCENARIOS: SC01 (Authority/Police), SC02 (Family Emergency), SC03 (Trusted Relative Impersonation), SC04 (Scholarship/Study Abroad), SC05 (Online Task/Commission), UNKNOWN',
  ];

  return {
    kbVersion: `${raw.version}-compiled-v2.1`,
    compiledAt: new Date().toISOString(),
    mode,
    scenarios,
    claims,
    tactics,
    actions,
    facts,
    sources,
    routes,
    playbooks,
    compactTaxonomyPromptBlock: compactLines.join('\n'),
  };
}

export function selectRelevantKnowledgeFacts(
  kb: CompiledKnowledgeBase,
  scenarios: ScenarioId[]
): CompiledKnowledgeFact[] {
  const targetSet = new Set<ScenarioId>(scenarios.length > 0 ? scenarios : ['UNKNOWN']);
  const selected: CompiledKnowledgeFact[] = [];
  for (const fact of kb.facts.values()) {
    if (fact.lifecycleStatus !== 'ACTIVE') continue;
    if (fact.scenarioIds.some((s) => targetSet.has(s))) {
      selected.push(fact);
    }
  }
  return selected.slice(0, 4);
}
