'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  stopping?: boolean;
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

export function useContinuousCall({
  runId,
  scenarioId,
  remoteTurns,
  accessible,
  onAdvance,
}: {
  runId: string;
  scenarioId: string;
  remoteTurns: number;
  accessible: boolean;
  onAdvance: () => Promise<boolean>;
}) {
  const [phase, setPhase] = useState<
    'idle' | 'starting' | 'running' | 'stopping' | 'stopped' | 'error'
  >('idle');
  const session = useRef<Session | null>(null);
  const mounted = useRef(true);
  const busy = ['starting', 'running', 'stopping'].includes(phase);
  const latest = useRef({
    runId,
    scenarioId,
    remoteTurns,
    accessible,
    onAdvance,
  });
  const [micMuted, setMicMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const muted = useRef({ mic: false, speaker: false });
  useEffect(() => {
    latest.current = { runId, scenarioId, remoteTurns, accessible, onAdvance };
  });
  const cancel = useCallback(() => {
    const current = session.current;
    if (!current) return;
    releaseCapture(current);
    current.controller.abort();
    current.publisher?.close();
    session.current = null;
    if (current.started && !current.stopping)
      void current.client.continuous({ type: 'stop' }).catch(() => undefined);
    else if (current.activation && !current.stopping)
      void current.activation
        .then(() => current.client.continuous({ type: 'stop' }))
        .catch(() => undefined);
    if (mounted.current) setPhase('idle');
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancel();
    };
  }, [cancel]);
  useEffect(() => {
    // The completion snapshot may arrive before the graceful stop response.
    // Capture is already released while stopping; let that response settle.
    if (!accessible && !session.current?.stopping) cancel();
  }, [accessible, cancel]);
  useEffect(() => () => cancel(), [runId, scenarioId, cancel]);

  const stop = useCallback(async (failed = false): Promise<boolean> => {
    const current = session.current;
    if (!current || current.cancelled) return false;
    current.stopping = true;
    releaseCapture(current);
    if (!current.started) current.controller.abort();
    setPhase('stopping');
    try {
      await current.activation;
      await current.advance;
      if (current.started) await current.client.continuous({ type: 'stop' });
      if (mounted.current && session.current === current)
        setPhase(failed ? 'error' : 'stopped');
      return current.started && !failed && session.current === current;
    } catch {
      if (mounted.current && session.current === current) setPhase('error');
      return false;
    } finally {
      current.controller.abort();
      current.publisher?.close();
      if (session.current === current) session.current = null;
    }
  }, []);
  const start = useCallback(
    (options = { intervalMs: 4000, diagnostics: false }) => {
      const { runId, scenarioId, remoteTurns, accessible } = latest.current;
      const { intervalMs, diagnostics } = options;
      if (session.current || !accessible) return;
      const current: Session = {
        controller: new AbortController(),
        captureController: new AbortController(),
        client: new BackendSelfTestClient(runId),
        started: false,
        cancelled: false,
      };
      session.current = current;
      setPhase('starting');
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
                  '/engine-test-audio/' +
                    scenarioId +
                    '-' +
                    (index + 1) +
                    '.wav',
            )
          )
            throw new Error('Invalid audio manifest');
          current.publisher = await current.client.openAudioStream(
            failed,
            current.controller.signal,
          );
          if (!valid()) {
            current.publisher.close();
            return;
          }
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
          mic.setMuted?.(muted.current.mic);
          setPhase('running');
          current.deadline = setTimeout(() => void stop(), 180_000);
          function play(index: number) {
            if (!valid() || index >= clips.length) return;
            const audio = new Audio(clips[index].url);
            current.audio = audio;
            audio.muted = muted.current.speaker;
            audio.onerror = failed;
            audio.onended = () => {
              if (!valid()) return;
              current.advance = latest.current.onAdvance();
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
            }
          }
        }
      })();
    },
    [stop],
  );
  const toggleMic = useCallback(() => {
    muted.current.mic = !muted.current.mic;
    session.current?.mic?.setMuted?.(muted.current.mic);
    setMicMuted(muted.current.mic);
  }, []);
  const toggleSpeaker = useCallback(() => {
    muted.current.speaker = !muted.current.speaker;
    if (session.current?.audio)
      session.current.audio.muted = muted.current.speaker;
    setSpeakerMuted(muted.current.speaker);
  }, []);
  return {
    phase,
    busy,
    start,
    stop,
    cancel,
    micMuted,
    speakerMuted,
    toggleMic,
    toggleSpeaker,
  };
}
