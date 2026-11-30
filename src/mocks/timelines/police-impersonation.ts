import { vi } from '@/i18n/vi';
import type { MockTimeline, MockTimelineContext } from './types';
import { evidence, observation, policy, stage, utterance } from './helpers';

export function createPoliceTimeline(
  context: MockTimelineContext,
): MockTimeline {
  const copy = vi.mockEngine.police;
  const u1 = utterance(context, 1, 8000, copy.utterances[0], 'direct'),
    u2 = utterance(context, 2, 27000, copy.utterances[1], 'direct'),
    u3 = utterance(context, 3, 48000, copy.utterances[2], 'direct');
  const e1 = evidence(context, 1, 12000, u1, copy.quotes[0]),
    e2 = evidence(context, 2, 28000, u2, copy.quotes[1]),
    e3 = evidence(context, 3, 50000, u3, copy.quotes[2]);
  const o1 = observation(
    context,
    1,
    13000,
    'authority_claim',
    copy.observations[0].label,
    copy.observations[0].summary,
    [e1],
  );
  const o2 = observation(
    context,
    2,
    29000,
    'secrecy_request',
    copy.observations[1].label,
    copy.observations[1].summary,
    [e2],
  );
  const o3 = observation(
    context,
    3,
    51000,
    'financial_request',
    copy.observations[2].label,
    copy.observations[2].summary,
    [e3],
  );
  const p1 = policy(
    context,
    1,
    15000,
    'caution',
    copy.policies[0].label,
    copy.policies[0].summary,
    [o1],
  );
  const p2 = policy(
    context,
    2,
    32000,
    'warning',
    copy.policies[1].label,
    copy.policies[1].summary,
    [o1, o2],
    p1.id,
  );
  const p3 = policy(
    context,
    3,
    55000,
    'critical',
    copy.policies[2].label,
    copy.policies[2].summary,
    [o1, o2, o3],
    p2.id,
  );
  return {
    fixtureVersion: 'mock-police-v1',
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
          stage: stage(context, 'speech_to_text', 'complete', 9000),
        },
      },
      {
        atMs: 10000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'semantic_analysis', 'active', 10000),
        },
      },
      {
        atMs: 11000,
        payload: {
          type: 'evidence.upserted',
          evidence: { ...e1, status: 'candidate' },
        },
      },
      { atMs: 12000, payload: { type: 'evidence.upserted', evidence: e1 } },
      {
        atMs: 13000,
        payload: { type: 'observation.upserted', observation: o1 },
      },
      {
        atMs: 13500,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'semantic_analysis', 'complete', 13500),
        },
      },
      {
        atMs: 14000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'evidence_validation', 'active', 14000),
        },
      },
      {
        atMs: 14500,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'evidence_validation', 'complete', 14500),
        },
      },
      {
        atMs: 14800,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'policy_evaluation', 'active', 14800),
        },
      },
      { atMs: 15000, payload: { type: 'policy.issued', decision: p1 } },
      {
        atMs: 26000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'speech_to_text', 'active', 26000),
        },
      },
      { atMs: 27000, payload: { type: 'transcript.upserted', utterance: u2 } },
      {
        atMs: 27500,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'speech_to_text', 'complete', 27500),
        },
      },
      { atMs: 28000, payload: { type: 'evidence.upserted', evidence: e2 } },
      {
        atMs: 29000,
        payload: { type: 'observation.upserted', observation: o2 },
      },
      { atMs: 32000, payload: { type: 'policy.issued', decision: p2 } },
      {
        atMs: 47000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'speech_to_text', 'active', 47000),
        },
      },
      { atMs: 48000, payload: { type: 'transcript.upserted', utterance: u3 } },
      {
        atMs: 49000,
        payload: {
          type: 'evidence.upserted',
          evidence: { ...e3, status: 'candidate' },
        },
      },
      { atMs: 50000, payload: { type: 'evidence.upserted', evidence: e3 } },
      {
        atMs: 51000,
        payload: { type: 'observation.upserted', observation: o3 },
      },
      {
        atMs: 52000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'speech_to_text', 'complete', 52000),
        },
      },
      { atMs: 55000, payload: { type: 'policy.issued', decision: p3 } },
      {
        atMs: 76000,
        payload: {
          type: 'stage.updated',
          stage: stage(context, 'policy_evaluation', 'complete', 76000),
        },
      },
      { atMs: 78000, payload: { type: 'run.completed' } },
    ],
  };
}
