'use client';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useContinuousCall } from '@/hooks/use-continuous-call';

export function ContinuousControls({
  runId,
  scenarioId,
  remoteTurns,
  disabled,
  accessible,
  connected,
  onAdvance,
  onBusyChange,
  registerCancel,
}: {
  runId: string;
  scenarioId: string;
  remoteTurns: number;
  disabled: boolean;
  accessible: boolean;
  connected: boolean;
  onAdvance: () => Promise<boolean>;
  onBusyChange: (busy: boolean) => void;
  registerCancel: (cancel: () => void) => void;
}) {
  const copy = vi.engineTest;
  const [intervalMs, setIntervalMs] = useState(4000);
  const [diagnostics, setDiagnostics] = useState(false);
  const { phase, busy, start, stop, cancel, continueTurn } = useContinuousCall({
    runId,
    scenarioId,
    remoteTurns,
    accessible,
    connected,
    onAdvance,
  });
  const busyCallback = useRef(onBusyChange);
  useEffect(() => {
    busyCallback.current = onBusyChange;
  });
  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);
  useEffect(() => {
    registerCancel(cancel);
  }, [registerCancel, cancel]);
  useEffect(() => () => busyCallback.current(false), []);
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h3 className="font-semibold">{copy.continuousTitle}</h3>
      <p className="text-sm text-muted-foreground">{copy.continuousNotice}</p>
      <label className="flex items-center gap-3">
        {copy.continuousInterval}
        <select
          className="rounded border bg-background p-2"
          value={intervalMs}
          disabled={busy || disabled || phase === 'stopped'}
          onChange={(event) => setIntervalMs(Number(event.target.value))}
        >
          {[3000, 4000, 5000, 8000].map((value) => (
            <option key={value} value={value}>
              {value / 1000}
              {copy.continuousSeconds}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={diagnostics}
          disabled={busy || disabled || phase === 'stopped'}
          onChange={(event) => setDiagnostics(event.target.checked)}
        />
        <span>{copy.diagnosticsConsent}</span>
      </label>
      <div className="flex gap-3">
        <Button
          onClick={() => start({ intervalMs, diagnostics })}
          disabled={
            disabled || busy || !accessible || !connected || phase === 'stopped'
          }
        >
          {phase === 'starting'
            ? copy.continuousStarting
            : copy.continuousStart}
        </Button>
        <Button
          variant="outline"
          onClick={() => void stop()}
          disabled={!busy || phase === 'stopping'}
        >
          {phase === 'stopping' ? copy.continuousStopping : copy.continuousStop}
        </Button>
      </div>
      {phase === 'running' && <p role="status">{copy.continuousRunning}</p>}
      {!connected && busy && (
        <p role="status">{vi.selfTestLive.reconnecting}</p>
      )}
      {phase === 'waiting-user' && (
        <p role="status">{vi.selfTestLive.waitingUser}</p>
      )}
      {phase === 'user-speaking' && (
        <p role="status">{vi.selfTestLive.userSpeaking}</p>
      )}
      {phase === 'finished' && <p role="status">{vi.selfTestLive.finished}</p>}
      {['waiting-user', 'user-speaking'].includes(phase) && (
        <Button variant="outline" onClick={continueTurn} disabled={!connected}>
          {vi.selfTestLive.nextTurn}
        </Button>
      )}
      {phase === 'stopped' && <p role="status">{copy.continuousStopped}</p>}
      {phase === 'busy' && <p role="alert">{vi.selfTestLive.serverBusy}</p>}
      {phase === 'error' && <p role="alert">{copy.continuousFailure}</p>}
    </section>
  );
}
