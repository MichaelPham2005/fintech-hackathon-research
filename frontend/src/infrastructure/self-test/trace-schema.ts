import { z } from 'zod';

const diagnosticText = z.string().max(32768).nullable();
export const engineDiagnosticsSchema = z
  .object({
    input: z.string().max(32768),
    rawModelOutput: diagnosticText,
    canonicalOutput: diagnosticText,
    validation: diagnosticText,
    stateBefore: diagnosticText,
    stateAfter: diagnosticText,
    policyDecision: diagnosticText,
    jobId: diagnosticText,
    finishReason: diagnosticText,
    usedDegradedFallback: z.boolean(),
    analysisIntervalMs: z.number().nonnegative().optional(),
    cadenceWaitMs: z.number().nonnegative().optional(),
    transcriptToDecisionMs: z.number().nonnegative().optional(),
  })
  .strict();

export const engineTraceSchema = z
  .object({
    id: z.uuid(),
    at: z.iso.datetime(),
    stage: z.literal('semantic_analysis'),
    status: z.enum(['ok', 'error']),
    model: z.string().max(200),
    promptVersion: z.string().max(200),
    latencyMs: z.number().nonnegative(),
    inputTokens: z.number().int().nonnegative().nullable(),
    outputTokens: z.number().int().nonnegative().nullable(),
    errorCode: z.string().max(200).nullable(),
    httpStatus: z.number().int().nullable(),
    wireValid: z.boolean(),
    diagnostics: engineDiagnosticsSchema.optional(),
  })
  .strict();

export const engineTraceListSchema = z
  .object({ traces: z.array(engineTraceSchema).max(64) })
  .strict();
export type EngineTrace = z.infer<typeof engineTraceSchema>;
