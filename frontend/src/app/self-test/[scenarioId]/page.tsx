import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { SelfTestWorkspace } from '@/components/self-test/self-test-workspace';
import { ScenarioDisclosure } from '@/components/self-test/scenario-disclosure';
import { RunUnavailable } from '@/components/self-test/run-unavailable';
import { requireFeature } from '@/infrastructure/config/require-feature';
import { featureFlags } from '@/infrastructure/config/env';
import { selfTestService } from '@/infrastructure/self-test/self-test-service';
import { getBackendRun } from '@/infrastructure/self-test/backend-service';
import { vi } from '@/i18n/vi';

export const dynamicParams = false;
export async function generateMetadata({
  params,
  searchParams,
}: PageProps<'/self-test/[scenarioId]'>): Promise<Metadata> {
  const { scenarioId } = await params;
  const scenario = await selfTestService.getScenario(scenarioId);
  if (!scenario?.enabled) {
    return { title: vi.disclosure.title };
  }
  const { run: runId } = await searchParams;
  const inRun = typeof runId === 'string' && z.uuid().safeParse(runId).success;
  const title = inRun
    ? `${scenario.titleVi} — ${vi.workspace.title}`
    : scenario.titleVi;
  return {
    title,
    description: scenario.summaryVi,
    openGraph: {
      title: `${title} · ${vi.app.name}`,
      description: scenario.summaryVi,
    },
  };
}
export async function generateStaticParams() {
  if (!featureFlags.selfTest) return [];
  return (await selfTestService.listScenarios())
    .filter((scenario) => scenario.enabled)
    .map((scenario) => ({ scenarioId: scenario.id }));
}
export default async function ScenarioEntry({
  params,
  searchParams,
}: PageProps<'/self-test/[scenarioId]'>) {
  requireFeature('selfTest');
  const { scenarioId } = await params;
  const scenario = await selfTestService.getScenario(scenarioId);
  if (!scenario?.enabled) notFound();
  const { run: runId } = await searchParams;
  if (runId !== undefined) {
    if (typeof runId !== 'string' || !z.uuid().safeParse(runId).success)
      return (
        <RunUnavailable
          scenarioId={scenarioId}
          scenarioTitle={scenario.titleVi}
        />
      );
    const real = scenario.executionModes.includes('replay_real_pipeline');
    const run = real
      ? await getBackendRun(runId)
      : await selfTestService.getRun(runId);
    if (
      !run ||
      run.scenarioId !== scenarioId ||
      !scenario.executionModes.includes(run.mode)
    )
      return (
        <RunUnavailable
          scenarioId={scenarioId}
          scenarioTitle={scenario.titleVi}
        />
      );
    const nextScenario = scenario.recommendedNextScenarioId
      ? await selfTestService.getScenario(scenario.recommendedNextScenarioId)
      : null;
    return (
      <SelfTestWorkspace
        key={scenarioId}
        scenario={scenario}
        initialRun={run}
        nextScenario={nextScenario}
      />
    );
  }
  const preview = await selfTestService.getFixturePreview(scenarioId);
  if (!preview) notFound();
  return <ScenarioDisclosure scenario={scenario} preview={preview} />;
}
