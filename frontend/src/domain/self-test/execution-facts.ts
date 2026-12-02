import type { SelfTestRun } from './run';

/** Backend evidence of processing, independent of full audio-pipeline verification. */
export function selectExecutionFacts(run: SelfTestRun) {
  const proof =
    run.mode !== 'ui_simulation' && run.technicalProof?.source === 'backend'
      ? run.technicalProof
      : undefined;
  const completed = (id: string) =>
    run.stages.some((s) => s.id === id && s.status === 'complete');
  return {
    semanticSucceeded:
      !!proof?.semanticModelLabel &&
      proof.usedPrecomputedVerdict === false &&
      completed('semantic_analysis'),
    speechSucceeded:
      !!proof?.speechToTextProviderLabel && completed('speech_to_text'),
  };
}
