'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackendSelfTestClient,
  RunServerBusy,
  type AudioPublisher,
} from '@/infrastructure/self-test/backend-client';
import {
  startContinuousMicrophone,
  type ContinuousMicrophone,
} from '@/infrastructure/self-test/continuous-microphone';
import { VoiceActivityDetector } from '@/infrastructure/self-test/voice-activity-detector';

type Session = {
  runId: string;
  controller: AbortController;
  captureController: AbortController;
  client: BackendSelfTestClient;
  mic?: ContinuousMicrophone;
  publisher?: AudioPublisher;
  audio?: HTMLAudioElement;
  blobUrl?: string;
  gap?: ReturnType<typeof setTimeout>;
  deadline?: ReturnType<typeof setTimeout>;
  activation?: Promise<void>;
  admissionRejected?: boolean;
  advance?: Promise<boolean>;
  pendingCaller?: () => void;
  detector?: VoiceActivityDetector;
  nextTurn?: () => void;
  waitingForUser?: boolean;
  userFinishedSpeaking?: boolean;
  callerAdvanceReady?: boolean;
  elapsedStartedAtMs?: number;
  stopping?: boolean;
  stopTask?: Promise<boolean>;
  started: boolean;
  cancelled: boolean;
};
export type ContinuousCallPhase =
  | 'idle'
  | 'busy'
  | 'starting'
  | 'running'
  | 'waiting-user'
  | 'user-speaking'
  | 'finished'
  | 'stopping'
  | 'stopped'
  | 'error';
function releaseCapture(session: Session) {
  session.cancelled = true;
  session.captureController.abort();
  session.mic?.stop();
  session.mic = undefined;
  clearTimeout(session.gap);
  clearTimeout(session.deadline);
  session.pendingCaller = undefined;
  if (session.audio) {
    session.audio.onended = null;
    session.audio.onerror = null;
    session.audio.pause();
    session.audio.src = '';
    session.audio = undefined;
  }
  if (session.blobUrl) {
    URL.revokeObjectURL(session.blobUrl);
    session.blobUrl = undefined;
  }
}

