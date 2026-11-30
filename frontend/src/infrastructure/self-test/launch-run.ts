import { z } from 'zod';
import type { LaunchResult, SelfTestService } from '@/domain/self-test/run';
import { pipelineStages } from '@/domain/shared/status';

const createInput = z.object({
  scenarioId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  mode: z.literal('ui_simulation'),
  idempotencyKey: z.uuid(),
  consentAccepted: z.literal(true),
});
const initialRun = z.object({
  id: z.uuid(),
  scenarioId: z.string(),
  mode: z.literal('ui_simulation'),
  status: z.literal('ready'),
  protectionState: z.literal('not_started'),
  transcript: z.array(z.never()),
  evidence: z.array(z.never()),
  observations: z.array(z.never()),
  policyDecisions: z.array(z.never()),
  stages: z
    .array(
      z.object({
        id: z.enum(pipelineStages),
        labelVi: z.string(),
        status: z.literal('waiting'),
      }),
    )
    .length(pipelineStages.length)
    .refine(
      (stages) =>
        new Set(stages.map((stage) => stage.id)).size === pipelineStages.length,
    ),
});
export async function launchRun(
  input: unknown,
  service: SelfTestService,
  enabled: boolean,
): Promise<LaunchResult> {
  if (!enabled) return { status: 'error', code: 'unavailable' };
  const parsed = createInput.safeParse(input);
  if (!parsed.success) return { status: 'error', code: 'unavailable' };
  try {
    const scenario = await service.getScenario(parsed.data.scenarioId);
    if (
      !scenario?.enabled ||
      !scenario.executionModes.includes(parsed.data.mode)
    )
      return { status: 'error', code: 'unavailable' };
    const run = await service.createRun({
      scenarioId: parsed.data.scenarioId,
      mode: parsed.data.mode,
      idempotencyKey: parsed.data.idempotencyKey,
    });
    const validated = initialRun.safeParse(run);
    if (!validated.success || validated.data.scenarioId !== scenario.id)
      return { status: 'error', code: 'failed' };
    return { status: 'success', runId: validated.data.id };
  } catch {
    return { status: 'error', code: 'failed' };
  }
}
