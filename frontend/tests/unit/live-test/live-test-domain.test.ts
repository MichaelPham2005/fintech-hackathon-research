import { describe, expect, it } from 'vitest';
import { liveSessionReducer } from '@/domain/live-test/reducer';
import {
  selectBothConsented,
  selectCanStartProtection,
  selectCallActiveWithoutProtection,
  selectDegradedAiWithActiveCall,
  selectDeviceReady,
  selectExactlyTwoConnected,
  selectResultAvailable,
} from '@/domain/live-test/selectors';
import type { LiveSession } from '@/domain/live-test/session';
import type {
  LiveSessionEvent,
  LiveSessionEventPayload,
} from '@/domain/live-test/events';
import {
  createMockLiveScenario,
  mockLiveScenarioIds,
  mockParticipant,
} from '@/mocks/live-test-scenarios';
import {
  isEvidenceGrounded,
  selectValidatedEvidence,
} from '@/domain/shared/analysis-selectors';
import { isEvidenceGrounded as selfTestGrounding } from '@/domain/self-test/selectors';
import { vi as copy } from '@/i18n/vi';

const at = '2026-11-30T00:00:00.000Z';
function scenario(id: Parameters<typeof createMockLiveScenario>[0]) {
  const fixture = createMockLiveScenario(id, at);
  return fixture.events.reduce(liveSessionReducer, fixture.initialSession);
}
function event(
  session: LiveSession,
  payload: LiveSessionEventPayload,
  epoch = session.consentEpoch,
): LiveSessionEvent {
  return {
    ...payload,
    sessionId: session.id,
    stateVersion: session.stateVersion + 1,
    eventId: 'test-' + (session.stateVersion + 1),
    consentEpoch: epoch,
    at,
  };
}
function analyzed() {
  let session = scenario('both-consented');
  session = liveSessionReducer(
    session,
    event(session, { type: 'protection.updated', protectionState: 'active' }),
  );
  const utterance = {
    id: 'u1',
    runId: session.id,
    speakerId: 'guest',
    speakerLabelVi: copy.mockLive.guest,
    startedAtMs: 100,
    text: copy.mockEngine.police.utterances[0],
    isFinal: true,
    assertionType: 'direct' as const,
  };
  session = liveSessionReducer(
    session,
    event(session, { type: 'transcript.upserted', utterance }),
  );
  session = liveSessionReducer(
    session,
    event(session, {
      type: 'evidence.upserted',
      evidence: {
        id: 'e1',
        utteranceId: 'u1',
        quote: copy.mockEngine.police.quotes[0],
        assertionType: 'direct',
        source: 'current_run',
        status: 'validated',
        createdAt: at,
      },
    }),
  );
  session = liveSessionReducer(
    session,
    event(session, {
      type: 'observation.upserted',
      observation: {
        id: 'o1',
        code: 'authority_claim',
        labelVi: copy.mockEngine.police.observations[0].label,
        summaryVi: copy.mockEngine.police.observations[0].summary,
        evidenceIds: ['e1'],
        status: 'validated',
        createdAt: at,
        updatedAt: at,
      },
    }),
  );
  return liveSessionReducer(
    session,
    event(session, {
      type: 'policy.issued',
      decision: {
        id: 'p1',
        level: 'warning',
        labelVi: copy.mockEngine.police.policies[1].label,
        summaryVi: copy.mockEngine.police.policies[1].summary,
        reasonCodes: ['authority_claim'],
        observationIds: ['o1'],
        policyVersion: 'mock-v1',
        issuedAt: at,
      },
    }),
  );
}

