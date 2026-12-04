import type {
  AssertionType,
  EvidenceReference,
  Observation,
  PolicyDecision,
  ProcessingStage,
  TranscriptUtterance,
} from '@/domain/self-test/run';
import type { PipelineStage } from '@/domain/shared/status';
import { vi } from '@/i18n/vi';
import type { MockTimelineContext } from './types';

export const fixtureId = (
  context: MockTimelineContext,
  kind: string,
  index: number,
) => `${context.runId}:e${context.epoch}:${kind}${index}`;
export const fixtureTime = (context: MockTimelineContext, atMs: number) =>
  new Date(context.startedAtMs + atMs).toISOString();
export function stage(
  context: MockTimelineContext,
  id: PipelineStage,
  status: 'active' | 'complete',
  atMs: number,
): ProcessingStage {
  return {
    id,
    labelVi: vi.disclosure.pipeline[id],
    status,
    ...(status === 'active'
      ? { startedAt: fixtureTime(context, atMs), completedAt: undefined }
      : { completedAt: fixtureTime(context, atMs) }),
  };
}
export function utterance(
  context: MockTimelineContext,
  index: number,
  atMs: number,
  text: string,
  assertionType: AssertionType,
): TranscriptUtterance {
  return {
    id: fixtureId(context, 'u', index),
    runId: context.runId,
    speakerId: 'caller',
    speakerLabelVi: vi.mockEngine.caller,
    startedAtMs: Math.max(0, atMs - 1000),
    endedAtMs: atMs,
    text,
    isFinal: true,
    confidence: 0.98,
    assertionType,
  };
}
export function evidence(
  context: MockTimelineContext,
  index: number,
  atMs: number,
  utterance: TranscriptUtterance,
  quote: string,
): EvidenceReference {
  return {
    id: fixtureId(context, 'e', index),
    utteranceId: utterance.id,
    quote,
    assertionType: utterance.assertionType!,
    source: 'current_run',
    confidence: 0.98,
    status: 'validated',
    createdAt: fixtureTime(context, atMs),
  };
}
export function observation(
  context: MockTimelineContext,
  index: number,
  atMs: number,
  code: string,
  labelVi: string,
  summaryVi: string,
  evidence: EvidenceReference[],
): Observation {
  return {
    id: fixtureId(context, 'o', index),
    code,
    labelVi,
    summaryVi,
    evidenceIds: evidence.map((item) => item.id),
    status: 'validated',
    createdAt: fixtureTime(context, atMs),
    updatedAt: fixtureTime(context, atMs),
  };
}
export function policy(
  context: MockTimelineContext,
  index: number,
  atMs: number,
  level: PolicyDecision['level'],
  labelVi: string,
  summaryVi: string,
  observations: Observation[],
  supersedesDecisionId?: string,
): PolicyDecision {
  return {
    id: fixtureId(context, 'p', index),
    level,
    labelVi,
    summaryVi,
    reasonCodes: observations.map((item) => item.code),
    observationIds: observations.map((item) => item.id),
    policyVersion: 'mock-policy-v1',
    issuedAt: fixtureTime(context, atMs),
    supersedesDecisionId,
  };
}
