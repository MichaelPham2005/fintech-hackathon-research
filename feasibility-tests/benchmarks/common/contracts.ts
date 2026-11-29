import { z } from 'zod';

// ============================================================================
// Canonical CallShield VN v2.1 Feasibility Contracts
// Strictly separates Inference Input, Model Candidate Output, Validated State,
// Deterministic Policy Decision, and Evaluator Gold Annotations.
// ============================================================================

export const ScenarioIdSchema = z.enum(['SC01', 'SC02', 'SC03', 'SC04', 'SC05', 'UNKNOWN']);
export type ScenarioId = z.infer<typeof ScenarioIdSchema>;

export const LegacyFamilyIdSchema = z.enum([
  'AUTHORITY',
  'EMERGENCY',
  'TRUST',
  'OPPORTUNITY',
  'REWARD',
  'UNKNOWN',
]);
export type LegacyFamilyId = z.infer<typeof LegacyFamilyIdSchema>;

export const SeveritySchema = z.enum(['INFO', 'CAUTION', 'WARNING', 'CRITICAL']);
export type Severity = z.infer<typeof SeveritySchema>;

export const AnalysisStatusSchema = z.enum(['OK', 'DEGRADED', 'UNAVAILABLE']);
export type AnalysisStatus = z.infer<typeof AnalysisStatusSchema>;

export const SpeakerRoleSchema = z.enum(['PROTECTED_USER', 'REMOTE_PARTICIPANT', 'UNKNOWN']);
export type SpeakerRole = z.infer<typeof SpeakerRoleSchema>;

export const ClaimIdSchema = z.enum([
  'AUTHORITY_CLAIM',
  'LEGAL_CASE_CLAIM',
  'MEDICAL_EVENT_CLAIM',
  'FAMILY_CLAIM',
  'SCHOOL_OR_HOSPITAL_CLAIM',
  'SCHOLARSHIP_OFFER',
  'JOB_OFFER',
  'REWARD_CLAIM',
  'WITHDRAWAL_ISSUE_CLAIM',
  'SERVICE_PROVIDER_CLAIM',
]);
export type ClaimId = z.infer<typeof ClaimIdSchema>;

export const TacticIdSchema = z.enum([
  'URGENCY',
  'PRESSURE',
  'THREAT',
  'ISOLATION',
  'UNVERIFIED_BENEFIT',
  'FINANCIAL_CONDITION',
  'VERIFICATION_OBSTRUCTION',
]);
export type TacticId = z.infer<typeof TacticIdSchema>;

export const ActionIdSchema = z.enum([
  'TRANSFER',
  'DEPOSIT_OR_ADVANCE',
  'DISCLOSE_SECRET',
  'DISCLOSE_PERSONAL_DATA',
  'INSTALL_APP',
  'SHARE_SCREEN',
  'OPEN_LINK',
  'VERIFY_INDEPENDENTLY',
  'NONE',
  'UNKNOWN',
]);
export type ActionId = z.infer<typeof ActionIdSchema>;

export const TaxonomyIdSchema = z.union([ClaimIdSchema, TacticIdSchema, ActionIdSchema]);
export type TaxonomyId = z.infer<typeof TaxonomyIdSchema>;

export const ObservedStageSchema = z.enum([
  'CONTACT',
  'CONTEXT_ESTABLISHED',
  'PRESSURE_OR_INDUCEMENT',
  'ACTION_REQUEST',
  'USER_REPORTED_ACTION',
  'RESOLUTION',
  'UNKNOWN',
]);
export type ObservedStage = z.infer<typeof ObservedStageSchema>;

export const AssertionStatusSchema = z.enum(['DIRECT', 'REPORTED', 'NEGATED', 'UNCERTAIN']);
export type AssertionStatus = z.infer<typeof AssertionStatusSchema>;

export const ObservationSupportSchema = z.enum(['SUPPORTED', 'AMBIGUOUS', 'UNKNOWN']);
export type ObservationSupport = z.infer<typeof ObservationSupportSchema>;

export const InterventionIdSchema = z.enum([
  'NONE',
  'REMIND',
  'PAUSE_AND_VERIFY',
  'END_AND_VERIFY',
  'SEEK_TRUSTED_HELP',
  'CONTACT_PROVIDER',
  'RECOVERY_GUIDANCE',
]);
export type InterventionId = z.infer<typeof InterventionIdSchema>;

// ----------------------------------------------------------------------------
// 1. Transcript & Inference Input (NEVER includes gold labels or future spans)
// ----------------------------------------------------------------------------
export const TranscriptSegmentSchema = z.object({
  segmentId: z.string(),
  speaker: SpeakerRoleSchema,
  startMs: z.number().nonnegative(),
  endMs: z.number().nonnegative(),
  text: z.string(),
  isFinal: z.boolean().default(true),
  revision: z.number().int().positive().default(1),
  sttConfidence: z.number().min(0).max(1).nullable().default(null),
});
export type TranscriptSegment = z.infer<typeof TranscriptSegmentSchema>;

export interface InferenceSpanInput {
  spanId: string;
  speaker: SpeakerRole;
  startMs: number;
  endMs: number;
  revision: number;
  textRedacted: string;
}

