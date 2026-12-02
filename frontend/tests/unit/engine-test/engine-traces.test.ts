import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEngineTraces } from '@/components/engine-test/use-engine-traces';

const trace = {
  id: 'b5593319-e627-4595-8a2a-ab44aa323b55',
  at: '2026-12-01T00:00:00Z',
  stage: 'semantic_analysis',
  status: 'ok',
  model: 'test-model',
  promptVersion: 'test-v1',
  latencyMs: 10,
  inputTokens: null,
  outputTokens: null,
  errorCode: null,
  httpStatus: null,
  wireValid: true,
};
afterEach(() => vi.unstubAllGlobals());
describe('engine trace retrieval', () => {
  it('accepts unknown token usage as null and clears display immediately when access ends', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ traces: [trace] }) });
    vi.stubGlobal('fetch', fetcher);
    const hook = renderHook(
      ({ accessible }) => useEngineTraces(trace.id, true, accessible),
      { initialProps: { accessible: true } },
    );
    await waitFor(() => expect(hook.result.current.traces).toHaveLength(1));
    const signal = fetcher.mock.calls[0][1].signal;
    hook.rerender({ accessible: false });
    expect(hook.result.current.traces).toEqual([]);
    expect(signal.aborted).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('rejects trace payloads that contain prompt content', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ traces: [{ ...trace, prompt: 'private' }] }),
      }),
    );
    const hook = renderHook(() => useEngineTraces(trace.id, false));
    await waitFor(() => expect(hook.result.current.error).toBe(true));
    expect(hook.result.current.traces).toEqual([]);
  });
});
