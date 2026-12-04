import {
  isPolicySupported,
  selectValidatedEvidence,
} from '@/domain/shared/analysis-selectors';
import type {
  DeviceCheckState,
  LiveSession,
  LiveSessionResult,
} from './session';
import { pipelineStages } from '@/domain/shared/status';

export function selectExactlyTwoConnected(session: LiveSession): boolean {
  return (
    session.participants.length === 2 &&
    session.participants.every(
      (p) => p.presence === 'connected' && p.rtc === 'connected',
    )
  );
}
export function selectDeviceReady(device?: DeviceCheckState): boolean {
  return (
    !!device &&
    device.readiness === 'ready' &&
    device.permission === 'granted' &&
    ['ready', 'muted'].includes(device.microphone) &&
    device.input.status === 'detected' &&
    device.output.status === 'confirmed' &&
    device.browser !== 'unsupported' &&
    device.secureContext !== false &&
    device.network !== 'offline' &&
    device.hasSelectedInput !== false
  );
}
export function selectDevicesReady(session: LiveSession): boolean {
  return (
    session.participants.length === 2 &&
    session.participants.every((p) =>
      selectDeviceReady(session.deviceChecks[p.id]),
    )
  );
}
export function selectReadyParticipantCount(session: LiveSession): number {
  return session.participants.filter(
    (participant) =>
      participant.presence === 'connected' &&
      selectDeviceReady(session.deviceChecks[participant.id]),
  ).length;
}
export function selectBothConsented(session: LiveSession, at: string): boolean {
  const required = session.authorization.requiredParticipantIds;
  return (
    session.participants.length === 2 &&
    required.length === 2 &&
    new Set(required).size === 2 &&
    session.participants.every(
      (p) =>
        required.includes(p.id) &&
        p.consent.state === 'granted' &&
        p.consent.epoch === session.consentEpoch &&
        p.consent.noticeVersion === session.authorization.noticeVersion &&
        !!p.consent.expiresAt &&
        p.consent.expiresAt > at,
    )
  );
}
export function selectCanStartProtection(
  session: LiveSession,
  at: string,
): boolean {
  return (
    session.callState === 'active' &&
    selectExactlyTwoConnected(session) &&
    selectDevicesReady(session) &&
    session.authorization.status === 'authorized' &&
    session.authorization.epoch === session.consentEpoch &&
    selectBothConsented(session, at) &&
    session.health === 'ready' &&
    !session.degradation &&
    !session.stages.some((s) => ['failed', 'degraded'].includes(s.status)) &&
    [
      'not_started',
      'awaiting_participants',
      'awaiting_consent',
      'awaiting_authorization',
      'stopped',
      'starting',
    ].includes(session.protectionState)
  );
}
export function selectCallActiveWithoutProtection(
  session: LiveSession,
): boolean {
  return (
    session.callState === 'active' && session.protectionState === 'stopped'
  );
}
export function selectDegradedAiWithActiveCall(session: LiveSession): boolean {
  return (
    session.callState === 'active' &&
    (session.protectionState === 'degraded' ||
      !!session.degradation ||
      session.stages.some((s) => ['degraded', 'failed'].includes(s.status)))
  );
}
export function selectResultAvailable(session: LiveSession): boolean {
  return ['ended', 'failed'].includes(session.callState) && !!session.result;
}
export function selectLiveActivePolicy(session: LiveSession, at: string) {
  if (
    !['active', 'caution', 'warning', 'critical'].includes(
      session.protectionState,
    ) ||
    session.degradation ||
    session.health !== 'ready' ||
    !selectBothConsented(session, at) ||
    !selectExactlyTwoConnected(session)
  )
    return undefined;
  const latest = session.policyDecisions.at(-1);
  return latest && isPolicySupported(session, latest) ? latest : undefined;
}
export function buildCurrentAnalysisResult(
  session: LiveSession,
  endedAt: string,
): LiveSessionResult {
  const completedStages = session.stages
    .filter((s) => s.status === 'complete')
    .map((s) => s.id);
  const degradedStages = session.stages
    .filter((s) => ['degraded', 'failed'].includes(s.status))
    .map((s) => s.id);
  return {
    sessionId: session.id,
    mode: session.mode,
    outcome: session.callState === 'failed' ? 'failed' : 'ended',
    report:
      pipelineStages.every((id) => completedStages.includes(id)) &&
      !session.degradation &&
      degradedStages.length === 0
        ? 'complete'
        : 'partial',
    completedStages,
    degradedStages,
    transcriptCount: session.transcript.filter((u) => !u.retractedAt).length,
    validatedEvidenceCount: selectValidatedEvidence(session).length,
    supportedPolicyIds: session.policyDecisions
      .filter((p) => isPolicySupported(session, p))
      .map((p) => p.id),
    protectionWasStarted: !!session.protectionStartedAt,
    degradationHistory: structuredClone(session.degradationHistory),
    endedAt,
  };
}

export function buildSessionResult(
  session: LiveSession,
  endedAt: string,
): LiveSessionResult {
  const current = buildCurrentAnalysisResult(session, endedAt);
  const reports = [
    ...session.analysisHistory.map((item) => item.result),
    current,
  ];
  const degradedStages = [...new Set(reports.flatMap((r) => r.degradedStages))];
  const completedStages = [
    ...new Set(reports.flatMap((r) => r.completedStages)),
  ].filter((id) => !degradedStages.includes(id));
  return {
    ...current,
    completedStages,
    degradedStages,
    report:
      reports.some((r) => r.report === 'complete') &&
      degradedStages.length === 0 &&
      session.degradationHistory.length === 0
        ? 'complete'
        : 'partial',
    transcriptCount: reports.reduce((count, r) => count + r.transcriptCount, 0),
    validatedEvidenceCount: reports.reduce(
      (count, r) => count + r.validatedEvidenceCount,
      0,
    ),
    supportedPolicyIds: [
      ...new Set(reports.flatMap((r) => r.supportedPolicyIds)),
    ],
  };
}
