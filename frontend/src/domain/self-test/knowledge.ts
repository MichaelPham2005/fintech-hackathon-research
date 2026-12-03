export interface KnowledgeSource {
  id: string;
  titleVi: string;
  publisher: string;
  url: string;
  scopeVi: string;
  checkedAt: string;
  version: string;
  provenanceGroup?: string;
}
export interface KnowledgeCard {
  id: string;
  kind: 'external_knowledge';
  statementVi: string;
  scopeLimitVi: string;
  version: string;
  lifecycleStatus: 'ACTIVE';
  reviewedAt: string;
  reviewedBy: string;
  sourceIds: string[];
  citations: { sourceId: string; sourceVersion: string; quoteVi: string }[];
}
export interface KnowledgeVerificationRoute {
  organizationVi?: string;
  lookupInstructionsVi?: string;
  freshnessStatus?: 'LINK_VERIFIED' | 'CONTACT_CHECK_REQUIRED';
  checkedAt?: string;
  id: string;
  kind:
    | 'OFFICIAL_PORTAL'
    | 'USER_SELECTED_CONTACT'
    | 'USER_SELECTED_OFFICIAL_CHANNEL';
  labelVi: string;
  url: string | null;
  scopeLimitVi: string;
  version: string;
  lifecycleStatus: 'ACTIVE';
  reviewedAt: string;
  reviewedBy: string;
  sourceIds: string[];
}
export interface KnowledgeGap {
  id: string;
  kind: 'fact' | 'route' | 'source' | 'registry';
  status: 'review_required' | 'missing' | 'stale' | 'withdrawn' | 'unverified' | 'out_of_scope';
}
export interface KnowledgePresentation {
  status: 'available' | 'pending_review' | 'unavailable';
  kbVersion: string | null;
  cards: KnowledgeCard[];
  sources: KnowledgeSource[];
  verificationRoutes: KnowledgeVerificationRoute[];
  gaps: KnowledgeGap[];
}
