import { EmptyState } from '@/components/feedback/empty-state';
import { requireFeature } from '@/infrastructure/config/require-feature';
import { vi } from '@/i18n/vi';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
export default function DemoEntry() {
  requireFeature('demoStage');
  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: vi.navigation.home, href: '/' },
          { label: vi.navigation.demoStage },
        ]}
      />
      <EmptyState {...vi.pages.demoStage} />
    </div>
  );
}
