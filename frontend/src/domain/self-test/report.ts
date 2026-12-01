import type { PipelineStage } from '@/domain/shared/status';
import { pipelineStages } from '@/domain/shared/status';
import type { SelfTestRun } from './run';
import {
  isPolicySupported,
  selectValidatedEvidence,
  selectValidatedObservations,
} from './selectors';

export type ReportStatus = 'completed' | 'partial' | 'not_tested' | 'degraded';
export type CapabilityId =
  'context' | 'assertions' | 'evidence' | 'policy' | 'user_control';
export interface CapabilityResult {
  id: CapabilityId;
  status: ReportStatus;
}
export function selectCapabilityReport(run: SelfTestRun): CapabilityResult[] {
  const final = run.transcript.filter(
    (item) => item.isFinal && !item.retractedAt,
  );
  const evidence = selectValidatedEvidence(run);
  const observations = selectValidatedObservations(run);
  const hasPolicy = run.policyDecisions.some(
    (item) => isPolicySupported(run, item) && item.observationIds.length > 0,
  );
  function status(
    stages: PipelineStage[],
    proof: boolean,
    someProof: boolean,
  ): ReportStatus {
    if (
      stages.some(
        (id) =>
          run.stages.some(
            (item) =>
              item.id === id && ['degraded', 'failed'].includes(item.status),
          ) || run.degradation?.affectedStages.includes(id),
      )
    )
      return 'degraded';
    const complete = stages.every(
      (id) => run.stages.find((item) => item.id === id)?.status === 'complete',
    );
    if (proof && complete) return 'completed';
    return someProof ||
      stages.some((id) =>
        run.stages.some((item) => item.id === id && item.status !== 'waiting'),
      )
      ? 'partial'
      : 'not_tested';
  }
  const assertions = new Set(evidence.map((item) => item.assertionType));
  return [
    {
      id: 'context',
      status: status(
        run.mode === 'replay_real_pipeline' &&
          run.stages.some(
            (s) => s.id === 'speech_to_text' && s.status === 'skipped',
          )
          ? ['semantic_analysis']
          : ['speech_to_text', 'semantic_analysis'],
        final.length >= 2,
        final.length > 0,
      ),
    },
    {
      id: 'assertions',
      status: status(
        ['semantic_analysis', 'evidence_validation'],
        assertions.has('direct') &&
          (assertions.has('negated') || assertions.has('reported')),
        assertions.size > 0,
      ),
    },
    {
      id: 'evidence',
      status: status(
        ['evidence_validation'],
        evidence.length > 0 && observations.length > 0,
        run.evidence.length > 0,
      ),
    },
    {
      id: 'policy',
      status: status(
        ['policy_evaluation'],
        hasPolicy,
        run.policyDecisions.length > 0,
      ),
    },
    {
      id: 'user_control',
      status: (run.userDecisions?.length ?? 0) > 0 ? 'completed' : 'not_tested',
    },
  ];
}
export function selectReportPipeline(run: SelfTestRun) {
  const capabilities = selectCapabilityReport(run);
  const find = (id: CapabilityId) =>
    capabilities.find((item) => item.id === id)!.status;
  return [
    { id: 'conversation' as const, status: find('context') },
    { id: 'evidence' as const, status: find('evidence') },
    { id: 'policy' as const, status: find('policy') },
    { id: 'decision' as const, status: find('user_control') },
  ];
}
export function selectIsPartialReport(run: SelfTestRun) {
  const covered = (id: PipelineStage) => {
    const status = run.stages.find((stage) => stage.id === id)?.status;
    return (
      status === 'complete' ||
      (run.mode === 'replay_real_pipeline' &&
        status === 'skipped' &&
        (id === 'audio_ingestion' || id === 'speech_to_text'))
    );
  };
  return (
    run.status !== 'completed' ||
    !!run.degradation ||
    !pipelineStages.every(covered)
  );
}
export function selectDegradationHistory(run: SelfTestRun) {
  return (
    run.degradationHistory ??
    (run.degradation
      ? [{ at: run.startedAt ?? '', info: run.degradation }]
      : [])
  );
}
