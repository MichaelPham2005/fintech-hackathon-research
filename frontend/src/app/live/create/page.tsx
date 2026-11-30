import type { Metadata } from 'next';
import { LiveCreateFlow } from '@/components/live-test/live-create-flow';
import { requireFeature } from '@/infrastructure/config/require-feature';
import { vi } from '@/i18n/vi';
export const metadata: Metadata = {
  title: vi.liveCreate.createTitle,
  description: vi.liveCreate.description,
};
export default function LiveCreate() {
  requireFeature('liveTest');
  return <LiveCreateFlow />;
}
