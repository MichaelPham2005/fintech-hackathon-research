export type ServiceHealth = 'unknown' | 'ready' | 'degraded' | 'unavailable';
export type ExecutionMode =
  'ui_simulation' | 'replay_real_pipeline' | 'live_pipeline';
export const pipelineStages = [
  'audio_ingestion',
  'speech_to_text',
  'semantic_analysis',
  'evidence_validation',
  'policy_evaluation',
] as const;
export type PipelineStage = (typeof pipelineStages)[number];
export type PipelineVerification = {
  source: 'backend';
  stages: Record<
    PipelineStage,
    'waiting' | 'active' | 'complete' | 'degraded' | 'failed' | 'skipped'
  >;
};
export type ExecutionDescriptor = {
  mode: ExecutionMode;
  verification?: PipelineVerification;
};

// Infrastructure must populate verification from actual processing events, never a mode flag or health check.
export function isPipelineVerified(
  verification: PipelineVerification | undefined,
): boolean {
  return (
    verification?.source === 'backend' &&
    pipelineStages.every((stage) => verification.stages[stage] === 'complete')
  );
}
