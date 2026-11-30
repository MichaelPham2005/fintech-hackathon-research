import type { Metadata } from 'next';
import { ScenarioLab } from '@/components/self-test/scenario-lab';
import { requireFeature } from '@/infrastructure/config/require-feature';
import { serviceHealth } from '@/infrastructure/config/service-health';
import { loadScenarioCatalogue } from '@/infrastructure/self-test/scenario-service';
import { vi } from '@/i18n/vi';
export const metadata: Metadata = {
  title: vi.lab.title,
  description: vi.lab.subtitle,
};
export default async function SelfTestEntry() {
  requireFeature('selfTest');
  const catalogue = await loadScenarioCatalogue();
  return <ScenarioLab {...catalogue} health={serviceHealth.selfTest} />;
}
