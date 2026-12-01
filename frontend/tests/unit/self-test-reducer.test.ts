import { describe, expect, it } from 'vitest';
import {
  createSelfTestState,
  selfTestReducer,
} from '@/domain/self-test/reducer';
import type {
  EventPayload,
  SelfTestEvent,
  SelfTestState,
} from '@/domain/self-test/events';
import type { SelfTestRun } from '@/domain/self-test/run';
import {
  selectActivePolicy,
  selectIsDegraded,
  selectValidatedEvidence,
} from '@/domain/self-test/selectors';
import { createMockTimeline } from '@/mocks/timelines';
import { parseSelfTestEvent } from '@/infrastructure/self-test/event-validation';

const at = '2026-11-30T00:00:00.000Z';
const initial: SelfTestRun = {
  id: 'run',
  scenarioId: 'police-impersonation',
  mode: 'ui_simulation',
  status: 'ready',
  protectionState: 'not_started',
  transcript: [],
  evidence: [],
  observations: [],
  policyDecisions: [],
  stages: [],
};
function event(
  payload: EventPayload,
  metadata: Partial<SelfTestEvent> = {},
): SelfTestEvent {
  return {
    ...payload,
    runId: 'run',
    epoch: 0,
    at,
    ...metadata,
  } as SelfTestEvent;
}
function playing() {
  return selfTestReducer(
    createSelfTestState(initial),
    event({ type: 'run.started' }),
  );
}
function replay(scenarioId = 'police-impersonation', untilMs = Infinity) {
  let state = selfTestReducer(
    createSelfTestState({ ...initial, scenarioId }),
    event({ type: 'run.started' }),
  );
  const timeline = createMockTimeline(scenarioId, {
    runId: 'run',
    epoch: 0,
    startedAtMs: Date.parse(at),
  });
  for (const item of timeline.events.filter((item) => item.atMs <= untilMs)) {
    state = selfTestReducer(
      state,
      event(item.payload, {
        at: new Date(Date.parse(at) + item.atMs).toISOString(),
      }),
    );
  }
  return state;
}
const utterance = {
  id: 'u',
  runId: 'run',
  speakerId: 'caller',
  speakerLabelVi: 'Caller',
  startedAtMs: 0,
  text: 'transfer the money',
  isFinal: true,
  assertionType: 'direct' as const,
};
const evidence = {
  id: 'e',
  utteranceId: 'u',
  quote: 'transfer the money',
  assertionType: 'direct' as const,
  source: 'current_run' as const,
  status: 'validated' as const,
  createdAt: at,
};
function grounded() {
  let state = selfTestReducer(
    playing(),
    event({ type: 'transcript.upserted', utterance }),
  );
  state = selfTestReducer(
    state,
    event({ type: 'evidence.upserted', evidence }),
  );
  return state;
}

