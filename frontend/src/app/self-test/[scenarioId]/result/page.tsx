import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { SelfTestResult } from '@/components/self-test/self-test-result';
import { selfTestService } from '@/infrastructure/self-test/self-test-service';
import { getBackendRun } from '@/infrastructure/self-test/backend-service';
import { requireFeature } from '@/infrastructure/config/require-feature';
import { featureFlags } from '@/infrastructure/config/env';
import { vi } from '@/i18n/vi';
export const dynamicParams = false;
export async function generateMetadata({
  params,
}: PageProps<'/self-test/[scenarioId]/result'>): Promise<Metadata> {
  const { scenarioId } = await params;
  const scenario = await selfTestService.getScenario(scenarioId);
  if (!scenario?.enabled) {
    return { title: vi.result.title };
  }
  const title = `${vi.result.title}: ${scenario.titleVi}`;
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
    .filter((item) => item.enabled)
    .map((item) => ({ scenarioId: item.id }));
}
export default async function ResultEntry({
  params,
  searchParams,
}: PageProps<'/self-test/[scenarioId]/result'>) {
  requireFeature('selfTest');
  const { scenarioId } = await params;
  const scenario = await selfTestService.getScenario(scenarioId);
  if (!scenario?.enabled) notFound();
  const { run } = await searchParams;
  const runId =
    typeof run === 'string' && z.uuid().safeParse(run).success ? run : null;
  const candidate = runId
    ? scenario.executionModes.includes('replay_real_pipeline')
      ? await getBackendRun(runId)
      : await selfTestService.getRun(runId)
    : null;
  const initialRun = candidate?.scenarioId === scenarioId ? candidate : null;
  const nextId = scenario.recommendedNextScenarioId;
  const nextScenario = nextId
    ? await selfTestService.getScenario(nextId)
    : null;
  return (
    <SelfTestResult
      runId={runId}
      scenario={scenario}
      nextScenario={nextScenario}
      initialRun={initialRun}
      liveEnabled={featureFlags.liveTest}
    />
  );
}
