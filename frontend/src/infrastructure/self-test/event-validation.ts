import { z } from 'zod';
import { pipelineStages } from '@/domain/shared/status';
import type { SelfTestEvent } from '@/domain/self-test/events';

const id = z.string().min(1);
const at = z.iso.datetime();
const assertion = z.enum([
  'direct',
  'negated',
  'reported',
  'quoted',
  'corrected',
  'uncertain',
]);
const confidence = z.number().min(0).max(1);
const utterance = z
  .object({
    id,
    runId: id,
    speakerId: id,
    speakerLabelVi: id,
    startedAtMs: z.number().nonnegative(),
    endedAtMs: z.number().nonnegative().optional(),
    text: id,
    isFinal: z.boolean(),
    revision: z.number().int().positive().optional(),
    turnId: id.optional(),
    audioState: z.literal('observed').optional(),
    confidence: confidence.optional(),
    assertionType: assertion.optional(),
    assertionClauses: z
      .array(
        z.object({
          start: z.number().int().nonnegative(),
          end: z.number().int().positive(),
          assertionType: assertion,
        }),
      )
      .optional(),
    revisionOfId: id.optional(),
    retractedAt: at.optional(),
  })
  .refine(
    (item) =>
      item.endedAtMs === undefined || item.endedAtMs >= item.startedAtMs,
  );
const evidence = z.object({
  id,
  utteranceId: id,
  quote: id,
  assertionType: assertion,
  source: z.enum(['current_run', 'authorized_incident']),
  confidence: confidence.optional(),
  status: z.enum(['candidate', 'validated', 'retracted', 'expired']),
  createdAt: at,
});
const observation = z.object({
  id,
  code: id,
  labelVi: id,
  summaryVi: id,
  evidenceIds: z.array(id),
  status: z.enum(['candidate', 'validated', 'superseded', 'retracted']),
  uncertaintyVi: id.optional(),
  createdAt: at,
  updatedAt: at,
});
const policy = z.object({
  id,
  level: z.enum(['info', 'caution', 'warning', 'critical']),
  labelVi: id,
  summaryVi: id,
  actionVi: id.optional(),
  reasonCodes: z.array(id),
  observationIds: z.array(id),
  policyVersion: id,
  issuedAt: at,
  supersedesDecisionId: id.optional(),
});
const stage = z.object({
  id: z.enum(pipelineStages),
  labelVi: id,
  status: z.enum([
    'waiting',
    'active',
    'complete',
    'degraded',
    'failed',
    'skipped',
  ]),
  startedAt: at.optional(),
  completedAt: at.optional(),
  measuredLatencyMs: z.number().nonnegative().optional(),
  messageVi: id.optional(),
});
const degradation = z.object({
  code: id,
  messageVi: id,
  affectedStages: z.array(z.enum(pipelineStages)).min(1),
  userImpactVi: id,
  canRetry: z.boolean(),
});
const userDecision = z.object({
  id,
  action: z.enum(['continue_protected', 'stop_protection', 'end_and_verify']),
  at,
});
function unique<T extends { id: string }>(items: T[]) {
  return new Set(items.map((item) => item.id)).size === items.length;
}
const run = z.object({
  id,
  scenarioId: id,
  mode: z.enum(['ui_simulation', 'replay_real_pipeline', 'live_pipeline']),
  status: z.enum([
    'idle',
    'preparing',
    'ready',
    'playing',
    'paused',
    'processing',
    'completed',
    'stopped',
    'degraded',
    'failed',
  ]),
  protectionState: z.enum([
    'not_started',
    'awaiting_authorization',
    'active',
    'caution',
    'warning',
    'critical',
    'withdrawing',
    'stopped',
    'degraded',
    'unavailable',
  ]),
  startedAt: at.optional(),
  endedAt: at.optional(),
  fixtureVersion: id.optional(),
  scriptTurnCount: z.number().int().positive().optional(),
  transcriptWatermark: z.number().int().nonnegative().optional(),
  conversationDeadlineAt: z.number().nonnegative().optional(),
  conversationDurationMs: z.number().positive().optional(),
  transcript: z.array(utterance).refine(unique),
  evidence: z.array(evidence).refine(unique),
  observations: z.array(observation).refine(unique),
  policyDecisions: z.array(policy).refine(unique),
  stages: z.array(stage).refine(unique),
  degradation: degradation.optional(),
  degradationHistory: z
    .array(z.object({ at, info: degradation, restoredAt: at.optional() }))
    .optional(),
  protectionStoppedAt: at.optional(),
  userDecisions: z.array(userDecision).refine(unique).optional(),
  technicalProof: z
    .object({
      source: z.literal('backend'),
      speechToTextProviderLabel: id.optional(),
      semanticModelLabel: id.optional(),
      knowledgeVersion: id.optional(),
      measuredEndToEndLatencyMs: z.number().nonnegative().optional(),
      usedPrecomputedVerdict: z.boolean().optional(),
    })
    .optional(),
});
const metadata = {
  runId: id,
  epoch: z.number().int().nonnegative(),
  at,
  eventId: id.optional(),
  stateVersion: z.number().int().nonnegative().optional(),
  transcriptWatermark: z.number().int().nonnegative().optional(),
};
export const selfTestEventSchema: z.ZodType<SelfTestEvent> =
  z.discriminatedUnion('type', [
    z.object({ ...metadata, type: z.literal('run.snapshot'), run }),
    z.object({ ...metadata, type: z.literal('run.reset'), run }),
    z.object({
      ...metadata,
      type: z.literal('run.started'),
      fixtureVersion: id.optional(),
    }),
    z.object({ ...metadata, type: z.literal('run.paused') }),
    z.object({ ...metadata, type: z.literal('run.resumed') }),
    z.object({ ...metadata, type: z.literal('run.completed') }),
    z.object({ ...metadata, type: z.literal('run.stopped') }),
    z.object({
      ...metadata,
      type: z.literal('user.decision'),
      decision: userDecision,
    }),
    z.object({
      ...metadata,
      type: z.literal('run.failed'),
      code: id,
      messageVi: id,
    }),
    z.object({ ...metadata, type: z.literal('stage.updated'), stage }),
    z.object({
      ...metadata,
      type: z.literal('transcript.upserted'),
      utterance,
    }),
    z.object({ ...metadata, type: z.literal('evidence.upserted'), evidence }),
    z.object({
      ...metadata,
      type: z.literal('evidence.retracted'),
      evidenceId: id,
    }),
    z.object({
      ...metadata,
      type: z.literal('observation.upserted'),
      observation,
    }),
    z.object({
      ...metadata,
      type: z.literal('policy.issued'),
      decision: policy,
    }),
    z.object({ ...metadata, type: z.literal('service.degraded'), degradation }),
    z.object({ ...metadata, type: z.literal('service.restored') }),
  ]);
export function parseSelfTestEvent(input: unknown): SelfTestEvent {
  const parsed = selfTestEventSchema.safeParse(input);
  if (!parsed.success) throw new Error('Invalid Self-Test event');
  const event = parsed.data;
  if (
    (event.type === 'run.snapshot' || event.type === 'run.reset') &&
    (event.run.id !== event.runId ||
      event.run.transcript.some((item) => item.runId !== event.runId))
  )
    throw new Error('Invalid Self-Test event');
  if (
    event.type === 'transcript.upserted' &&
    event.utterance.runId !== event.runId
  )
    throw new Error('Invalid Self-Test event');
  return parsed.data;
}
