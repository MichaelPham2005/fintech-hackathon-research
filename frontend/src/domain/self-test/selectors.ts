import {
  isPolicySupported,
  selectValidatedEvidence,
  selectValidatedObservations,
} from '@/domain/shared/analysis-selectors';
export {
  isEvidenceGrounded,
  isObservationSupported,
  isPolicySupported,
  selectValidatedEvidence,
  selectValidatedObservations,
} from '@/domain/shared/analysis-selectors';
import type { PolicyDecision, SelfTestRun } from './run';

export function selectIsDegraded(run: SelfTestRun): boolean {
  return (
    !!run.degradation ||
    run.status === 'degraded' ||
    selectDegradedStages(run).length > 0
  );
}
export function selectLatestPolicy(
  run: SelfTestRun,
): PolicyDecision | undefined {
  return run.policyDecisions.at(-1);
}
/** A completed call retains its latest supported assessment, not active protection. */
export function selectHistoricalPolicy(
  run: SelfTestRun,
): PolicyDecision | undefined {
  const latest = selectLatestPolicy(run);
  return latest && isPolicySupported(run, latest) ? latest : undefined;
}

export function selectHistoricalFindings(run: SelfTestRun) {
  const policy = selectHistoricalPolicy(run);
  const observations = selectValidatedObservations(run).filter((item) =>
    policy?.observationIds.includes(item.id),
  );
  const evidenceIds = new Set(observations.flatMap((item) => item.evidenceIds));
  const grouped = new Map<
    string,
    { quote: string; utteranceId: string; labels: string[] }
  >();
  for (const evidence of selectValidatedEvidence(run).filter((item) =>
    evidenceIds.has(item.id),
  )) {
    const key = JSON.stringify([evidence.utteranceId, evidence.quote]);
    const labels = observations
      .filter((item) => item.evidenceIds.includes(evidence.id))
      .map((item) => item.labelVi);
    const previous = grouped.get(key);
    grouped.set(key, {
      quote: evidence.quote,
      utteranceId: evidence.utteranceId,
      labels: [...new Set([...(previous?.labels ?? []), ...labels])],
    });
  }
  return { policy, observations, evidence: [...grouped.values()] };
}
export function selectDegradedStages(run: SelfTestRun) {
  return run.stages.filter(
    (stage) => stage.status === 'degraded' || stage.status === 'failed',
  );
}
export function selectActivePolicy(
  run: SelfTestRun,
): PolicyDecision | undefined {
  if (
    !!run.protectionStoppedAt ||
    ['ready', 'idle', 'stopped', 'failed', 'completed'].includes(run.status)
  )
    return undefined;
  const latest = selectLatestPolicy(run);
  if (!latest || !isPolicySupported(run, latest)) return undefined;
  if (selectIsDegraded(run) && latest.level === 'info') return undefined;
  return latest;
}
export function selectCurrentRiskLevel(run: SelfTestRun) {
  return selectActivePolicy(run)?.level;
}
export function selectCanPause(run: SelfTestRun): boolean {
  return ['playing', 'processing', 'degraded'].includes(run.status);
}

export function selectPolicyFindings(run: SelfTestRun) {
  const policy = selectActivePolicy(run);
  const observations = selectValidatedObservations(run).filter((item) =>
    policy?.observationIds.includes(item.id),
  );
  const evidenceIds = new Set(observations.flatMap((item) => item.evidenceIds));
  return {
    policy,
    observations,
    evidence: selectValidatedEvidence(run).filter((item) =>
      evidenceIds.has(item.id),
    ),
  };
}

export function selectCanContinueProtection(run: SelfTestRun) {
  return (
    !run.protectionStoppedAt &&
    ['playing', 'paused', 'processing', 'degraded'].includes(run.status)
  );
}
export function selectCanResume(run: SelfTestRun): boolean {
  return run.status === 'paused';
}
export function selectCompletedStages(run: SelfTestRun) {
  return run.stages.filter((stage) => stage.status === 'complete');
}

export function selectTranscriptProgressMs(run: SelfTestRun): number {
  return Math.max(
    0,
    ...run.transcript.map((item) => item.endedAtMs ?? item.startedAtMs),
  );
}

export function selectUtteranceFindings(
  run: SelfTestRun,
  utteranceId?: string,
) {
  const evidence = run.evidence.filter(
    (item) => !utteranceId || item.utteranceId === utteranceId,
  );
  const ids = new Set(evidence.map((item) => item.id));
  return {
    evidence,
    observations: run.observations.filter((item) =>
      item.evidenceIds.some((id) => ids.has(id)),
    ),
  };
}
