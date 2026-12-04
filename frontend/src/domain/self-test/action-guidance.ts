import type { Observation, SelfTestRun } from './run';
import {
  isObservationSupported,
  selectActivePolicy,
  selectHistoricalPolicy,
  selectValidatedEvidence,
} from './selectors';

const actionCodes = [
  'OPEN_LINK',
  'INSTALL_APP',
  'SHARE_SCREEN',
  'TRANSFER',
  'DEPOSIT_OR_ADVANCE',
] as const;
type ExternalAction = (typeof actionCodes)[number];

function selectedPolicy(run: SelfTestRun) {
  return ['completed', 'stopped', 'failed'].includes(run.status)
    ? selectHistoricalPolicy(run)
    : selectActivePolicy(run);
}

function directCallerEvidence(run: SelfTestRun, observation: Observation) {
  if (!isObservationSupported(run, observation) || observation.uncertaintyVi)
    return [];
  const evidence = selectValidatedEvidence(run).filter((item) =>
    observation.evidenceIds.includes(item.id),
  );
  return evidence.length &&
    evidence.every(
      (item) =>
        item.assertionType === 'direct' &&
        run.transcript.find((utterance) => utterance.id === item.utteranceId)
          ?.speakerId === 'REMOTE_PARTICIPANT',
    )
    ? evidence
    : [];
}

/** Presentation of current call evidence only; never infers actual app use or raises severity. */
export function selectActionGuidance(run: SelfTestRun) {
  const policy = selectedPolicy(run);
  if (!policy || policy.level === 'info') return undefined;
  const actions = run.observations.flatMap((observation) => {
    if (
      !policy.observationIds.includes(observation.id) ||
      !actionCodes.includes(observation.code as ExternalAction)
    )
      return [];
    return directCallerEvidence(run, observation).map((evidence) => ({
      code: observation.code as ExternalAction,
      quote: evidence.quote,
      utteranceId: evidence.utteranceId,
    }));
  });
  const unique = [
    ...new Map(actions.map((action) => [action.code, action])).values(),
  ].slice(0, 2);
  return unique.length ? { policy, actions: unique } : undefined;
}

export function selectObservationTone(
  run: SelfTestRun,
  observation: Observation,
) {
  if (!isObservationSupported(run, observation)) return 'neutral';
  const evidence = selectValidatedEvidence(run).filter((item) =>
    observation.evidenceIds.includes(item.id),
  );
  if (
    evidence.length &&
    evidence.every((item) => item.assertionType === 'negated')
  )
    return 'safe';
  const policy = selectedPolicy(run);
  return policy &&
    policy.level !== 'info' &&
    policy.observationIds.includes(observation.id) &&
    directCallerEvidence(run, observation).length
    ? policy.level
    : 'neutral';
}
