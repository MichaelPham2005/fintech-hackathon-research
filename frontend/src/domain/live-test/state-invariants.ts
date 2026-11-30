import {
  isEvidenceGrounded,
  isObservationSupported,
  isPolicySupported,
} from '@/domain/shared/analysis-selectors';
import {
  buildCurrentAnalysisResult,
  selectBothConsented,
  selectDevicesReady,
  selectExactlyTwoConnected,
} from './selectors';
import type { LiveSession } from './session';

export function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((old) => old.id === item.id)
    ? items.map((old) => (old.id === item.id ? structuredClone(item) : old))
    : [...items, structuredClone(item)];
}
export function clearAnalysis(session: LiveSession): LiveSession {
  return {
    ...session,
    transcript: [],
    evidence: [],
    observations: [],
    policyDecisions: [],
    stages: session.stages.map((s) => ({
      id: s.id,
      labelVi: s.labelVi,
      status: 'waiting',
    })),
    degradation: undefined,
  };
}
export function invalidate(
  session: LiveSession,
  epoch: number,
  at: string,
): LiveSession {
  return {
    ...clearAnalysis(session),
    analysisHistory:
      session.transcript.length ||
      session.stages.some((s) => s.status !== 'waiting')
        ? [
            ...session.analysisHistory,
            {
              epoch: session.consentEpoch,
              result: buildCurrentAnalysisResult(session, at),
            },
          ]
        : session.analysisHistory,
    consentEpoch: epoch,
    authorization: {
      ...session.authorization,
      epoch,
      status: 'withdrawn',
      updatedAt: at,
    },
    participants: session.participants.map((p) => ({
      ...p,
      consent: {
        ...p.consent,
        state: p.consent.state === 'granted' ? 'expired' : p.consent.state,
        epoch,
        updatedAt: at,
      },
    })),
  };
}
export function authorize(session: LiveSession, at: string): LiveSession {
  const consents = session.participants.map((p) => p.consent);
  const status = consents.some((c) => c.state === 'declined')
    ? 'denied'
    : consents.some((c) => c.state === 'withdrawn')
      ? 'withdrawn'
      : consents.some((c) => c.state === 'expired')
        ? 'expired'
        : selectBothConsented(session, at)
          ? 'authorized'
          : 'pending';
  return {
    ...session,
    authorization: { ...session.authorization, status, updatedAt: at },
  };
}
export function reconcile(session: LiveSession, at: string): LiveSession {
  let next = {
    ...session,
    evidence: session.evidence.map((e) =>
      e.status === 'validated' && !isEvidenceGrounded(session, e)
        ? { ...e, status: 'retracted' as const }
        : e,
    ),
  };
  next = {
    ...next,
    observations: next.observations.map((o) =>
      o.status === 'validated' && !isObservationSupported(next, o)
        ? { ...o, status: 'retracted' as const, updatedAt: at }
        : o,
    ),
  };
  if (
    ['active', 'caution', 'warning', 'critical', 'withdrawing'].includes(
      next.protectionState,
    )
  ) {
    if (
      next.degradation ||
      !selectDevicesReady(next) ||
      next.health !== 'ready' ||
      next.stages.some((s) => ['failed', 'degraded'].includes(s.status))
    )
      return { ...next, protectionState: 'degraded' };
    const policy = next.policyDecisions.at(-1);
    next = {
      ...next,
      protectionState: policy
        ? isPolicySupported(next, policy)
          ? policy.level === 'info'
            ? 'active'
            : policy.level
          : 'withdrawing'
        : 'active',
    };
  }
  return next;
}
export function isLiveSnapshotValid(session: LiveSession, at: string): boolean {
  const ids = session.participants.map((p) => p.id);
  if (
    ids.length > 2 ||
    new Set(ids).size !== ids.length ||
    session.authorization.epoch !== session.consentEpoch ||
    session.participants.some(
      (p) =>
        p.consent.participantId !== p.id ||
        p.consent.epoch !== session.consentEpoch,
    ) ||
    session.participants.filter((p) => p.role === 'creator').length !== 1 ||
    session.participants.filter((p) => p.role === 'guest').length > 1
  )
    return false;
  if (session.transcript.some((u) => u.runId !== session.id)) return false;
  if (
    ['active', 'caution', 'warning', 'critical'].includes(
      session.protectionState,
    ) &&
    (session.callState !== 'active' ||
      !selectExactlyTwoConnected(session) ||
      session.authorization.status !== 'authorized' ||
      !selectBothConsented(session, at))
  )
    return false;
  if (
    ['ended', 'failed'].includes(session.callState) &&
    session.participants.some(
      (p) => p.presence !== 'left' || p.rtc !== 'disconnected',
    )
  )
    return false;
  return true;
}
