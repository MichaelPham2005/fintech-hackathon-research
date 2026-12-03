'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  scenarioCategories,
  type ScenarioCategory,
  type ScenarioDefinition,
} from '@/domain/self-test/scenario';
import type { ServiceHealth } from '@/domain/shared/status';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/cn';
import { LabHeader } from './lab-header';
import { ScenarioCard } from './scenario-card';
import { ShieldGuide } from './shield-guide';

const HIDDEN_LAB_SCENARIO_IDS = new Set([
  'insufficient-evidence',
  'ai-degraded',
]);
const COMING_SOON_LAB_SCENARIO_IDS = new Set([
  'reported-scam',
  'speaker-correction',
]);
const labCategories = scenarioCategories.filter(
  (category) => category !== 'resilience' && category !== 'advanced',
);

export function ScenarioLab({
  scenarios,
  state = 'ready',
  health = 'unknown',
}: {
  scenarios: ScenarioDefinition[];
  state?: 'ready' | 'unavailable';
  health?: ServiceHealth;
}) {
  const [filter, setFilter] = useState<ScenarioCategory | 'all'>('all');
  const router = useRouter();
  const visibleScenarios = scenarios.filter(
    (scenario) => !HIDDEN_LAB_SCENARIO_IDS.has(scenario.id),
  );
  const filtered =
    filter === 'all'
      ? visibleScenarios
      : visibleScenarios.filter((scenario) => scenario.category === filter);
  return (
    <div className="space-y-7">
      <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
        <LabHeader health={health} />
        <ShieldGuide />
      </div>
      <Alert className="flex items-start gap-3 [&>svg]:mb-0">
        <Info aria-hidden="true" />
        <AlertDescription>
          {visibleScenarios.some((item) =>
            item.executionModes.includes('replay_real_pipeline'),
          )
            ? vi.selfTestBackend.catalogue
            : vi.lab.mockNotice}
        </AlertDescription>
      </Alert>
      {(health === 'degraded' || health === 'unavailable') && (
        <Alert role="status" aria-live="polite">
          <AlertDescription>
            {health === 'degraded'
              ? vi.lab.degraded
              : vi.lab.serviceUnavailable}
          </AlertDescription>
        </Alert>
      )}
      <div
        role="group"
        aria-label={vi.lab.filtersLabel}
        className="flex flex-wrap gap-2"
      >
        {(['all', ...labCategories] as const).map((category) => (
          <Button
            key={category}
            variant="outline"
            aria-pressed={filter === category}
            onClick={() => setFilter(category)}
            className={cn(
              'rounded-full px-4',
              filter === category &&
                'border-primary/30 bg-accent text-brand-navy shadow-sm',
            )}
          >
            <span>
              {category === 'all' ? vi.lab.all : vi.lab.filters[category]}
            </span>
            <span className="text-caption text-muted-foreground">
              {category === 'all'
                ? visibleScenarios.length
                : visibleScenarios.filter(
                    (scenario) => scenario.category === category,
                  ).length}
            </span>
          </Button>
        ))}
      </div>
      {state === 'unavailable' ? (
        <section className="rounded-lg border bg-card p-8">
          <h2 className="text-h2 font-semibold">{vi.lab.unavailableTitle}</h2>
          <p className="mt-3 text-muted-foreground">
            {vi.lab.unavailableDescription}
          </p>
          <Button className="mt-5" onClick={() => router.refresh()}>
            {vi.common.retry}
          </Button>
        </section>
      ) : filtered.length === 0 ? (
        <section role="status" className="rounded-lg border bg-card p-8">
          <h2 className="text-h2 font-semibold">{vi.lab.emptyTitle}</h2>
          <p className="mt-3 text-muted-foreground">
            {vi.lab.emptyDescription}
          </p>
          <Button
            variant="outline"
            className="mt-5"
            onClick={() => setFilter('all')}
          >
            {vi.lab.all}
          </Button>
        </section>
      ) : (
        <section
          aria-label={vi.lab.scenariosLabel}
          className="grid gap-5 md:grid-cols-2 xl:grid-cols-3"
        >
          {filtered.map((scenario) => (
            <ScenarioCard
              key={scenario.id}
              scenario={scenario}
              health={health}
              comingSoon={COMING_SOON_LAB_SCENARIO_IDS.has(scenario.id)}
            />
          ))}
        </section>
      )}
    </div>
  );
}