describe('Self-Test reducer', () => {
  it('ignores duplicate IDs, stale versions, wrong run IDs and wrong epochs', () => {
    const first = event(
      { type: 'transcript.upserted', utterance },
      { eventId: 'event', stateVersion: 3 },
    );
    const state = selfTestReducer(playing(), first);
    expect(selfTestReducer(state, first)).toBe(state);
    for (const metadata of [
      { stateVersion: 2 },
      { epoch: 1 },
      { runId: 'other' },
    ]) {
      expect(
        selfTestReducer(
          state,
          event({ type: 'transcript.upserted', utterance }, metadata),
        ),
      ).toBe(state);
    }
    expect(state.run.transcript).toHaveLength(1);
  });
  it('upserts partial text into a final utterance and rejects an older partial', () => {
    const partial = event({
      type: 'transcript.upserted',
      utterance: { ...utterance, text: 'transfer', isFinal: false },
    });
    const state = selfTestReducer(
      selfTestReducer(playing(), partial),
      event({ type: 'transcript.upserted', utterance }),
    );
    expect(state.run.transcript).toEqual([utterance]);
    expect(selfTestReducer(state, partial)).toBe(state);
  });
  it('requires a final matching quote and assertion before validating evidence', () => {
    const state = selfTestReducer(
      playing(),
      event({ type: 'transcript.upserted', utterance }),
    );
    for (const invalid of [
      { ...evidence, quote: 'invented quote' },
      { ...evidence, utteranceId: 'missing' },
      { ...evidence, assertionType: 'negated' as const },
      { ...evidence, source: 'authorized_incident' as const },
    ])
      expect(
        selfTestReducer(
          state,
          event({ type: 'evidence.upserted', evidence: invalid }),
        ),
      ).toBe(state);
    const partial = selfTestReducer(
      playing(),
      event({
        type: 'transcript.upserted',
        utterance: { ...utterance, isFinal: false },
      }),
    );
    expect(
      selfTestReducer(partial, event({ type: 'evidence.upserted', evidence })),
    ).toBe(partial);
    const valid = selfTestReducer(
      state,
      event({ type: 'evidence.upserted', evidence }),
    );
    expect(selectValidatedEvidence(valid.run)).toEqual([evidence]);
    expect(
      selfTestReducer(valid, event({ type: 'evidence.upserted', evidence })).run
        .evidence,
    ).toHaveLength(1);
  });
  it('records candidate evidence without letting it support observations', () => {
    const state = selfTestReducer(
      playing(),
      event({
        type: 'evidence.upserted',
        evidence: { ...evidence, status: 'candidate' },
      }),
    );
    expect(state.run.evidence).toHaveLength(1);
    expect(selectValidatedEvidence(state.run)).toEqual([]);
    expect(
      selfTestReducer(
        state,
        event({
          type: 'observation.upserted',
          observation: {
            id: 'o',
            code: 'transfer',
            labelVi: 'Transfer',
            summaryVi: 'Transfer',
            evidenceIds: ['e'],
            status: 'validated',
            createdAt: at,
            updatedAt: at,
          },
        }),
      ),
    ).toBe(state);
  });
  it('preserves policy history and supersedes only the latest decision', () => {
    const state = replay('police-impersonation', 77000);
    expect(state.run.policyDecisions.map((item) => item.level)).toEqual([
      'caution',
      'warning',
      'critical',
    ]);
    const [first, second, third] = state.run.policyDecisions;
    expect(second.supersedesDecisionId).toBe(first.id);
    expect(third.supersedesDecisionId).toBe(second.id);
    expect(selectActivePolicy(state.run)?.id).toBe(third.id);
    expect(
      selfTestReducer(
        state,
        event(
          {
            type: 'policy.issued',
            decision: { ...third, id: 'bad', supersedesDecisionId: first.id },
          },
          { stateVersion: 100 },
        ),
      ),
    ).toBe(state);
    expect(
      selfTestReducer(
        state,
        event(
          { type: 'policy.issued', decision: third },
          { stateVersion: 100 },
        ),
      ),
    ).toBe(state);
  });
  it('keeps retracted evidence in history, retracts observations and withdraws the active policy', () => {
    const state = replay('police-impersonation', 77000);
    const id = state.run.evidence[0].id;
    const retracted = selfTestReducer(
      state,
      event(
        { type: 'evidence.retracted', evidenceId: id },
        { at: '2026-11-30T00:01:20.000Z' },
      ),
    );
    expect(retracted.run.evidence.find((item) => item.id === id)?.status).toBe(
      'retracted',
    );
    expect(
      retracted.run.observations.some((item) => item.status === 'retracted'),
    ).toBe(true);
    expect(retracted.run.policyDecisions).toEqual(state.run.policyDecisions);
    expect(selectActivePolicy(retracted.run)).toBeUndefined();
    expect(retracted.run.protectionState).toBe('withdrawing');
    expect(
      selfTestReducer(
        retracted,
        event({ type: 'evidence.upserted', evidence: state.run.evidence[0] }),
      ),
    ).toBe(retracted);
    const snapshot = selfTestReducer(
      retracted,
      event({ type: 'run.snapshot', run: state.run }, { stateVersion: 20 }),
    );
    expect(snapshot.run.evidence.find((item) => item.id === id)?.status).toBe(
      'retracted',
    );
    expect(selectActivePolicy(snapshot.run)).toBeUndefined();
  });
  it('invalidates dependent evidence when transcript is corrected', () => {
    const state = grounded();
    const revised = selfTestReducer(
      state,
      event({
        type: 'transcript.upserted',
        utterance: {
          ...utterance,
          id: 'u2',
          revisionOfId: 'u',
          text: 'do not transfer',
          assertionType: 'negated',
        },
      }),
    );
    expect(revised.run.transcript[0].retractedAt).toBe(at);
    expect(revised.run.evidence[0].status).toBe('retracted');
    expect(selectValidatedEvidence(revised.run)).toEqual([]);
    expect(
      selfTestReducer(
        revised,
        event({ type: 'transcript.upserted', utterance }),
      ),
    ).toBe(revised);
  });
  it('preserves received data during degradation/failure and requires explicit restoration', () => {
    const state = grounded();
    const degraded = selfTestReducer(
      state,
      event({
        type: 'service.degraded',
        degradation: {
          code: 'TIMEOUT',
          messageVi: 'Delayed',
          affectedStages: ['semantic_analysis'],
          userImpactVi: 'Unavailable',
          canRetry: true,
        },
      }),
    );
    expect(selectIsDegraded(degraded.run)).toBe(true);
    expect(degraded.run.protectionState).toBe('degraded');
    const snapshot = selfTestReducer(
      degraded,
      event({ type: 'run.snapshot', run: state.run }),
    );
    expect(snapshot.run.protectionState).toBe('degraded');
    const paused = selfTestReducer(degraded, event({ type: 'run.paused' }));
    const restored = selfTestReducer(
      paused,
      event({ type: 'service.restored' }),
    );
    expect(restored.run.status).toBe('paused');
    expect(selectIsDegraded(restored.run)).toBe(false);
    const failed = selfTestReducer(
      degraded,
      event({ type: 'run.failed', code: 'FAILED', messageVi: 'Unavailable' }),
    );
    expect(failed.run.transcript).toEqual(state.run.transcript);
    expect(failed.run.protectionState).toBe('unavailable');
    expect(selfTestReducer(failed, event({ type: 'service.restored' }))).toBe(
      failed,
    );
    expect(failed.failure?.code).toBe('FAILED');
  });
  it('keeps an active warning policy when a subsequent turn degrades', () => {
    const warned = replay('police-impersonation', 32000);
    const activeBefore = selectActivePolicy(warned.run);
    expect(activeBefore?.level).toBe('warning');
    const degraded = selfTestReducer(
      warned,
      event(
        {
          type: 'service.degraded',
          degradation: {
            code: 'ANALYSIS_INCOMPLETE',
            messageVi: 'Chưa thể hoàn tất phân tích lượt nói.',
            affectedStages: ['semantic_analysis'],
            userImpactVi: 'Chưa có kết luận mới cho lượt này.',
            canRetry: true,
          },
        },
        { stateVersion: 99 },
      ),
    );
    expect(selectIsDegraded(degraded.run)).toBe(true);
    expect(selectActivePolicy(degraded.run)?.id).toBe(activeBefore?.id);
    expect(degraded.run.protectionState).toBe('warning');
  });
  it.each(['warning', 'critical'] as const)(
    'does not support %s from negated OTP evidence',
    (level) => {
      const state = replay('otp-negation', 41000);
      expect(state.run.policyDecisions.map((item) => item.level)).toEqual([
        'info',
      ]);
      expect(selectActivePolicy(state.run)?.level).toBe('info');
      expect(
        selfTestReducer(
          state,
          event(
            {
              type: 'policy.issued',
              decision: {
                ...state.run.policyDecisions[0],
                id: level,
                level,
              },
            },
            { stateVersion: 100 },
          ),
        ),
      ).toBe(state);
    },
  );
  it('rejects data before start and makes reset a clean new epoch', () => {
    const ready = createSelfTestState(initial);
    expect(
      selfTestReducer(ready, event({ type: 'transcript.upserted', utterance })),
    ).toBe(ready);
    expect(selfTestReducer(ready, event({ type: 'run.completed' }))).toBe(
      ready,
    );
    const state = grounded();
    const reset = selfTestReducer(
      state,
      event({ type: 'run.reset', run: initial }, { epoch: 1 }),
    );
    expect(reset.run).toEqual(initial);
    expect(reset.epoch).toBe(1);
    expect(reset.entityRevisions).toEqual({});
    expect(
      selfTestReducer(reset, event({ type: 'transcript.upserted', utterance })),
    ).toBe(reset);
    expect(
      selfTestReducer(
        state,
        event({ type: 'run.reset', run: state.run }, { epoch: 1 }),
      ),
    ).toBe(state);
  });
  it('keeps stage start time on completion and clears prior completion on a new chunk', () => {
    const stage = {
      id: 'speech_to_text' as const,
      labelVi: 'Transcript',
      status: 'active' as const,
      startedAt: at,
    };
    let state: SelfTestState = selfTestReducer(
      playing(),
      event({ type: 'stage.updated', stage }),
    );
    state = selfTestReducer(
      state,
      event({
        type: 'stage.updated',
        stage: {
          id: stage.id,
          labelVi: stage.labelVi,
          status: 'complete',
          completedAt: at,
        },
      }),
    );
    expect(state.run.stages[0].startedAt).toBe(at);
    expect(state.run.stages[0].completedAt).toBe(at);
    state = selfTestReducer(state, event({ type: 'stage.updated', stage }));
    expect(state.run.stages[0].completedAt).toBeUndefined();
  });
});

