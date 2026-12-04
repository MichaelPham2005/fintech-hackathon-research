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
const reviewDate = z.union([z.iso.date(), at]);
const knowledgeUrl = z.url().refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
});
export const knowledgePresentationSchema = z
  .object({
    status: z.enum(['available', 'pending_review', 'unavailable']),
    kbVersion: id.nullable(),
    cards: z
      .array(
        z
          .object({
            id,
            kind: z.literal('external_knowledge'),
            statementVi: id,
            scopeLimitVi: id,
            version: id,
            lifecycleStatus: z.literal('ACTIVE'),
            reviewedAt: reviewDate,
            reviewedBy: id,
            sourceIds: z.array(id).min(1),
            citations: z
              .array(
                z
                  .object({ sourceId: id, sourceVersion: id, quoteVi: id })
                  .strict(),
              )
              .min(1),
          })
          .strict(),
      )
      .max(4),
    sources: z.array(
      z
        .object({
          id,
          titleVi: id,
          publisher: id,
          url: knowledgeUrl,
          scopeVi: id,
          checkedAt: reviewDate,
          version: id,
          provenanceGroup: id.optional(),
        })
        .strict(),
    ),
    verificationRoutes: z.array(
      z
        .object({
          id,
          kind: z.enum([
            'OFFICIAL_PORTAL',
            'USER_SELECTED_CONTACT',
            'USER_SELECTED_OFFICIAL_CHANNEL',
          ]),
          labelVi: id,
          url: knowledgeUrl.nullable(),
          scopeLimitVi: id,
          version: id,
          lifecycleStatus: z.literal('ACTIVE'),
          reviewedAt: reviewDate,
          reviewedBy: id,
          sourceIds: z.array(id).min(1),
          organizationVi: id.optional(),
          lookupInstructionsVi: id.optional(),
          freshnessStatus: z.enum(['LINK_VERIFIED', 'CONTACT_CHECK_REQUIRED']).optional(),
          checkedAt: reviewDate.optional(),
        })
        .strict(),
    ),
    gaps: z.array(
      z
        .object({
          id,
          kind: z.enum(['fact', 'route', 'source', 'registry']),
          status: z.enum([
            'review_required',
            'missing',
            'stale',
            'withdrawn',
            'unverified',
            'out_of_scope',
          ]),
        })
        .strict(),
    ),
  })
  .strict()
  .refine((knowledge) => {
    const sources = new Map(
      knowledge.sources.map((source) => [source.id, source]),
    );
    return (
      (knowledge.status === 'available'
        ? knowledge.cards.length + knowledge.verificationRoutes.length > 0
        : !knowledge.cards.length && !knowledge.verificationRoutes.length) &&
      unique(knowledge.cards) &&
      unique(knowledge.sources) &&
      unique(knowledge.verificationRoutes) &&
      knowledge.cards.every(
        (card) =>
          card.sourceIds.every((id) => sources.has(id)) &&
          card.citations.every(
            (citation) =>
              card.sourceIds.includes(citation.sourceId) &&
              sources.get(citation.sourceId)?.version ===
                citation.sourceVersion,
          ),
      ) &&
      knowledge.verificationRoutes.every(
        (route) =>
          route.sourceIds.every((id) => sources.has(id)) &&
          (route.kind === 'OFFICIAL_PORTAL'
            ? route.url !== null
            : route.url === null),
      )
    );
  })
  .catch(() => ({
    status: 'unavailable' as const,
    kbVersion: null,
    cards: [],
    sources: [],
    verificationRoutes: [],
    gaps: [
      {
        id: 'knowledge',
        kind: 'registry' as const,
        status: 'unverified' as const,
      },
    ],
  }));
const timelineRef = z.object({
  findingId: id, spanId: id, revision: z.number().int().positive(), quoteVi: id,
  actor: z.enum(['PROTECTED_USER', 'REMOTE_PARTICIPANT', 'UNKNOWN']),
  speaker: z.enum(['PROTECTED_USER', 'REMOTE_PARTICIPANT', 'UNKNOWN']),
  assertion: z.enum(['DIRECT', 'NEGATED', 'REPORTED', 'UNCERTAIN']),
  status: z.enum(['ACTIVE', 'CORRECTED', 'RETRACTED']),
  validity: z.enum(['current', 'superseded', 'missing']),
}).strict();
export const investigationContextSchema = z.object({
  hypotheses: z.array(id), supportingRefs: z.array(timelineRef).max(64),
  opposingRefs: z.array(timelineRef).max(64), unknowns: z.array(id),
  identityVerificationStatus: z.literal('UNVERIFIED'),
}).strict();

