'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import {
  BackendSelfTestClient,
  type AudioPublisher,
} from '@/infrastructure/self-test/backend-client';
import {
  startContinuousMicrophone,
  type ContinuousMicrophone,
} from '@/infrastructure/self-test/continuous-microphone';

type Session = {
  controller: AbortController;
  captureController: AbortController;
  client: BackendSelfTestClient;
  mic?: ContinuousMicrophone;
  publisher?: AudioPublisher;
  audio?: HTMLAudioElement;
  gap?: ReturnType<typeof setTimeout>;
  deadline?: ReturnType<typeof setTimeout>;
  activation?: Promise<void>;
  advance?: Promise<boolean>;
  started: boolean;
  cancelled: boolean;
};
function releaseCapture(session: Session) {
  session.cancelled = true;
  session.captureController.abort();
  session.mic?.stop();
  session.mic = undefined;
  clearTimeout(session.gap);
  clearTimeout(session.deadline);
  if (session.audio) {
    session.audio.onended = null;
    session.audio.onerror = null;
    session.audio.pause();
    session.audio.src = '';
    session.audio = undefined;
  }
}

export function ContinuousControls({
  runId,
  scenarioId,
  remoteTurns,
  disabled,
  accessible,
  onAdvance,
  onBusyChange,
  registerCancel,
}: {
  runId: string;
  scenarioId: string;
  remoteTurns: number;
  disabled: boolean;
  accessible: boolean;
  onAdvance: () => Promise<boolean>;
  onBusyChange: (busy: boolean) => void;
  registerCancel: (cancel: () => void) => void;
}) {
  const copy = vi.engineTest;
  const [intervalMs, setIntervalMs] = useState(4000);
  const [diagnostics, setDiagnostics] = useState(false);
  const [phase, setPhase] = useState<
    'idle' | 'starting' | 'running' | 'stopping' | 'stopped' | 'error'
  >('idle');
  const session = useRef<Session | null>(null);
  const mounted = useRef(true);
  const busy = ['starting', 'running', 'stopping'].includes(phase);
  const cancel = useCallback(() => {
    const current = session.current;
    if (!current) return;
    releaseCapture(current);
    current.controller.abort();
    current.publisher?.close();
    session.current = null;
  }, []);
  useEffect(() => {
    mounted.current = true;
    registerCancel(cancel);
    return () => {
      mounted.current = false;
      const current = session.current;
      cancel();
      if (current?.started)
        void current.client.continuous({ type: 'stop' }).catch(() => undefined);
      onBusyChange(false);
    };
  }, [cancel, registerCancel, onBusyChange]);
  useEffect(() => {
    if (!accessible) cancel();
  }, [accessible, cancel]);

  async function stop(failed = false) {
    const current = session.current;
    if (!current || current.cancelled) return;
    releaseCapture(current);
    if (!current.started) current.controller.abort();
    setPhase('stopping');
    try {
      await current.activation;
      await current.advance;
      if (current.started) await current.client.continuous({ type: 'stop' });
      if (mounted.current) setPhase(failed ? 'error' : 'stopped');
    } catch {
      if (mounted.current) setPhase('error');
    } finally {
      current.controller.abort();
      current.publisher?.close();
      if (session.current === current) session.current = null;
      if (mounted.current) onBusyChange(false);
    }
  }
  function start() {
    if (disabled || busy || session.current || !accessible) return;
    const current: Session = {
      controller: new AbortController(),
      captureController: new AbortController(),
      client: new BackendSelfTestClient(runId),
      started: false,
      cancelled: false,
    };
    session.current = current;
    setPhase('starting');
    onBusyChange(true);
    const valid = () => session.current === current && !current.cancelled;
    const failed = () => {
      if (valid()) void stop(true);
    };
    void (async () => {
      try {
        // Only local asset metadata is read here; no script text is submitted ahead of playback.
        const response = await fetch('/engine-test-audio/manifest.json', {
          signal: current.controller.signal,
          cache: 'force-cache',
        });
        if (!response.ok) throw new Error('Audio manifest unavailable');
        const manifest: {
          clips: { scenarioId: string; index: number; url: string }[];
        } = await response.json();
        const clips = manifest.clips
          .filter((clip) => clip.scenarioId === scenarioId)
          .sort((a, b) => a.index - b.index);
        if (
          !clips.length ||
          clips.length > 3 ||
          clips.some(
            (clip, index) =>
              clip.index !== index ||
              clip.url !==
                '/engine-test-audio/' + scenarioId + '-' + (index + 1) + '.wav',
          )
        )
          throw new Error('Invalid audio manifest');
        current.publisher = await current.client.openAudioStream(
          failed,
          current.controller.signal,
        );
        if (!valid()) return;
        current.activation = current.client
          .continuous({
            type: 'start',
            intervalMs,
            diagnostics,
          })
          .then(() => {
            current.started = true;
          });
        await current.activation;
        if (!valid()) return;
        const mic = await startContinuousMicrophone(
          (pcm) => {
            if (valid()) current.publisher!.send(pcm);
          },
          failed,
          current.captureController.signal,
        );
        if (!valid()) {
          mic.stop();
          return;
        }
        current.mic = mic;
        setPhase('running');
        current.deadline = setTimeout(() => void stop(), 180_000);
        function play(index: number) {
          if (!valid() || index >= clips.length) return;
          const audio = new Audio(clips[index].url);
          current.audio = audio;
          audio.onerror = failed;
          audio.onended = () => {
            if (!valid()) return;
            current.advance = onAdvance();
            void current.advance
              .then((ok) => {
                if (!ok) {
                  failed();
                  return;
                }
                if (valid())
                  current.gap = setTimeout(() => play(index + 1), 4000);
              })
              .catch(failed);
          };
          void audio.play().catch(failed);
        }
        play(remoteTurns);
      } catch {
        if (valid()) {
          releaseCapture(current);
          current.controller.abort();
          current.publisher?.close();
          session.current = null;
          if (current.started)
            void current.client
              .continuous({ type: 'stop' })
              .catch(() => undefined);
          if (mounted.current) {
            setPhase('error');
            onBusyChange(false);
          }
        }
      }
    })();
  }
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
          onClick={start}
          disabled={disabled || busy || !accessible || phase === 'stopped'}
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
      {phase === 'stopped' && <p role="status">{copy.continuousStopped}</p>}
      {phase === 'error' && <p role="alert">{copy.continuousFailure}</p>}
    </section>
  );
}