describe('event boundary validation', () => {
  it('rejects invalid envelopes and entity data without leaking payloads', () => {
    for (const input of [
      { type: 'run.started' },
      event({ type: 'run.started' }, { epoch: -1 }),
      event({
        type: 'transcript.upserted',
        utterance: { ...utterance, confidence: 2 },
      }),
      event({
        type: 'transcript.upserted',
        utterance: { ...utterance, endedAtMs: -1 },
      }),
      event({
        type: 'run.snapshot',
        run: { ...initial, transcript: [utterance, utterance] },
      }),
    ])
      expect(() => parseSelfTestEvent(input)).toThrow(
        'Invalid Self-Test event',
      );
  });
});
it('uses a newer authoritative replay snapshot after missing service.restored', () => {
  const healthy: SelfTestRun = {
    ...initial,
    mode: 'replay_real_pipeline',
    status: 'playing',
    protectionState: 'active',
  };
  const stale = createSelfTestState({
    ...healthy,
    status: 'degraded',
    degradation: {
      code: 'timeout',
      messageVi: 'Timeout',
      affectedStages: ['semantic_analysis'],
      userImpactVi: 'Delayed',
      canRetry: true,
    },
  });
  const restored = selfTestReducer(
    { ...stale, stateVersion: 4 },
    {
      type: 'run.snapshot',
      runId: healthy.id,
      run: healthy,
      epoch: 0,
      stateVersion: 9,
      at,
    },
  );
  expect(restored.run.degradation).toBeUndefined();
  expect(restored.run.protectionState).toBe('active');
});
