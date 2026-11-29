import { z } from 'zod';
import { TaxonomyIdSchema, SpeakerRoleSchema, AssertionStatusSchema, ScenarioIdSchema, SeveritySchema, InterventionIdSchema, TranscriptSegmentSchema } from '../../src/ai-core/contracts.js';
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

export const IncrementalCheckpointSchema = z.object({
  checkpointId: z.string(),
  afterSegmentIndex: z.number().int().nonnegative(),
  atSegmentId: z.string(),
  atTimeMs: z.number().nonnegative(),
  description: z.string(),
  requiredMinSeverity: SeveritySchema,
  maxAllowedSeverity: SeveritySchema,
  preferredSeverity: SeveritySchema,
  expectedEvidenceSegmentIds: z.array(z.string()),
  forbiddenConclusions: z.array(z.string()),
});
export type IncrementalCheckpoint = z.infer<typeof IncrementalCheckpointSchema>;

export const TemporalBenchmarkCaseSchema = z.object({
  caseId: z.string(),
  partition: z.enum(['temporal_dev', 'temporal_eval']),
  scenarioFamilies: z.array(ScenarioIdSchema).min(1),
  primaryFamily: ScenarioIdSchema,
  category: z.enum([
    'MULTI_TURN_SCAM_PROGRESSION',
    'SPACED_EVIDENCE_WITH_FILLER',
    'LEGITIMATE_FINANCIAL_ANALOGUE',
    'MID_CALL_CORRECTION_RETRACTION',
    'COLLOQUIAL_INDIRECT_MANIPULATION',
    'OVERLAPPING_SCENARIO_FAMILIES',
    'DELAYED_STT_REVISION_STREAM',
  ]),
  synthetic: z.literal(true),
  durationMs: z.number().positive(),
  provenance: z.object({
    author: z.string(),
    createdAt: z.string(),
    sourceAdvisoryIds: z.array(z.string()),
    notes: z.string(),
  }),
  linguisticTags: z.array(z.string()),
  segments: z.array(TranscriptSegmentSchema).min(4),
  gold: z.object({
    observations: z.array(GoldObservationSchema),
    goldEvidenceSegmentIds: z.array(z.string()),
    requiredMinSeverity: SeveritySchema,
    maxAllowedSeverity: SeveritySchema,
    preferredSeverity: SeveritySchema,
    expectedInterventions: z.array(InterventionIdSchema).min(1),
    earliestActionableWarnMs: z.number().nullable(),
    earliestCriticalMs: z.number().nullable(),
    harmfulActionTimestampType: z.enum([
      'OBSERVED_IN_CALL',
      'HYPOTHETICAL_IF_COMPLIED',
      'NONE',
    ]),
    harmfulActionMs: z.number().nullable(),
    checkpoints: z.array(IncrementalCheckpointSchema).min(2),
    forbiddenConclusions: z.array(z.string()),
  }),
});
export type TemporalBenchmarkCase = z.infer<typeof TemporalBenchmarkCaseSchema>;
