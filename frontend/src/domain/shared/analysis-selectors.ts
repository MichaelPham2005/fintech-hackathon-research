import type {
  AnalysisSnapshot,
  EvidenceReference,
  Observation,
  PolicyDecision,
} from './analysis';

export function isEvidenceGrounded(
  run: AnalysisSnapshot,
  evidence: EvidenceReference,
): boolean {
  const utterance = run.transcript.find(
    (item) => item.id === evidence.utteranceId,
  );
  return (
    evidence.source === 'current_run' &&
    evidence.quote.length > 0 &&
    !!utterance &&
    utterance.runId === run.id &&
    utterance.isFinal &&
    !utterance.retractedAt &&
    utterance.text.includes(evidence.quote) &&
    (utterance.assertionType === evidence.assertionType ||
      (run.mode === 'replay_real_pipeline' &&
        !!utterance.assertionClauses?.some(
          (clause) =>
            clause.assertionType === evidence.assertionType &&
            clause.start >= 0 &&
            clause.end <= utterance.text.length &&
            utterance.text.slice(clause.start, clause.end) === evidence.quote,
        )))
  );
}
export function selectValidatedEvidence(
  run: AnalysisSnapshot,
): EvidenceReference[] {
  return run.evidence.filter(
    (evidence) =>
      evidence.status === 'validated' && isEvidenceGrounded(run, evidence),
  );
}
export function isObservationSupported(
  run: AnalysisSnapshot,
  observation: Observation,
): boolean {
  const ids = new Set(selectValidatedEvidence(run).map((item) => item.id));
  return (
    observation.status === 'validated' &&
    observation.evidenceIds.length > 0 &&
    observation.evidenceIds.every((id) => ids.has(id))
  );
}
export function selectValidatedObservations(
  run: AnalysisSnapshot,
): Observation[] {
  return run.observations.filter((observation) =>
    isObservationSupported(run, observation),
  );
}
export function isPolicySupported(
  run: AnalysisSnapshot,
  policy: PolicyDecision,
): boolean {
  const observations = policy.observationIds.map((id) =>
    run.observations.find((item) => item.id === id),
  );
  if (observations.some((item) => !item || !isObservationSupported(run, item)))
    return false;
  if (policy.level === 'info') return true;
  if (observations.length === 0) return false;
  if (policy.level === 'caution') return true;
  const evidence = selectValidatedEvidence(run);
  return observations.every((observation) =>
    observation!.evidenceIds.every(
      (id) =>
        evidence.find((item) => item.id === id)?.assertionType === 'direct',
    ),
  );
}
