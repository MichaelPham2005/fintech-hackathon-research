import { z } from 'zod';
import type { ScenarioDefinition } from '@/domain/self-test/scenario';

export const scenarioSchema: z.ZodType<ScenarioDefinition> = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  titleVi: z.string().min(1),
  summaryVi: z.string().min(1),
  testGoalVi: z.string().min(1),
  category: z.enum(['risk', 'context', 'privacy', 'resilience', 'advanced']),
  capabilityIds: z.array(z.string().min(1)).min(1),
  fixtureDurationMs: z.number().int().nonnegative().optional(),
  audioSource: z.enum(['synthetic', 'consented_recording', 'none']),
  executionModes: z
    .array(z.enum(['ui_simulation', 'replay_real_pipeline', 'live_pipeline']))
    .min(1),
  recommendedNextScenarioId: z.string().optional(),
  enabled: z.boolean(),
});

export function parseScenarioCatalogue(input: unknown): ScenarioDefinition[] {
  const scenarios = z.array(scenarioSchema).parse(input);
  for (const field of ['id', 'slug'] as const) {
    if (
      new Set(scenarios.map((scenario) => scenario[field])).size !==
      scenarios.length
    ) {
      throw new Error('Scenario catalogue contains duplicate identifiers');
    }
  }
  return scenarios;
}