describe('Live session domain', () => {
  it.each(mockLiveScenarioIds)(
    'represents %s through structured events in simulation',
    (id) => {
      const fixture = createMockLiveScenario(id, at);
      const session = fixture.events.reduce(
        liveSessionReducer,
        fixture.initialSession,
      );
      expect(session.mode).toBe('ui_simulation');
      expect(session.stateVersion).toBe(fixture.events.length);
      expect(session.participants.length).toBeLessThanOrEqual(2);
    },
  );
  it('deduplicates participant events and ignores stale versions', () => {
    const fixture = createMockLiveScenario('successful-join', at),
      first = fixture.events[0];
    const once = liveSessionReducer(fixture.initialSession, first);
    expect(liveSessionReducer(once, first)).toBe(once);
    expect(liveSessionReducer(once, { ...first, eventId: 'different' })).toBe(
      once,
    );
    const duplicate = event(once, {
      type: 'participant.upserted',
      participant: once.participants[1],
    });
    expect(liveSessionReducer(once, duplicate).participants).toHaveLength(2);
  });
  it('rejects a third participant and duplicate role', () => {
    const session = scenario('successful-join');
    expect(
      liveSessionReducer(
        session,
        event(session, {
          type: 'participant.upserted',
          participant: mockParticipant('third', 'guest', at),
        }),
      ),
    ).toBe(session);
    const single = scenario('waiting-for-participant');
    expect(
      liveSessionReducer(
        single,
        event(single, {
          type: 'participant.upserted',
          participant: mockParticipant('other-creator', 'creator', at),
        }),
      ),
    ).toBe(single);
    expect(selectExactlyTwoConnected(single)).toBe(false);
    expect(selectExactlyTwoConnected(session)).toBe(true);
  });
  it('requires independent current consent; one grant cannot authorize protection', () => {
    const fixture = createMockLiveScenario('both-consented', at);
    const grant = fixture.events.findIndex((e) => e.type === 'consent.updated');
    const one = fixture.events
      .slice(0, grant + 1)
      .reduce(liveSessionReducer, fixture.initialSession);
    expect(one.participants[0].consent.state).toBe('granted');
    expect(one.participants[1].consent.state).toBe('pending');
    expect(selectBothConsented(one, at)).toBe(false);
    expect(selectCanStartProtection(one, at)).toBe(false);
    expect(
      liveSessionReducer(
        one,
        event(one, { type: 'protection.updated', protectionState: 'active' }),
      ),
    ).toBe(one);
    const both = scenario('both-consented');
    expect(selectBothConsented(both, at)).toBe(true);
    expect(selectCanStartProtection(both, at)).toBe(true);
    expect(selectBothConsented(both, '2026-11-30T00:11:00.000Z')).toBe(false);
  });
  it('does not treat declining consent or a blocked microphone as risk evidence', () => {
    const declined = scenario('consent-declined');
    expect(declined.authorization.status).toBe('denied');
    expect(declined.observations).toEqual([]);
    expect(declined.policyDecisions).toEqual([]);
    expect(selectCanStartProtection(declined, at)).toBe(false);
    const blocked = scenario('microphone-blocked');
    expect(selectDeviceReady(blocked.deviceChecks.guest)).toBe(false);
    expect(blocked.observations).toEqual([]);
  });
  it('presence updates cannot grant another participant consent', () => {
    const session = scenario('successful-join'),
      p = session.participants[1];
    expect(
      liveSessionReducer(
        session,
        event(session, {
          type: 'participant.upserted',
          participant: { ...p, consent: { ...p.consent, state: 'granted' } },
        }),
      ),
    ).toBe(session);
  });
  it('stop AI keeps the call active and rejects old-epoch output', () => {
    const active = analyzed();
    const stopped = liveSessionReducer(
      active,
      event(
        active,
        { type: 'protection.updated', protectionState: 'stopped' },
        active.consentEpoch + 1,
      ),
    );
    expect(selectCallActiveWithoutProtection(stopped)).toBe(true);
    expect(stopped.transcript).toEqual([]);
    expect(stopped.authorization.status).toBe('withdrawn');
    expect(
      liveSessionReducer(
        stopped,
        event(
          stopped,
          { type: 'policy.issued', decision: active.policyDecisions[0] },
          active.consentEpoch,
        ),
      ),
    ).toBe(stopped);
    expect(selectResultAvailable(stopped)).toBe(false);
  });
  it('ending disconnects participants and provides a partial result', () => {
    const session = scenario('call-ended');
    expect(session.callState).toBe('ended');
    expect(
      session.participants.every(
        (p) => p.presence === 'left' && p.rtc === 'disconnected',
      ),
    ).toBe(true);
    expect(selectResultAvailable(session)).toBe(true);
    expect(session.result?.report).toBe('partial');
    expect(session.result?.completedStages).toEqual([]);
  });
  it('AI degradation never ends an active call or completes the failed stage', () => {
    const session = scenario('ai-degraded');
    expect(selectDegradedAiWithActiveCall(session)).toBe(true);
    expect(session.callState).toBe('active');
    expect(session.protectionState).toBe('degraded');
    const ended = liveSessionReducer(
      session,
      event(
        session,
        { type: 'call.ended', participantId: 'creator' },
        session.consentEpoch + 1,
      ),
    );
    expect(ended.result?.degradedStages).toContain('semantic_analysis');
    expect(ended.result?.completedStages).not.toContain('semantic_analysis');
  });
  it('uses the same grounding rules as Self-Test and retracts unsupported policy', () => {
    const session = analyzed();
    expect(selfTestGrounding).toBe(isEvidenceGrounded);
    expect(selectValidatedEvidence(session)).toHaveLength(1);
    expect(session.protectionState).toBe('warning');
    const bad = event(session, {
      type: 'evidence.upserted',
      evidence: { ...session.evidence[0], id: 'bad', quote: 'missing quote' },
    });
    expect(liveSessionReducer(session, bad)).toBe(session);
    const retracted = liveSessionReducer(
      session,
      event(session, { type: 'evidence.retracted', evidenceId: 'e1' }),
    );
    expect(retracted.observations[0].status).toBe('retracted');
    expect(retracted.protectionState).toBe('withdrawing');
    expect(retracted.policyDecisions).toHaveLength(1);
  });
  it('rejects unsupported warning and restores the latest snapshot', () => {
    const session = analyzed();
    const unsupported = event(session, {
      type: 'policy.issued',
      decision: {
        ...session.policyDecisions[0],
        id: 'unsupported',
        observationIds: [],
      },
    });
    expect(liveSessionReducer(session, unsupported)).toBe(session);
    const old = scenario('waiting-for-participant');
    const restored = liveSessionReducer(old, {
      type: 'session.snapshot',
      session,
      sessionId: session.id,
      eventId: 'snapshot',
      stateVersion: session.stateVersion,
      consentEpoch: session.consentEpoch,
      at,
    });
    expect(restored).toEqual(session);
    expect(
      liveSessionReducer(restored, {
        ...event(restored, {
          type: 'session.snapshot',
          session: { ...session, stateVersion: restored.stateVersion + 1 },
        }),
        consentEpoch: session.consentEpoch - 1,
      }),
    ).toBe(restored);
  });
});

