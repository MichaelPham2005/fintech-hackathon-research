import Link from 'next/link';
import { ArrowRight, Headphones, MonitorPlay, Smartphone } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ServiceHealthBadge } from '@/components/feedback/service-health-badge';
import { featureRoutes, type FeatureId } from '@/domain/shared/navigation';
import type { ServiceHealth } from '@/domain/shared/status';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/cn';
import { PhonePreview } from './phone-preview';
import { ProcessPreview } from './process-preview';

const modeIcons = {
  selfTest: Headphones,
  liveTest: Smartphone,
  demoStage: MonitorPlay,
};

export function ProductModeCard({
  mode,
  enabled,
  health = 'unknown',
  actionLabel,
}: {
  mode: FeatureId;
  enabled: boolean;
  health?: ServiceHealth;
  actionLabel?: string;
}) {
  const copy = vi.gateway[mode];
  const featured = mode === 'selfTest';
  const Icon = modeIcons[mode];
  const operational = enabled && health !== 'unavailable';
  const action = operational ? (
    <Button
      asChild
      variant={featured ? 'default' : 'outline'}
      className={cn(
        'min-h-12 w-full justify-between gap-3',
        featured && 'order-1 md:order-2 md:min-h-14 md:text-body',
      )}
    >
      <Link href={featureRoutes[mode].href}>
        {actionLabel ?? copy.cta}
        <ArrowRight aria-hidden="true" />
      </Link>
    </Button>
  ) : (
    <Button
      disabled
      variant="secondary"
      className="min-h-12 w-full justify-between"
    >
      {enabled ? vi.serviceHealth.unavailable : vi.gateway.comingSoon}
      <ArrowRight aria-hidden="true" />
    </Button>
  );

  return (
    <Card
      role="region"
      aria-labelledby={`mode-${mode}-title`}
      className={cn(
        'flex min-w-0 flex-col p-5 md:p-7',
        featured && 'gateway-featured shadow-elevated',
      )}
    >
      {featured ? (
        <>
          {enabled && health !== 'unknown' && (
            <ServiceHealthBadge health={health} />
          )}
          <h2
            id={`mode-${mode}-title`}
            className="text-h3 font-bold tracking-tight md:text-h2"
          >
            {copy.title}
          </h2>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <h2
            id={`mode-${mode}-title`}
            className="min-w-0 flex-1 text-h3 font-bold tracking-tight"
          >
            {copy.title}
          </h2>
          {!enabled ? (
            <Badge variant="outline">{vi.gateway.comingSoon}</Badge>
          ) : (
            health !== 'unknown' && <ServiceHealthBadge health={health} />
          )}
        </div>
      )}
      {featured ? (
        <div className="mt-5 grid items-center gap-6 md:grid-cols-[auto_1fr]">
          <PhonePreview />
          <div className="flex min-w-0 flex-col gap-4 md:gap-6">
            <Badge className="w-fit text-primary">{copy.detail}</Badge>
            <p className="text-small leading-relaxed text-muted-foreground">
              {copy.description}
            </p>
            {action}
            <ProcessPreview />
          </div>
        </div>
      ) : (
        <>
          <p className="mt-3 flex-1 text-small leading-relaxed text-muted-foreground">
            {copy.description}
          </p>
          <p className="mt-5 mb-4 border-t pt-4 text-caption font-medium text-muted-foreground">
            {copy.detail}
          </p>
          {action}
        </>
      )}
    </Card>
  );
}
