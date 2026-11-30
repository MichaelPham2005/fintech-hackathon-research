import { Info, ShieldCheck } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { getGatewayHealth, type ModeHealth } from '@/domain/shared/gateway';
import type { FeatureFlags } from '@/domain/shared/navigation';
import { vi } from '@/i18n/vi';
import { ProductModeCard } from './product-mode-card';

export function ProductGateway({
  flags,
  health,
}: {
  flags: FeatureFlags;
  health: ModeHealth;
}) {
  const overallHealth = getGatewayHealth(flags, health);
  return (
    <div className="space-y-8 md:space-y-10">
      {(overallHealth === 'degraded' || overallHealth === 'unavailable') && (
        <Alert role="status" aria-live="polite">
          <AlertTitle>{vi.serviceHealth[overallHealth]}</AlertTitle>
          <AlertDescription>
            {overallHealth === 'degraded'
              ? vi.gateway.degradedNotice
              : vi.gateway.unavailableNotice}
          </AlertDescription>
        </Alert>
      )}
      <div className="grid items-start gap-7 xl:grid-cols-[0.92fr_1.15fr] xl:gap-10">
        <section aria-labelledby="gateway-title" className="xl:pt-3">
          <h1 id="gateway-title" className="gateway-title">
            {vi.gateway.titleLead}
            <span className="text-primary">{vi.gateway.titleAccent}</span>
            {vi.gateway.titleEnd}
          </h1>
          <p className="mt-5 max-w-xl text-body leading-relaxed text-muted-foreground md:mt-7 md:text-body-lg">
            {vi.gateway.description}
          </p>
          <ul className="mt-6 space-y-3 md:mt-8 md:space-y-5">
            {vi.gateway.trust.map((point) => (
              <li
                key={point}
                className="flex items-center gap-3 text-small md:text-body"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-primary md:size-11">
                  <ShieldCheck
                    className="size-4 md:size-5"
                    aria-hidden="true"
                  />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </section>
        <div id="trai-nghiem" className="min-w-0 scroll-mt-8">
          <ProductModeCard
            mode="selfTest"
            enabled={flags.selfTest}
            health={health.selfTest}
          />
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <ProductModeCard
          mode="liveTest"
          enabled={flags.liveTest}
          health={health.liveTest}
        />
        <ProductModeCard
          mode="demoStage"
          enabled={flags.demoStage}
          health={health.demoStage}
        />
      </div>
      <section
        id="quyen-rieng-tu"
        aria-labelledby="boundary-title"
        className="flex scroll-mt-8 items-start gap-4 border-t pt-7"
      >
        <Info
          className="mt-1 size-6 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 id="boundary-title" className="text-small font-semibold">
            {vi.gateway.boundaryTitle}
          </h2>
          <p className="mt-2 text-small leading-relaxed text-muted-foreground">
            {vi.gateway.boundary}
          </p>
        </div>
      </section>
    </div>
  );
}