export function useContinuousCall({
  runId,
  scenarioId,
  remoteTurns,
  accessible,
  connected,
  onAdvance,
  interactiveAgent = false,
}: {
  runId: string;
  scenarioId: string;
  remoteTurns: number;
  accessible: boolean;
  connected: boolean;
  onAdvance: () => Promise<boolean>;
  interactiveAgent?: boolean;
}) {
  const [phase, setPhase] = useState<ContinuousCallPhase>('idle');
  const [elapsedStartedAtMs, setElapsedStartedAtMs] = useState<number | null>(
    null,
  );
  const [callerTurn, setCallerTurn] = useState(remoteTurns);
  const session = useRef<Session | null>(null);
  const cleanup = useRef<{ runId: string; task: Promise<unknown> } | null>(
    null,
  );
  const mounted = useRef(true);
  const busy = [
    'starting',
    'running',
    'waiting-user',
    'user-speaking',
    'finished',
    'stopping',
  ].includes(phase);
  const latest = useRef({
    runId,
    scenarioId,
    remoteTurns,
    accessible,
    connected,
    onAdvance,
  });
  const [micMuted, setMicMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const muted = useRef({ mic: false, speaker: false });
  useEffect(() => {
    latest.current = {
      runId,
      scenarioId,
      remoteTurns,
      accessible,
      connected,
      onAdvance,
    };
  });
  const cancel = useCallback(() => {
    const current = session.current;
    if (!current) return;
    if (!current.cancelled) releaseCapture(current);
    current.controller.abort();
    current.publisher?.close();
    current.publisher = undefined;
    session.current = null;
    const task =
      current.stopTask ??
      (current.started
        ? current.client.continuous({ type: 'stop' })
        : current.activation
            ?.catch(() => {
              console.warn(
                '[self-test] Activation failed during cancellation; reconciling backend stop',
              );
            })
            .then(() =>
              current.admissionRejected
                ? undefined
                : current.client.continuous({ type: 'stop' }),
            ));
    if (task) {
      cleanup.current = { runId: current.runId, task };
      void task
        .catch(() => {
          console.warn(
            '[self-test] Failed to stop cancelled continuous session',
          );
        })
        .finally(() => {
          if (cleanup.current?.task === task) cleanup.current = null;
          if (
            mounted.current &&
            !session.current &&
            latest.current.runId === current.runId
          )
            setPhase('idle');
        });
    }
    if (mounted.current) {
      setPhase(task ? 'stopping' : 'idle');
      setElapsedStartedAtMs(null);
    }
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

  const stop = useCallback((failed = false): Promise<boolean> => {
    const current = session.current;
    if (current?.stopTask) return current.stopTask;
    if (!current || current.cancelled) return Promise.resolve(false);
    current.stopping = true;
    releaseCapture(current);
    if (!current.started) current.controller.abort();
    setPhase('stopping');
    current.stopTask = (async () => {
      try {
        await current.activation;
        await current.advance;
        if (current.started) await current.client.continuous({ type: 'stop' });
        if (mounted.current && session.current === current)
          setPhase(failed ? 'error' : 'stopped');
        return !failed && session.current === current;
      } catch {
        console.warn('[self-test] Failed to complete continuous session stop');
        if (
          current.activation &&
          !current.started &&
          !current.admissionRejected
        ) {
          try {
            await current.client.continuous({ type: 'stop' });
          } catch {
            console.warn(
              '[self-test] Failed to reconcile interrupted activation',
            );
          }
        }
        if (mounted.current && session.current === current) setPhase('error');
        return false;
      } finally {
        current.controller.abort();
        current.publisher?.close();
        current.publisher = undefined;
        if (session.current === current) {
          session.current = null;
          if (mounted.current) setElapsedStartedAtMs(null);
        }
      }
    })();
    return current.stopTask;
  }, []);
  useEffect(() => {
    const current = session.current;
    if (!current || current.cancelled || !accessible) return;
    if (connected) {
      const resume = current.pendingCaller;
      current.pendingCaller = undefined;
      resume?.();
      if (current.waitingForUser && current.userFinishedSpeaking)
        current.nextTurn?.();
      return;
    }
    const timer = setTimeout(() => void stop(true), 10_000);
    return () => clearTimeout(timer);
  }, [accessible, connected, runId, scenarioId, stop]);
  const start = useCallback(
    (options?: { intervalMs?: number; diagnostics?: boolean }) => {
      const { runId, scenarioId, remoteTurns, accessible, connected } =
        latest.current;
      const intervalMs =
        typeof options?.intervalMs === 'number' ? options.intervalMs : 4000;
      const diagnostics =
        typeof options?.diagnostics === 'boolean' ? options.diagnostics : false;
      if (session.current || !accessible || !connected) return;
      if (cleanup.current?.runId === runId) return;
      const current: Session = {
        runId,
        controller: new AbortController(),
        captureController: new AbortController(),
        client: new BackendSelfTestClient(runId),
        started: false,
        cancelled: false,
      };
      session.current = current;
      current.detector = new VoiceActivityDetector((speaking) => {
        if (!valid() || !current.waitingForUser || muted.current.mic) return;
        if (speaking) {
          current.userFinishedSpeaking = false;
          setPhase('user-speaking');
        } else if (current.userFinishedSpeaking === false) {
          current.userFinishedSpeaking = true;
          current.nextTurn?.();
        }
      });
      setPhase('starting');
      const valid = () => session.current === current && !current.cancelled;
      const failed = () => {
        if (valid()) void stop(true);
      };
      void (async () => {
        try {
          let clips: { scenarioId: string; index: number; url: string }[] = [];
          if (!interactiveAgent) {
            // Only local asset metadata is read here; no script text is submitted ahead of playback.
            const response = await fetch('/engine-test-audio/manifest.json', {
              signal: current.controller.signal,
              cache: 'force-cache',
            });
            if (!response.ok) throw new Error('Audio manifest unavailable');
            const manifest: {
              clips: { scenarioId: string; index: number; url: string }[];
            } = await response.json();
            clips = manifest.clips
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
          }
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
            })
            .catch((error: unknown) => {
              if (error instanceof RunServerBusy)
                current.admissionRejected = true;
              throw error;
            });
          await current.activation;
          if (!valid()) return;
          const mic = await startContinuousMicrophone(
            (pcm) => {
              if (!valid()) return;
              current.publisher!.send(pcm);
              if (current.waitingForUser && !muted.current.mic)
                current.detector?.process(pcm);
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
          current.elapsedStartedAtMs = performance.now();
          setElapsedStartedAtMs(current.elapsedStartedAtMs);
          setPhase('running');
          current.deadline = setTimeout(() => void stop(), 180_000);
          const playAgentTurn = async () => {
            if (!valid()) return;
            if (!latest.current.connected) {
              current.pendingCaller = () => void playAgentTurn();
              return;
            }
            try {
              current.callerAdvanceReady = false;
              const reply = await current.client.callerReply(
                crypto.randomUUID(),
                current.controller.signal,
              );
              if (!valid()) return;
              setCallerTurn(reply.turnNumber);
              current.callerAdvanceReady = true;
              const bytes = Uint8Array.from(atob(reply.audioBase64), (c) =>
                c.charCodeAt(0),
              );
              const blobUrl = URL.createObjectURL(
                new Blob([bytes], { type: reply.mimeType }),
              );
              if (current.blobUrl) URL.revokeObjectURL(current.blobUrl);
              current.blobUrl = blobUrl;
              const audio = new Audio(blobUrl);
              current.audio = audio;
              audio.muted = muted.current.speaker;
              audio.onerror = () => {
                if (current.blobUrl === blobUrl) current.blobUrl = undefined;
                URL.revokeObjectURL(blobUrl);
                failed();
              };
              audio.onended = () => {
                if (current.blobUrl === blobUrl) current.blobUrl = undefined;
                URL.revokeObjectURL(blobUrl);
                if (!valid()) return;
                if (reply.turnNumber >= reply.maxTurns) {
                  setPhase('finished');
                  return;
                }
                current.detector?.reset();
                current.waitingForUser = true;
                current.userFinishedSpeaking = undefined;
                current.nextTurn = () => {
                  if (!valid() || !current.waitingForUser) return;
                  current.waitingForUser = false;
                  current.userFinishedSpeaking = true;
                  current.detector?.reset();
                  setPhase('running');
                  current.gap = setTimeout(() => void playAgentTurn(), 250);
                };
                setPhase('waiting-user');
              };
              void audio.play().catch(failed);
            } catch {
              failed();
            }
          };
          const play = (index: number) => {
            if (!valid() || index >= clips.length) return;
            if (!latest.current.connected) {
              current.pendingCaller = () => play(index);
              return;
            }
            setCallerTurn(index + 1);
            current.callerAdvanceReady = false;
            const audio = new Audio(clips[index].url);
            current.audio = audio;
            audio.muted = muted.current.speaker;
            audio.onerror = failed;
            audio.onended = () => {
              if (!valid()) return;
              // Reset VAD when caller finishes so speech during caller playback
              // never cuts off the user's post-caller reply window.
              current.detector?.reset();
              current.waitingForUser = true;
              current.userFinishedSpeaking = undefined;
              current.nextTurn = () => {
                if (!valid() || !current.waitingForUser) return;
                current.userFinishedSpeaking = true;
                if (!current.callerAdvanceReady || !latest.current.connected)
                  return;
                current.waitingForUser = false;
                current.detector?.reset();
                if (index + 1 >= clips.length) {
                  setPhase('finished');
                  return;
                }
                setPhase('running');
                current.gap = setTimeout(() => play(index + 1), 350);
              };
              setPhase('waiting-user');
            };
            void audio
              .play()
              .then(() => {
                if (!valid()) return;
                // Record the caller's script bubble as soon as they start speaking
                // so any overlapping or subsequent user speech stays below it.
                const advance = () => {
                  if (!valid()) return;
                  current.advance = latest.current.onAdvance();
                  void current.advance
                    .then((ok) => {
                      if (!ok) {
                        failed();
                        return;
                      }
                      if (!valid()) return;
                      current.callerAdvanceReady = true;
                      if (
                        current.waitingForUser &&
                        current.userFinishedSpeaking
                      )
                        current.nextTurn?.();
                    })
                    .catch(failed);
                };
                if (latest.current.connected) advance();
                else current.pendingCaller = advance;
              })
              .catch(failed);
          };
          if (interactiveAgent) void playAgentTurn();
          else play(remoteTurns);
        } catch (error) {
          if (valid()) {
            if (error instanceof RunServerBusy) {
              releaseCapture(current);
              current.controller.abort();
              current.publisher?.close();
              session.current = null;
              setElapsedStartedAtMs(null);
              setPhase('busy');
            } else {
              await stop(true);
            }
          }
        }
      })();
    },
    [stop, interactiveAgent],
  );
  const continueTurn = useCallback(() => {
    if (latest.current.connected) session.current?.nextTurn?.();
  }, []);
  const toggleMic = useCallback(() => {
    muted.current.mic = !muted.current.mic;
    const current = session.current;
    current?.detector?.reset();
    if (current?.waitingForUser) {
      current.userFinishedSpeaking = undefined;
      setPhase('waiting-user');
    }
    current?.mic?.setMuted?.(muted.current.mic);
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
    continueTurn,
    elapsedStartedAtMs,
    callerTurn,
  };
}
