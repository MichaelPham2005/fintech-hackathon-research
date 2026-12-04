import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  CircleHelp,
  Clock3,
  FilePenLine,
  GraduationCap,
  HeartPulse,
  MessageSquareText,
  Settings,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScenarioCapabilities } from './scenario-capabilities';
import { formatDuration } from '@/lib/format-duration';
import { Button } from '@/components/ui/button';
import { ExecutionModeBadge } from '@/components/feedback/execution-mode-badge';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import type { ServiceHealth } from '@/domain/shared/status';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/cn';
import { AudioSourceBadge } from './audio-source-badge';

const icons = {
  'police-impersonation': BadgeCheck,
  'family-emergency': HeartPulse,
  'scholarship-fee': GraduationCap,
  'otp-negation': ShieldCheck,
  'reported-scam': MessageSquareText,
  'speaker-correction': FilePenLine,
  'insufficient-evidence': CircleHelp,
  'ai-degraded': Settings,
};
const tones = {
  risk: 'bg-status-critical/10 text-brand-navy',
  context: 'bg-accent text-primary',
  privacy: 'bg-accent text-primary',
  resilience: 'bg-status-info/10 text-brand-navy',
  advanced: 'bg-status-caution/15 text-brand-navy',
};

export function ScenarioCard({
  scenario,
  health = 'unknown',
  comingSoon = false,
}: {
  scenario: ScenarioDefinition;
  health?: ServiceHealth;
  comingSoon?: boolean;
}) {
  const Icon = icons[scenario.id as keyof typeof icons] ?? Shield;
  const mode = scenario.executionModes.includes('ui_simulation')
    ? 'ui_simulation'
    : scenario.executionModes[0];
  const available = !comingSoon && scenario.enabled && health !== 'unavailable';
  return (
    <Card
      role="region"
      aria-labelledby={`scenario-${scenario.id}-title`}
      data-coming-soon={comingSoon || undefined}
      className={cn(
        'flex h-full min-w-0 flex-col p-5 transition-[border-color,box-shadow] md:p-6',
        comingSoon
          ? 'bg-muted/35 opacity-75'
          : 'hover:border-primary/40 hover:shadow-elevated',
      )}
    >
      <div className="flex items-center gap-4">
        <span
          className={cn(
            'flex size-14 shrink-0 items-center justify-center rounded-full',
            tones[scenario.category],
          )}
        >
          <Icon className="size-7" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2
            id={`scenario-${scenario.id}-title`}
            className="text-body-lg font-bold leading-snug"
          >
            {scenario.titleVi}
          </h2>
          {comingSoon && (
            <Badge variant="outline" className="mt-1.5">
              {vi.lab.comingSoon}
            </Badge>
          )}
        </div>
      </div>
      <p className="mt-5 text-small leading-relaxed text-muted-foreground">
        {scenario.summaryVi}
      </p>
      <div className="mt-4 flex-1 rounded-xl bg-muted/60 p-3.5">
        <p className="text-caption font-semibold text-brand-navy">
          {vi.lab.testGoal}
        </p>
        <p className="mt-2 text-small leading-relaxed text-muted-foreground">
          {scenario.testGoalVi}
        </p>
      </div>
      <ScenarioCapabilities ids={scenario.capabilityIds} className="mt-4" />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {mode === 'replay_real_pipeline' ? (
          <span>{vi.selfTestBackend.script}</span>
        ) : (
          <AudioSourceBadge source={scenario.audioSource} />
        )}
        {mode !== 'replay_real_pipeline' &&
          scenario.fixtureDurationMs !== undefined && (
            <span
              aria-label={`${vi.lab.duration}: ${formatDuration(scenario.fixtureDurationMs)}`}
              className="flex items-center gap-1.5 text-caption text-muted-foreground"
            >
              <Clock3 className="size-3.5" aria-hidden="true" />
              {`${vi.lab.durationPrefix}${formatDuration(scenario.fixtureDurationMs)}`}
            </span>
          )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <ExecutionModeBadge mode={mode} />
        {available ? (
          <Button
            asChild
            variant="outline"
            className="ml-auto grow justify-between sm:grow-0"
          >
            <Link href={`/self-test/${scenario.id}`}>
              {vi.lab.run}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        ) : comingSoon ? (
          <Button disabled variant="secondary" className="ml-auto">
            {vi.lab.comingSoonDescription}
          </Button>
        ) : (
          <Button disabled variant="secondary">
            {vi.lab.scenarioUnavailable}
          </Button>
        )}
      </div>
    </Card>
  );
}
