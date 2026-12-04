import type { z } from 'zod';
import type { engineDiagnosticsSchema } from '@/infrastructure/self-test/trace-schema';
import { vi } from '@/i18n/vi';

function pretty(value: string | null) {
  if (value === null) return vi.engineTest.noDiagnosticData;
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}
export function EngineDiagnostics({
  diagnostics,
}: {
  diagnostics: z.infer<typeof engineDiagnosticsSchema>;
}) {
  const copy = vi.engineTest;
  const fields = [
    [copy.diagnosticInput, diagnostics.input],
    [copy.diagnosticRaw, diagnostics.rawModelOutput],
    [copy.diagnosticCanonical, diagnostics.canonicalOutput],
    [copy.diagnosticValidation, diagnostics.validation],
    [copy.diagnosticBefore, diagnostics.stateBefore],
    [copy.diagnosticAfter, diagnostics.stateAfter],
    [copy.diagnosticPolicy, diagnostics.policyDecision],
    [copy.diagnosticJob, diagnostics.jobId],
    [copy.diagnosticFinish, diagnostics.finishReason],
    [
      copy.diagnosticTiming,
      JSON.stringify({
        analysisIntervalMs: diagnostics.analysisIntervalMs,
        cadenceWaitMs: diagnostics.cadenceWaitMs,
        transcriptToDecisionMs: diagnostics.transcriptToDecisionMs,
      }),
    ],
  ] as const;
  return (
    <div className="space-y-3">
      <p>
        {diagnostics.usedDegradedFallback
          ? copy.degradedDiagnostic
          : copy.noDegradedDiagnostic}
      </p>
      {fields.map(([label, value]) => (
        <details key={label} open={value !== null}>
          <summary>{label}</summary>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded bg-muted p-3 text-xs">
            {pretty(value)}
          </pre>
        </details>
      ))}
    </div>
  );
}
