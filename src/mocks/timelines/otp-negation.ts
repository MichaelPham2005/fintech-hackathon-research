import { vi } from '@/i18n/vi';
import type { MockTimeline, MockTimelineContext } from './types';
import { evidence, observation, policy, stage, utterance } from './helpers';

export function createOtpTimeline(context: MockTimelineContext): MockTimeline {
  const copy = vi.mockEngine.otp;
  const u1 = utterance(context, 1, 8000, copy.utterances[0], 'negated'),
    u2 = utterance(context, 2, 22000, copy.utterances[1], 'negated');
  const e1 = evidence(context, 1, 10000, u1, u1.text);
  const o1 = observation(
    context,
    1,
    12000,
    'otp_negated',
    copy.observationLabel,
    copy.observationSummary,
    [e1],
  );
  const p1 = policy(
    context,
    1,
    15000,
    'info',
    copy.policyLabel,
    copy.policySummary,
    [o1],
  );
  return {
    fixtureVersion: 'mock-otp-negation-v1',
    events: [
      {
        atMs: 0,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'audio_ingestion', 'active', 0),
        },
      },
      {
        atMs: 1000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'audio_ingestion', 'complete', 1000),
        },
      },
      {
        atMs: 1500,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'speech_to_text', 'active', 1500),
        },
      },
      { atMs: 8000, payload: { type: 'transcript.upserted', utterance: u1 } },
      {
        atMs: 9000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'semantic_analysis', 'active', 9000),
        },
      },
      {
        atMs: 9500,
        payload: {
          type: 'evidence.upserted',
          evidence: { ...e1, status: 'candidate' },
        },
      },
      { atMs: 10000, payload: { type: 'evidence.upserted', evidence: e1 } },
      {
        atMs: 12000,
        payload: { type: 'observation.upserted', observation: o1 },
      },
      {
        atMs: 13000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'evidence_validation', 'active', 13000),
        },
      },
      {
        atMs: 14000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'policy_evaluation', 'active', 14000),
        },
      },
      { atMs: 15000, payload: { type: 'policy.issued', decision: p1 } },
      { atMs: 22000, payload: { type: 'transcript.upserted', utterance: u2 } },
      {
        atMs: 39000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'speech_to_text', 'complete', 39000),
        },
      },
      {
        atMs: 40000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'semantic_analysis', 'complete', 40000),
        },
      },
      {
        atMs: 40500,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'evidence_validation', 'complete', 40500),
        },
      },
      {
        atMs: 41000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'policy_evaluation', 'complete', 41000),
        },
      },
      { atMs: 42000, payload: { type: 'run.completed' } },
    ],
  };
}
