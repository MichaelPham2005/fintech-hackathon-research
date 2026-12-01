import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { EngineDiagnostics } from '@/components/engine-test/engine-diagnostics';
import { engineTraceSchema } from '@/infrastructure/self-test/trace-schema';

export const diagnostic = {
  input: '{"spans":["<script>hello</script>"]}',
  rawModelOutput: null,
  canonicalOutput: null,
  validation: '{"ok":false}',
  stateBefore: '{}',
  stateAfter: null,
  policyDecision: null,
  jobId: 'job-1',
  finishReason: 'TIMEOUT',
  usedDegradedFallback: true,
};
it('formats bounded diagnostic JSON as inert text and keeps timeout output explicitly absent', () => {
  render(<EngineDiagnostics diagnostics={diagnostic} />);
  expect(screen.getByText(/<script>hello<\/script>/)).toBeInTheDocument();
  expect(document.querySelector('script')).toBeNull();
  expect(screen.getByText('TIMEOUT')).toBeInTheDocument();
  expect(screen.getAllByText('Chưa có dữ liệu.').length).toBeGreaterThan(0);
});
it('rejects unbounded diagnostic strings', () => {
  const trace = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    stage: 'semantic_analysis',
    status: 'error',
    model: '',
    promptVersion: '',
    latencyMs: 2,
    inputTokens: null,
    outputTokens: null,
    errorCode: null,
    httpStatus: null,
    wireValid: false,
    diagnostics: diagnostic,
  };
  expect(engineTraceSchema.safeParse(trace).success).toBe(true);
  expect(
    engineTraceSchema.safeParse({
      ...trace,
      diagnostics: { ...diagnostic, input: 'x'.repeat(32769) },
    }).success,
  ).toBe(false);
});
