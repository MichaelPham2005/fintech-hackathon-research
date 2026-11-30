import type { LiveSessionEvent } from './events';
import type { LiveCallState, LiveSession, ParticipantConsent } from './session';
import {
  buildSessionResult,
  selectBothConsented,
  selectCanStartProtection,
  selectExactlyTwoConnected,
} from './selectors';
import { applyLiveAnalysisEvent } from './analysis-events';
import {
  upsert,
  clearAnalysis,
  invalidate,
  authorize,
  reconcile,
  isLiveSnapshotValid,
} from './state-invariants';
export { isLiveSnapshotValid } from './state-invariants';

export function liveSessionReducer(
  state: LiveSession,
  event: LiveSessionEvent,
): LiveSession {
  if (
    event.sessionId !== state.id ||
    !event.eventId ||
    !Number.isSafeInteger(event.stateVersion) ||
    event.stateVersion <= state.stateVersion ||
    !Number.isSafeInteger(event.consentEpoch) ||
    event.consentEpoch < state.consentEpoch ||
    state.appliedEventIds.includes(event.eventId)
  )
    return state;
  if (event.type === 'session.snapshot') {
    const snapshot = event.session;
    if (
      snapshot.id !== state.id ||
      snapshot.mode !== state.mode ||
      snapshot.stateVersion !== event.stateVersion ||
      snapshot.consentEpoch !== event.consentEpoch ||
      !isLiveSnapshotValid(snapshot, event.at) ||
      (['ended', 'failed'].includes(state.callState) &&
        snapshot.callState !== state.callState)
    )
      return state;
    return reconcile(structuredClone(snapshot), event.at);
  }
  if (['ended', 'failed'].includes(state.callState)) return state;
  const nextEpoch = event.consentEpoch === state.consentEpoch + 1;
  const sameEpoch = event.consentEpoch === state.consentEpoch;
  let session = state;
  switch (event.type) {
    case 'participant.upserted': {
      const p = event.participant;
      const old = session.participants.find((item) => item.id === p.id);
      if (
        p.consent.participantId !== p.id ||
        p.consent.epoch !== event.consentEpoch ||
        (!old &&
          (session.participants.length >= 2 ||
            session.participants.some((item) => item.role === p.role))) ||
        (old && (old.role !== p.role || old.presence === 'left'))
      )
        return state;
      const disconnect =
        !!old &&
        old.presence === 'connected' &&
        (p.presence !== 'connected' || p.rtc !== 'connected');
      if (disconnect ? !nextEpoch : !sameEpoch) return state;
      // Presence updates cannot grant consent on somebody else's behalf.
      if (
        old &&
        (p.consent.state !== old.consent.state ||
          p.consent.expiresAt !== old.consent.expiresAt ||
          p.consent.noticeVersion !== old.consent.noticeVersion)
      )
        return state;
      if (!old && p.consent.state !== 'not_requested') return state;
      if (disconnect)
        session = {
          ...invalidate(session, event.consentEpoch, event.at),
          protectionState: 'awaiting_participants',
          callState:
            session.callState === 'active' ? 'reconnecting' : session.callState,
        };
      const consent =
        session.participants.find((item) => item.id === p.id)?.consent ??
        p.consent;
      session = {
        ...session,
        participants: upsert(session.participants, { ...p, consent }),
      };
      break;
    }
    case 'invite.updated':
      if (
        !sameEpoch ||
        event.invite.sessionId !== session.id ||
        (session.invite &&
          event.invite.id !== session.invite.id &&
          (session.participants.length !== 1 ||
            session.invite.state !== 'revoked' ||
            event.invite.state !== 'available')) ||
        (session.invite &&
          event.invite.id === session.invite.id &&
          session.invite.state !== 'available' &&
          event.invite.state === 'available')
      )
        return state;
      session = { ...session, invite: structuredClone(event.invite) };
      break;
    case 'device.updated': {
      const d = event.device;
      if (
        !sameEpoch ||
        !session.participants.some((p) => p.id === d.participantId) ||
        !Number.isFinite(d.input.normalizedLevel) ||
        d.input.normalizedLevel < 0 ||
        d.input.normalizedLevel > 1 ||
        (session.mode === 'ui_simulation' &&
          (d.input.source !== 'simulation' || d.output.source !== 'simulation'))
      )
        return state;
      session = {
        ...session,
        deviceChecks: {
          ...session.deviceChecks,
          [d.participantId]: structuredClone(d),
        },
      };
      break;
    }
    case 'consent.requested':
      if (
        !nextEpoch ||
        !event.noticeVersion ||
        event.expiresAt <= event.at ||
        !selectExactlyTwoConnected(session) ||
        ![
          'not_started',
          'awaiting_participants',
          'awaiting_consent',
          'stopped',
          'unavailable',
        ].includes(session.protectionState)
      )
        return state;
      session = {
        ...clearAnalysis(session),
        consentEpoch: event.consentEpoch,
        authorization: {
          epoch: event.consentEpoch,
          status: 'pending',
          noticeVersion: event.noticeVersion,
          requiredParticipantIds: session.participants.map((p) => p.id),
          updatedAt: event.at,
        },
        participants: session.participants.map((p) => ({
          ...p,
          consent: {
            participantId: p.id,
            state: 'pending',
            epoch: event.consentEpoch,
            noticeVersion: event.noticeVersion,
            updatedAt: event.at,
            expiresAt: event.expiresAt,
          },
        })),
        protectionState: 'awaiting_consent',
      };
      break;
    case 'consent.updated': {
      const c = event.consent;
      const p = session.participants.find((p) => p.id === c.participantId);
      const revoking = ['declined', 'withdrawn', 'expired'].includes(c.state);
      if (
        !p ||
        c.noticeVersion !== session.authorization.noticeVersion ||
        c.epoch !== event.consentEpoch ||
        (revoking ? !nextEpoch : !sameEpoch) ||
        (!revoking &&
          (c.state !== 'granted' ||
            p.consent.state !== 'pending' ||
            !c.expiresAt ||
            c.expiresAt <= event.at))
      )
        return state;
      if (
        revoking &&
        (c.state === 'withdrawn'
          ? p.consent.state !== 'granted'
          : !['pending', 'granted'].includes(p.consent.state))
      )
        return state;
      if (revoking)
        session = {
          ...invalidate(session, event.consentEpoch, event.at),
          protectionState: 'awaiting_consent',
        };
      const consent: ParticipantConsent = structuredClone(c);
      session = authorize(
        {
          ...session,
          participants: session.participants.map((p) =>
            p.id === c.participantId ? { ...p, consent } : p,
          ),
        },
        event.at,
      );
      break;
    }
    case 'call.updated': {
      const target = event.callState;
      const transitions: Record<LiveCallState, readonly LiveCallState[]> = {
        idle: ['joining', 'ready', 'active', 'failed'],
        joining: ['ready', 'active', 'reconnecting', 'failed'],
        ready: ['joining', 'active', 'failed'],
        active: ['reconnecting', 'failed'],
        reconnecting: ['active', 'failed'],
        ended: [],
        failed: [],
      };
      const invalidates =
        target === 'failed' ||
        (target === 'reconnecting' && session.callState === 'active');
      if (
        !transitions[session.callState].includes(target) ||
        (invalidates ? !nextEpoch : !sameEpoch) ||
        (target === 'active' && !selectExactlyTwoConnected(session))
      )
        return state;
      const result =
        target === 'failed'
          ? buildSessionResult({ ...session, callState: 'failed' }, event.at)
          : undefined;
      if (invalidates)
        session = {
          ...invalidate(session, event.consentEpoch, event.at),
          protectionState:
            target === 'failed' ? 'unavailable' : 'awaiting_participants',
        };
      session = {
        ...session,
        callState: target,
        startedAt:
          target === 'active'
            ? (session.startedAt ?? event.at)
            : session.startedAt,
      };
      if (target === 'failed')
        session = {
          ...session,
          endedAt: event.at,
          result,
          participants: session.participants.map((p) => ({
            ...p,
            presence: 'left',
            rtc: 'disconnected',
            leftAt: event.at,
          })),
        };
      break;
    }
    case 'call.ended':
      if (
        !nextEpoch ||
        !session.participants.some(
          (p) => p.id === event.participantId && p.presence !== 'left',
        )
      )
        return state;
      session = {
        ...invalidate(session, event.consentEpoch, event.at),
        callState: 'ended',
        protectionState: 'stopped',
        endedAt: event.at,
        result: buildSessionResult(session, event.at),
      };
      session.participants = session.participants.map((p) => ({
        ...p,
        presence: 'left',
        rtc: 'disconnected',
        leftAt: event.at,
      }));
      break;
    case 'protection.updated': {
      const target = event.protectionState;
      if (target === 'active') {
        if (!sameEpoch || !selectCanStartProtection(session, event.at))
          return state;
        session = {
          ...session,
          protectionState: 'active',
          protectionStartedAt: session.protectionStartedAt ?? event.at,
        };
      } else if (target === 'stopped') {
        if (!nextEpoch) return state;
        session = {
          ...invalidate(session, event.consentEpoch, event.at),
          protectionState: 'stopped',
        };
      } else if (target === 'starting') {
        if (!sameEpoch || !selectCanStartProtection(session, event.at))
          return state;
        session = { ...session, protectionState: target };
      } else if (
        ['awaiting_participants', 'awaiting_consent', 'unavailable'].includes(
          target,
        ) &&
        sameEpoch
      )
        session = { ...session, protectionState: target };
      else return state;
      break;
    }
    case 'service.health':
      if (!sameEpoch) return state;
      session = { ...session, health: event.health };
      break;
    case 'service.degraded':
      if (
        !sameEpoch ||
        ![
          'active',
          'caution',
          'warning',
          'critical',
          'degraded',
          'withdrawing',
        ].includes(session.protectionState)
      )
        return state;
      session = {
        ...session,
        health: 'degraded',
        protectionState: 'degraded',
        degradation: structuredClone(event.degradation),
        degradationHistory: [
          ...session.degradationHistory,
          structuredClone(event.degradation),
        ],
        stages: session.stages.map((s) =>
          event.degradation.affectedStages.includes(s.id)
            ? { ...s, status: 'degraded' }
            : s,
        ),
      };
      break;
    case 'service.restored':
      if (!sameEpoch || session.protectionState !== 'degraded') return state;
      // Health recovery is not proof of resumed protection; obtain new consent.
      session = {
        ...session,
        health: 'ready',
        degradation: undefined,
        protectionState: 'unavailable',
      };
      break;
    default: {
      if (
        !sameEpoch ||
        session.callState !== 'active' ||
        session.authorization.status !== 'authorized' ||
        !selectBothConsented(session, event.at) ||
        !selectExactlyTwoConnected(session) ||
        ![
          'active',
          'caution',
          'warning',
          'critical',
          'degraded',
          'withdrawing',
        ].includes(session.protectionState)
      )
        return state;
      const next = applyLiveAnalysisEvent(session, event);
      if (!next) return state;
      session = next;
    }
  }
  return reconcile(
    {
      ...session,
      consentEpoch: event.consentEpoch,
      stateVersion: event.stateVersion,
      appliedEventIds: [...state.appliedEventIds, event.eventId],
    },
    event.at,
  );
}
