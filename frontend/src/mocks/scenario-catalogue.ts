import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import { vi } from '@/i18n/vi';
import { env } from '@/infrastructure/config/env';

type ScenarioId = keyof typeof vi.lab.scenarios;
type Metadata = Pick<
  ScenarioDefinition,
  | 'category'
  | 'capabilityIds'
  | 'fixtureDurationMs'
  | 'recommendedNextScenarioId'
> & { id: ScenarioId };

const metadata: Metadata[] = [
  {
    id: 'police-impersonation',
    category: 'risk',
    capabilityIds: ['risk', 'impersonation'],
    fixtureDurationMs: 78000,
    recommendedNextScenarioId: 'otp-negation',
  },
  {
    id: 'family-emergency',
    category: 'risk',
    capabilityIds: ['risk', 'urgency'],
    fixtureDurationMs: 54000,
  },
  {
    id: 'scholarship-fee',
    category: 'risk',
    capabilityIds: ['risk', 'context'],
    fixtureDurationMs: 66000,
  },
  {
    id: 'otp-negation',
    category: 'privacy',
    capabilityIds: ['negation', 'privacy'],
    fixtureDurationMs: 42000,
  },
  {
    id: 'reported-scam',
    category: 'context',
    capabilityIds: ['reported', 'context'],
    fixtureDurationMs: 72000,
  },
  {
    id: 'speaker-correction',
    category: 'context',
    capabilityIds: ['correction', 'conversation'],
    fixtureDurationMs: 48000,
  },
  {
    id: 'insufficient-evidence',
    category: 'advanced',
    capabilityIds: ['uncertainty', 'evidence'],
    fixtureDurationMs: 57000,
  },
  {
    id: 'ai-degraded',
    category: 'resilience',
    capabilityIds: ['degradation', 'fallback'],
    fixtureDurationMs: 35000,
  },
];

// Durations describe planned synthetic inputs, not audio assets already delivered.
export const mockScenarioCatalogue: ScenarioDefinition[] = metadata.map(
  (entry) => {
    const copy = vi.lab.scenarios[entry.id];
    const live =
      env.NEXT_PUBLIC_DEFAULT_EXECUTION_MODE === 'replay_real_pipeline';
    const supported = ['police-impersonation', 'otp-negation'].includes(
      entry.id,
    );
    return {
      ...entry,
      slug: entry.id,
      titleVi: copy.title,
      summaryVi: copy.summary,
      testGoalVi: copy.goal,
      audioSource: 'synthetic',
      executionModes:
        live && supported ? ['replay_real_pipeline'] : ['ui_simulation'],
      enabled: !live || supported,
    };
  },
);
