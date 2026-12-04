'use client';

import { useEffect, useState } from 'react';
import {
  engineTraceListSchema,
  type EngineTrace,
} from '@/infrastructure/self-test/trace-schema';

export function useEngineTraces(
  runId: string,
  active: boolean,
  accessible = true,
) {
  const [traces, setTraces] = useState<EngineTrace[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!accessible) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    async function poll() {
      try {
        const response = await fetch(
          '/api/self-test/' + encodeURIComponent(runId) + '/traces',
          {
            credentials: 'same-origin',
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(10_000),
            ]),
          },
        );
        if (!response.ok) throw new Error('Trace unavailable');
        const data = engineTraceListSchema.parse(await response.json());
        if (!controller.signal.aborted) {
          setTraces(data.traces);
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        // Serial polling for at most 30 minutes; one final read after completion.
        if (active && !controller.signal.aborted && ++attempts < 900)
          timer = setTimeout(() => void poll(), 2000);
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [runId, active, accessible]);
  return { traces: accessible ? traces : [], error: accessible && error };
}
