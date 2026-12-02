import { expect, it } from 'vitest';
import { scenarioState } from './self-test/fixtures';
import {
  selectActivePolicy,
  selectHistoricalPolicy,
  selectHistoricalFindings,
} from '@/domain/self-test/selectors';
import { selectExecutionFacts } from '@/domain/self-test/execution-facts';

it('retains a supported historical warning after completion, without active protection', async () => {
  const { run } = await scenarioState('police-impersonation', 77000);
  const completed = { ...run, status: 'completed' as const };
  expect(selectHistoricalPolicy(completed)?.level).toBe('critical');
  expect(selectActivePolicy(completed)).toBeUndefined();
});

it('retains a warning during interruption but cannot resurrect retracted evidence', async () => {
  const { run } = await scenarioState('police-impersonation', 77000);
  const interrupted = {
    ...run,
    status: 'degraded' as const,
    degradation: {
      code: 'TIMEOUT',
      messageVi: 'Timeout',
      userImpactVi: 'Incomplete',
      affectedStages: ['semantic_analysis' as const],
      canRetry: true,
    },
  };
  expect(selectActivePolicy(interrupted)?.level).toBe('critical');
  expect(
    selectHistoricalPolicy({
      ...interrupted,
      evidence: run.evidence.map((e) => ({
        ...e,
        status: 'retracted' as const,
      })),
    }),
  ).toBeUndefined();
});

it('does not search backwards past a newer unsupported decision', async () => {
  const { run } = await scenarioState('police-impersonation', 77000);
  const latest = run.policyDecisions.at(-1)!;
  expect(
    selectHistoricalPolicy({
      ...run,
      policyDecisions: [
        ...run.policyDecisions,
        { ...latest, id: 'later', observationIds: ['missing'] },
      ],
    }),
  ).toBeUndefined();
});

it('groups repeated quotations while retaining their linked signal labels', async () => {
  const { run } = await scenarioState('police-impersonation', 77000);
  const { evidence } = selectHistoricalFindings(run);
  expect(
    new Set(evidence.map((e) => JSON.stringify([e.utteranceId, e.quote]))).size,
  ).toBe(evidence.length);
  expect(evidence.length).toBeGreaterThan(0);
});

it('requires backend successful execution facts, and distinguishes text analysis from speech', async () => {
  const { run } = await scenarioState('police-impersonation', 77000);
  const real = {
    ...run,
    mode: 'replay_real_pipeline' as const,
    stages: run.stages.map((s) => ({
      ...s,
      status:
        s.id === 'speech_to_text'
          ? ('skipped' as const)
          : ('complete' as const),
    })),
    technicalProof: {
      source: 'backend' as const,
      semanticModelLabel: 'Gemini',
      usedPrecomputedVerdict: false,
    },
  };
  expect(selectExecutionFacts(real)).toEqual({
    semanticSucceeded: true,
    speechSucceeded: false,
  });
  expect(
    selectExecutionFacts({
      ...real,
      stages: real.stages.map((s) => ({ ...s, status: 'failed' as const })),
    }).semanticSucceeded,
  ).toBe(false);
  expect(
    selectExecutionFacts({ ...real, mode: 'ui_simulation' }).semanticSucceeded,
  ).toBe(false);
});