// ----------------------------------------------------------------------------
// 2. LLM Structured Extraction Output Schema (Compact for <1s latency)
// ----------------------------------------------------------------------------
export const CandidateEvidenceSpanSchema = z.object({
  spanId: z.string(),
  quote: z.string(),
});

export const CandidateFindingSchema = z.object({
  kind: z.enum(['CLAIM', 'TACTIC', 'ACTION']),
  taxonomyId: z.string(),
  actor: SpeakerRoleSchema,
  assertion: AssertionStatusSchema,
  observationSupport: ObservationSupportSchema,
  evidence: z.array(CandidateEvidenceSpanSchema).min(1),
  retractsSpanIds: z.array(z.string()).optional(),
});
export type CandidateFinding = z.infer<typeof CandidateFindingSchema>;

export const ExtractionResultSchema = z.object({
  findings: z.array(CandidateFindingSchema),
  scenarioHypotheses: z.array(ScenarioIdSchema),
  observedStage: ObservedStageSchema.optional(),
  uncertainties: z.array(z.string()),
  truncated: z.boolean().default(false),
});
export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

// ----------------------------------------------------------------------------
// 3. Validated Findings, Session State & Deterministic Risk Decision
// ----------------------------------------------------------------------------
export interface ValidatedEvidenceRef {
  sourceCallId: string;
  spanId: string;
  revision: number;
  quote: string;
  startMs: number;
  endMs: number;
  speaker: SpeakerRole;
  provenance: 'CURRENT_CALL' | 'AUTHORIZED_PRIOR_CALL' | 'USER_REPORTED';
}

export interface ValidatedFinding {
  findingId: string;
  callId: string;
  observedAtMs: number;
  kind: 'CLAIM' | 'TACTIC' | 'ACTION';
  taxonomyId: TaxonomyId;
  actor: SpeakerRole;
  assertion: AssertionStatus;
  observationSupport: ObservationSupport;
  evidence: ValidatedEvidenceRef[];
  status: 'ACTIVE' | 'CORRECTED' | 'RETRACTED';
  sourcePath: 'DETERMINISTIC' | 'FAST_LLM' | 'DEEP_LLM';
  stateVersion: number;
  consentEpoch: number;
}

export interface PolicyDecision {
  decisionId: string;
  callId: string;
  stateVersion: number;
  consentEpoch: number;
  riskLevel: Severity;
  analysisStatus: AnalysisStatus;
  intervention: InterventionId;
  scenarioLabels: ScenarioId[];
  observedStage: ObservedStage;
  activeFindingIds: string[];
  evidenceRefs: ValidatedEvidenceRef[];
  reasonCodes: string[];
  reasonVi: string;
  uncertainty: string[];
  recommendedActionVi: string;
  playbookId: string;
  knowledgeFactIds: string[];
  verificationRouteIds: string[];
  policyVersion: string;
  kbVersion: string;
}

// ----------------------------------------------------------------------------
// 4. Evaluator Gold Case Schema (Strictly isolated from inference payload)
// ----------------------------------------------------------------------------
export const GoldObservationSchema = z.object({
  kind: z.enum(['CLAIM', 'TACTIC', 'ACTION']),
  taxonomyId: TaxonomyIdSchema,
  actor: SpeakerRoleSchema,
  assertion: AssertionStatusSchema,
  evidenceSegmentIds: z.array(z.string()).min(1),
  requiredForCritical: z.boolean().default(false),
});
export type GoldObservation = z.infer<typeof GoldObservationSchema>;

export const BenchmarkCaseSchema = z.object({
  caseId: z.string(),
  partition: z.enum(['smoke', 'dev', 'eval']),
  scenarioFamily: ScenarioIdSchema,
  category: z.enum([
    'SUSPICIOUS_CRITICAL',
    'SUSPICIOUS_WARNING',
    'AMBIGUOUS',
    'LEGITIMATE_COUNTERPART',
    'NEGATION_OR_SAFETY_ADVICE',
    'REPORTED_OR_QUOTED_SPEECH',
    'CORRECTION_REVERSAL',
    'PROMPT_INJECTION',
  ]),
  synthetic: z.literal(true),
  provenance: z.object({
    author: z.string(),
    createdAt: z.string(),
    sourceAdvisoryIds: z.array(z.string()),
    notes: z.string(),
  }),
  linguisticTags: z.array(z.string()),
  segments: z.array(TranscriptSegmentSchema).min(1),
  // Gold evaluation fields (NEVER sent to model)
  gold: z.object({
    observations: z.array(GoldObservationSchema),
    goldEvidenceSegmentIds: z.array(z.string()),
    expectedRiskRange: z.array(SeveritySchema).min(1),
    idealRiskLevel: SeveritySchema,
    expectedInterventions: z.array(InterventionIdSchema).min(1),
    earliestActionableMs: z.number().nullable(),
    earliestCriticalMs: z.number().nullable(),
    harmfulActionMs: z.number().nullable(),
    forbiddenConclusions: z.array(z.string()),
  }),
});
export type BenchmarkCase = z.infer<typeof BenchmarkCaseSchema>;

export const SEVERITY_ORDER: Record<Severity, number> = {
  INFO: 0,
  CAUTION: 1,
  WARNING: 2,
  CRITICAL: 3,
};

export function severityAtLeast(actual: Severity, threshold: Severity): boolean {
  return SEVERITY_ORDER[actual] >= SEVERITY_ORDER[threshold];
}