export const investigationSchema = z
  .object({
    id,
    decisionId: id,
    status: z.enum([
      'pending',
      'running',
      'complete',
      'unavailable',
      'failed',
      'obsolete',
      'cancelled',
      'skipped',
    ]),
    reasonVi: id,
    context: investigationContextSchema.optional(),
    input: z
      .object({
        consentEpoch: z.number().int().nonnegative(),
        stateVersion: z.number().int().nonnegative(),
        transcriptWatermark: z.number().int().nonnegative(),
        kbVersion: id,
        policyVersion: id,
        scenarioIds: z.array(id),
        organizationIds: z.array(id),
        revisions: z.array(
          z
            .object({ spanId: id, revision: z.number().int().positive() })
            .strict(),
        ),
      })
      .strict(),
    informationGaps: z
      .array(z.enum(['safety_guidance', 'verification_channel']))
      .max(2),
    toolCalls: z
      .array(
        z
          .object({
            id,
            toolId: z.enum(['curated_knowledge', 'curated_routes']),
            reasonVi: id,
            query: z
              .object({
                scenarioIds: z.array(id),
                organizationIds: z.array(id),
              })
              .strict(),
            status: z.enum([
              'running',
              'complete',
              'unavailable',
              'failed',
              'cancelled',
            ]),
            resultIds: z.array(id),
            sourceIds: z.array(id),
            sourceRefs: z.array(
              z
                .object({
                  id,
                  publisher: id,
                  url: knowledgeUrl,
                  version: id,
                  checkedAt: reviewDate,
                })
                .strict(),
            ),
            startedAt: at,
            completedAt: at.optional(),
            latencyMs: z.number().finite().nonnegative().optional(),
            errorCode: z
              .enum([
                'TOOL_FAILED',
                'TOOL_NOT_APPROVED',
                'NO_APPROVED_RESULT',
                'INVESTIGATION_TIMEOUT',
                'OBSOLETE_INPUT',
                'CANCELLED',
              ])
              .optional(),
          })
          .strict(),
      )
      .max(2),
    synthesisCount: z.number().int().min(0).max(1),
    timings: z.object({ totalMs: z.number().finite().nonnegative(), synthesisMs: z.number().finite().nonnegative().optional() }).strict().optional(),
    explanation: z
      .object({
        method: z.literal('local_grounded'),
        points: z
          .array(
            z
              .object({
                cardId: id,
                cardVersion: id,
                textVi: id,
                scopeLimitVi: id,
                citations: z
                  .array(
                    z
                      .object({ sourceId: id, sourceVersion: id, quoteVi: id })
                      .strict(),
                  )
                  .min(1),
              })
              .strict(),
          )
          .max(4),
        routeIds: z.array(id),
      })
      .strict()
      .optional(),
    knowledge: knowledgePresentationSchema,
    startedAt: at,
    completedAt: at.optional(),
    errorCode: z
      .enum([
        'NO_APPROVED_RESULT',
        'CITATION_INVALID',
        'SCOPE_MISMATCH',
        'TOOL_FAILED',
        'TOOL_NOT_APPROVED',
        'INVESTIGATION_TIMEOUT',
        'OBSOLETE_INPUT',
        'CANCELLED',
        'NO_USEFUL_GAP',
      ])
      .optional(),
  })
  .strict()
  .refine((record) => {
    if (
      new Set(record.input.revisions.map((ref) => ref.spanId)).size !==
      record.input.revisions.length
    )
      return false;
    if (
      record.toolCalls.some(
        (call) =>
          JSON.stringify(call.query.scenarioIds) !==
            JSON.stringify(record.input.scenarioIds) ||
          JSON.stringify(call.query.organizationIds) !==
            JSON.stringify(record.input.organizationIds) ||
          call.sourceRefs.some((source) => !call.sourceIds.includes(source.id)),
      )
    )
      return false;
    if (record.context && (JSON.stringify(record.context.hypotheses) !== JSON.stringify(record.input.scenarioIds) ||
        [...record.context.supportingRefs, ...record.context.opposingRefs].some((ref) => ref.validity === 'current' &&
          !record.input.revisions.some((input) => input.spanId === ref.spanId && input.revision === ref.revision)))) return false;
    const explanation = record.explanation;
    if (record.status !== 'complete') return !explanation;
    if (
      !explanation ||
      record.synthesisCount !== 1 ||
      record.knowledge.status !== 'available' ||
      record.knowledge.kbVersion !== record.input.kbVersion
    )
      return false;
    return (
      (explanation.points.length > 0 || explanation.routeIds.length > 0) &&
      explanation.points.every((point) => {
        const card = record.knowledge.cards.find(
          (item) => item.id === point.cardId,
        );
        return (
          card &&
          point.cardVersion === card.version &&
          point.textVi === card.statementVi &&
          point.scopeLimitVi === card.scopeLimitVi &&
          point.citations.every((citation) =>
            card.citations.some(
              (item) =>
                item.sourceId === citation.sourceId &&
                item.sourceVersion === citation.sourceVersion &&
                item.quoteVi === citation.quoteVi,
            ),
          )
        );
      }) &&
      explanation.routeIds.every((id) =>
        record.knowledge.verificationRoutes.some((route) => route.id === id),
      )
    );
  });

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
  knowledge: knowledgePresentationSchema.optional(),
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
  investigations: z.array(investigationSchema).max(12).refine(unique).optional(),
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
    z.object({ ...metadata, type: z.literal('investigation.updated'), investigation: investigationSchema }),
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