describe('Live terminal and reporting invariants', () => {
  it('does not allow active call to regress to idle', () => {
    const session = scenario('both-consented');
    expect(
      liveSessionReducer(
        session,
        event(session, { type: 'call.updated', callState: 'idle' }),
      ),
    ).toBe(session);
  });
  it('call failure invalidates authorization and disconnects the session', () => {
    const session = analyzed();
    const failed = liveSessionReducer(
      session,
      event(
        session,
        { type: 'call.updated', callState: 'failed' },
        session.consentEpoch + 1,
      ),
    );
    expect(failed.callState).toBe('failed');
    expect(failed.authorization.status).toBe('withdrawn');
    expect(
      failed.participants.every(
        (p) => p.presence === 'left' && p.rtc === 'disconnected',
      ),
    ).toBe(true);
    expect(failed.transcript).toEqual([]);
    expect(failed.result?.transcriptCount).toBe(1);
  });
  it('preserves accepted report proof after stopping AI without exposing old analysis', () => {
    const active = analyzed();
    const stopped = liveSessionReducer(
      active,
      event(
        active,
        { type: 'protection.updated', protectionState: 'stopped' },
        active.consentEpoch + 1,
      ),
    );
    const ended = liveSessionReducer(
      stopped,
      event(
        stopped,
        { type: 'call.ended', participantId: 'creator' },
        stopped.consentEpoch + 1,
      ),
    );
    expect(ended.transcript).toEqual([]);
    expect(ended.evidence).toEqual([]);
    expect(ended.result?.transcriptCount).toBe(1);
    expect(ended.result?.validatedEvidenceCount).toBe(1);
    expect(ended.result?.supportedPolicyIds).toEqual(['p1']);
    expect(ended.result?.report).toBe('partial');
  });
  it('device readiness loss degrades protection without creating a risk observation', () => {
    const active = analyzed();
    const device = active.deviceChecks.guest;
    const next = liveSessionReducer(
      active,
      event(active, {
        type: 'device.updated',
        device: {
          ...device,
          readiness: 'blocked',
          permission: 'denied',
          microphone: 'blocked',
        },
      }),
    );
    expect(next.protectionState).toBe('degraded');
    expect(next.callState).toBe('active');
    expect(next.observations).toEqual(active.observations);
  });
  it('retains degraded stage proof when AI is stopped before call termination', () => {
    const degraded = scenario('ai-degraded');
    const stopped = liveSessionReducer(
      degraded,
      event(
        degraded,
        { type: 'protection.updated', protectionState: 'stopped' },
        degraded.consentEpoch + 1,
      ),
    );
    const ended = liveSessionReducer(
      stopped,
      event(
        stopped,
        { type: 'call.ended', participantId: 'creator' },
        stopped.consentEpoch + 1,
      ),
    );
    expect(ended.result?.degradedStages).toContain('semantic_analysis');
    expect(ended.result?.completedStages).not.toContain('semantic_analysis');
    expect(ended.result?.report).toBe('partial');
  });
  it('requires proof for every pipeline stage to report completion', () => {
    let session = analyzed();
    session = liveSessionReducer(
      session,
      event(session, {
        type: 'stage.updated',
        stage: { ...session.stages[0], status: 'complete' },
      }),
    );
    const partial = liveSessionReducer(
      session,
      event(
        session,
        { type: 'call.ended', participantId: 'creator' },
        session.consentEpoch + 1,
      ),
    );
    expect(partial.result?.report).toBe('partial');
    for (const stage of session.stages)
      session = liveSessionReducer(
        session,
        event(session, {
          type: 'stage.updated',
          stage: { ...stage, status: 'complete' },
        }),
      );
    const complete = liveSessionReducer(
      session,
      event(
        session,
        { type: 'call.ended', participantId: 'creator' },
        session.consentEpoch + 1,
      ),
    );
    expect(complete.result?.report).toBe('complete');
    expect(complete.result?.completedStages).toHaveLength(5);
  });
});
