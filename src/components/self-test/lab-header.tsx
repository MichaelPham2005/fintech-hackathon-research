import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { ServiceHealthBadge } from '@/components/feedback/service-health-badge';
import type { ServiceHealth } from '@/domain/shared/status';
import { vi } from '@/i18n/vi';

export function LabHeader({ health = 'unknown' }: { health?: ServiceHealth }) {
  return (
    <div>
      <div className="mb-4">
        <Breadcrumbs
          items={[
            { label: vi.navigation.home, href: '/' },
            { label: vi.navigation.selfTest },
          ]}
        />
      </div>
      <h1 className="text-display font-bold tracking-tight md:text-[2.75rem] md:leading-tight">
        {vi.lab.title}
      </h1>
      <p className="mt-4 max-w-3xl text-body leading-relaxed text-muted-foreground">
        {vi.lab.subtitle}
      </p>
      <div className="mt-5">
        <ServiceHealthBadge health={health} />
      </div>
    </div>
  );
}
