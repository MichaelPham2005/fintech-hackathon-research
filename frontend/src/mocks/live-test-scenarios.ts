import { vi } from '@/i18n/vi';
import { pipelineStages } from '@/domain/shared/status';
import type {
  LiveSessionEvent,
  LiveSessionEventPayload,
} from '@/domain/live-test/events';
import type {
  DeviceCheckState,
  LiveParticipant,
  LiveSession,
} from '@/domain/live-test/session';
import { liveSessionReducer } from '@/domain/live-test/reducer';

export const mockLiveScenarioIds = [
  'successful-join',
  'waiting-for-participant',
  'microphone-blocked',
  'consent-declined',
  'both-consented',
  'temporarily-disconnected',
  'ai-degraded',
  'protection-stopped',
  'call-ended',
] as const;
export type MockLiveScenarioId = (typeof mockLiveScenarioIds)[number];
export function mockParticipant(
  id: string,
  role: LiveParticipant['role'],
  at: string,
  epoch = 0,
): LiveParticipant {
  return {
    id,
    role,
    presence: 'connected',
    rtc: 'connected',
    joinedAt: at,
    consent: {
      participantId: id,
      state: 'not_requested',
      epoch,
      noticeVersion: 'mock-notice-v1',
      updatedAt: at,
    },
  };
}
export function mockReadyDevice(
  participantId: string,
  at: string,
): DeviceCheckState {
  return {
    participantId,
    readiness: 'ready',
    microphone: 'ready',
    permission: 'granted',
    input: {
      source: 'simulation',
      status: 'detected',
      normalizedLevel: 0.4,
      sampledAt: at,
    },
    output: { source: 'simulation', status: 'confirmed', testedAt: at },
    updatedAt: at,
  };
}
export function createMockLiveSession(
  id: string,
  creatorId: string,
  at: string,
): LiveSession {
  return {
    id,
    mode: 'ui_simulation',
    callState: 'idle',
    protectionState: 'awaiting_participants',
    participants: [mockParticipant(creatorId, 'creator', at)],
    authorization: {
      status: 'not_requested',
      epoch: 0,
      requiredParticipantIds: [creatorId],
      noticeVersion: 'mock-notice-v1',
      updatedAt: at,
    },
    deviceChecks: {},
    transcript: [],
    evidence: [],
    observations: [],
    policyDecisions: [],
    stages: pipelineStages.map((id) => ({
      id,
      labelVi:
        id === 'audio_ingestion'
          ? vi.mockLive.audioIngestion
          : vi.disclosure.pipeline[id],
      status: 'waiting',
    })),
    stateVersion: 0,
    consentEpoch: 0,
    appliedEventIds: [],
    health: 'ready',
    createdAt: at,
    degradationHistory: [],
    analysisHistory: [],
  };
}
export const mockLiveDegradation = {
  code: 'mock_provider_timeout',
  messageVi: vi.mockLive.degraded,
  affectedStages: ['semantic_analysis'] as const,
  userImpactVi: vi.mockLive.degradedImpact,
  canRetry: true,
};
export function createMockLiveScenario(
  id: MockLiveScenarioId,
  at = '2026-11-30T00:00:00.000Z',
): { initialSession: LiveSession; events: LiveSessionEvent[] } {
  const initialSession = createMockLiveSession('mock-session', 'creator', at);
  let session = initialSession;
  const events: LiveSessionEvent[] = [];
  function emit(payload: LiveSessionEventPayload, newEpoch = false) {
    const event: LiveSessionEvent = {
      ...payload,
      sessionId: session.id,
      eventId: 'mock-event-' + (session.stateVersion + 1),
      stateVersion: session.stateVersion + 1,
      consentEpoch: session.consentEpoch + Number(newEpoch),
      at,
    };
    const next = liveSessionReducer(session, event);
    if (next === session)
      throw new Error('Invalid mock fixture event: ' + event.type);
    session = next;
    events.push(event);
  }
  if (id === 'waiting-for-participant') return { initialSession, events };
  emit({
    type: 'participant.upserted',
    participant: mockParticipant('guest', 'guest', at),
  });
  emit({ type: 'device.updated', device: mockReadyDevice('creator', at) });
  emit({ type: 'device.updated', device: mockReadyDevice('guest', at) });
  emit({ type: 'call.updated', callState: 'ready' });
  if (id === 'successful-join') return { initialSession, events };
  if (id === 'microphone-blocked') {
    emit({
      type: 'device.updated',
      device: {
        ...mockReadyDevice('guest', at),
        readiness: 'blocked',
        microphone: 'blocked',
        permission: 'denied',
        input: {
          source: 'simulation',
          status: 'unavailable',
          normalizedLevel: 0,
        },
      },
    });
    return { initialSession, events };
  }
  emit(
    {
      type: 'consent.requested',
      noticeVersion: 'mock-notice-v1',
      expiresAt: new Date(Date.parse(at) + 600_000).toISOString(),
    },
    true,
  );
  emit({
    type: 'consent.updated',
    consent: {
      ...session.participants[0].consent,
      state: 'granted',
      expiresAt: new Date(Date.parse(at) + 600_000).toISOString(),
    },
  });
  if (id === 'consent-declined') {
    emit(
      {
        type: 'consent.updated',
        consent: {
          ...session.participants[1].consent,
          state: 'declined',
          epoch: session.consentEpoch + 1,
        },
      },
      true,
    );
    return { initialSession, events };
  }
  emit({
    type: 'consent.updated',
    consent: {
      ...session.participants[1].consent,
      state: 'granted',
      expiresAt: new Date(Date.parse(at) + 600_000).toISOString(),
    },
  });
  emit({ type: 'call.updated', callState: 'active' });
  if (id === 'both-consented') return { initialSession, events };
  emit({ type: 'protection.updated', protectionState: 'active' });
  if (id === 'temporarily-disconnected')
    emit(
      {
        type: 'participant.upserted',
        participant: {
          ...session.participants[1],
          presence: 'temporarily_disconnected',
          rtc: 'reconnecting',
          consent: {
            ...session.participants[1].consent,
            epoch: session.consentEpoch + 1,
          },
        },
      },
      true,
    );
  if (id === 'ai-degraded')
    emit({
      type: 'service.degraded',
      degradation: {
        ...mockLiveDegradation,
        affectedStages: [...mockLiveDegradation.affectedStages],
      },
    });
  if (id === 'protection-stopped')
    emit({ type: 'protection.updated', protectionState: 'stopped' }, true);
  if (id === 'call-ended')
    emit({ type: 'call.ended', participantId: 'creator' }, true);
  return { initialSession, events };
}
