'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackendSelfTestClient,
  RunServerBusy,
  RunCallerError,
  type AudioPublisher,
} from '@/infrastructure/self-test/backend-client';
import {
  startContinuousMicrophone,
  type ContinuousMicrophone,
} from '@/infrastructure/self-test/continuous-microphone';
import { VoiceActivityDetector } from '@/infrastructure/self-test/voice-activity-detector';
import { CONVERSATION_DURATION_MS } from '@/domain/self-test/conversation';

const MAX_STALE_TRANSCRIPT_RETRIES = 2;
const STALE_TRANSCRIPT_RETRY_DELAY_MS = 300;
const TRANSCRIPT_SETTLE_TIMEOUT_MS = 3000;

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
  callerIntent?: { id: string; watermark: number };
  callerTurnId?: string;
  callerRequest?: Promise<void>;
  retryCaller?: () => void;
  simulatorFailed?: boolean;
  audible?: boolean;
  userSpoke?: boolean;
  completingTurn?: boolean;
  closing?: boolean;
  protectedUserWatermark?: number;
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
  | 'generating'
  | 'simulator-error'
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
  const [simulatorError, setSimulatorError] = useState<string | null>(null);
  const session = useRef<Session | null>(null);
  const cleanup = useRef<{ runId: string; task: Promise<unknown> } | null>(
    null,
  );
  const mounted = useRef(true);
  const busy = [
    'starting',
    'running',
    'generating',
    'simulator-error',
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
      (current.started || current.activation
        ? current.client.continuous({ type: 'stop' })
        : undefined);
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
    current.controller.abort();
    setPhase('stopping');
    current.stopTask = (async () => {
      try {
        if (current.started || current.activation)
          await current.client.continuous({ type: 'stop' });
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
      if (!accessible || !connected) return;
      if (session.current) {
        if (session.current.simulatorFailed) session.current.retryCaller?.();
        return;
      }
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
          current.userSpoke = true;
          current.userFinishedSpeaking = false;
          setPhase('user-speaking');
        } else if (current.userFinishedSpeaking === false) {
          current.userFinishedSpeaking = true;
          current.nextTurn?.();
        }
      });
      setSimulatorError(null);
      setPhase('starting');
      const valid = () => session.current === current && !current.cancelled;
      const failed = () => {
        if (valid() && !current.closing) void stop(true);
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
          const activationStartedAt = performance.now();
          current.activation = current.client
            .continuous(
              {
                type: 'start',
                intervalMs,
                diagnostics,
              },
              current.controller.signal,
            )
            .then((deadline) => {
              current.started = true;
              if (!valid()) return;
              const elapsed = performance.now() - activationStartedAt;
              const remaining = Math.max(
                0,
                deadline
                  ? deadline.deadlineAt - deadline.serverTime - elapsed
                  : CONVERSATION_DURATION_MS - elapsed,
              );
              current.elapsedStartedAtMs =
                performance.now() + remaining - CONVERSATION_DURATION_MS;
              current.deadline = setTimeout(() => void stop(), remaining);
              if (valid()) setElapsedStartedAtMs(current.elapsedStartedAtMs);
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
          setPhase('running');
          const simulatorFailed = (error: unknown) => {
            if (!valid()) return;
            current.simulatorFailed = true;
            if (current.audio) {
              current.audio.onended = null;
              current.audio.onerror = null;
              current.audio.pause();
              current.audio.src = '';
              current.audio = undefined;
            }
            if (!current.completingTurn) {
              current.waitingForUser = false;
              current.nextTurn = undefined;
            }
            const code =
              error instanceof RunCallerError
                ? error.code
                : 'transport_unavailable';
            // Transport retries reuse the same intent and its cached provider result.
            const reusable = [
              'transport_unavailable',
              'playback_failed',
            ].includes(code);
            if (!reusable) current.callerIntent = undefined;
            if (current.callerTurnId && !reusable) {
              void current.client
                .callerPlayback(current.callerTurnId, 'cancel')
                .catch(() => undefined);
              current.callerTurnId = undefined;
            }
            setSimulatorError(code);
            setPhase('simulator-error');
          };
          const playCaller = (index?: number) => {
            if (!valid() || current.callerRequest) return;
            current.retryCaller = () => playCaller(index);
            if (!latest.current.connected) {
              current.pendingCaller = () => playCaller(index);
              return;
            }
            current.simulatorFailed = false;
            setSimulatorError(null);
            setPhase('generating');
            current.callerRequest = (async () => {
              const waitMs = (ms: number) =>
                new Promise<void>((resolve) => {
                  const done = () => {
                    clearTimeout(current.gap);
                    current.controller.signal.removeEventListener(
                      'abort',
                      done,
                    );
                    resolve();
                  };
                  current.gap = setTimeout(done, ms);
                  current.controller.signal.addEventListener('abort', done, {
                    once: true,
                  });
                });
              for (let staleAttempt = 0; ; staleAttempt++) {
                try {
                  if (!current.callerIntent) {
                    const waitUntil =
                      performance.now() + TRANSCRIPT_SETTLE_TIMEOUT_MS;
                    let context = await current.client.callerContext(
                      current.controller.signal,
                    );
                    while (
                      context.pendingTranscript ||
                      (current.userSpoke &&
                        context.protectedUserWatermark <=
                          (current.protectedUserWatermark ?? 0))
                    ) {
                      if (!valid()) return;
                      if (performance.now() >= waitUntil)
                        throw new RunCallerError('transcript_pending');
                      await waitMs(50);
                      if (!valid()) return;
                      context = await current.client.callerContext(
                        current.controller.signal,
                      );
                    }
                    current.callerIntent = {
                      id: crypto.randomUUID(),
                      watermark: context.transcriptWatermark,
                    };
                    current.protectedUserWatermark =
                      context.protectedUserWatermark;
                    current.userSpoke = false;
                  }
                  if (!latest.current.connected) {
                    current.pendingCaller = () => playCaller(index);
                    return;
                  }
                  const reply = await current.client.callerReply(
                    current.callerIntent.id,
                    current.controller.signal,
                    current.callerIntent.watermark,
                    index,
                    index === undefined,
                  );
                  if (!valid()) return;
                  current.callerTurnId = reply.turnId;
                  const authorization = ['ready', 'playing'].includes(
                    reply.state,
                  )
                    ? reply
                    : await current.client.callerPlayback(
                        reply.turnId,
                        'play',
                        current.controller.signal,
                      );
                  if (!valid()) return;
                  if (!['ready', 'playing'].includes(authorization.state))
                    throw new RunCallerError('caller_cancelled');
                  // Event recovery can start while context/generation/authorization is awaiting I/O.
                  // Keep the same intent and replay authorization, but do not start new audio yet.
                  if (!latest.current.connected) {
                    current.pendingCaller = () => playCaller(index);
                    return;
                  }
                  let url: string;
                  if (index !== undefined) {
                    url = clips[index].url;
                  } else {
                    const bytes = Uint8Array.from(
                      atob(reply.audioBase64!),
                      (c) => c.charCodeAt(0),
                    );
                    if (current.blobUrl) URL.revokeObjectURL(current.blobUrl);
                    current.blobUrl = URL.createObjectURL(
                      new Blob([bytes], { type: reply.mimeType }),
                    );
                    url = current.blobUrl;
                  }
                  const audio = new Audio(url);
                  current.audio = audio;
                  audio.muted = muted.current.speaker;
                  current.audible = !audio.muted;
                  let started = false;
                  let ended = false;
                  audio.onerror = () =>
                    simulatorFailed(new RunCallerError('playback_failed'));
                  audio.onended = () => {
                    ended = true;
                    if (!valid() || !started) return;
                    audio.onended = null;
                    audio.onerror = null;
                    current.completingTurn = true;
                    const audibleAtEnd = current.audible === true;
                    const closing =
                      reply.endConversation === true && audibleAtEnd;
                    current.closing = closing;
                    current.stopping = closing;
                    if (closing) {
                      current.captureController.abort();
                      current.mic?.stop();
                      current.mic = undefined;
                    }
                    current.userSpoke = false;
                    current.detector?.reset();
                    current.waitingForUser = !closing;
                    current.userFinishedSpeaking = undefined;
                    current.callerAdvanceReady = false;
                    setPhase(closing ? 'stopping' : 'waiting-user');
                    current.nextTurn = () => {
                      if (!valid() || !current.waitingForUser) return;
                      current.userFinishedSpeaking = true;
                      if (!current.callerAdvanceReady) return;
                      current.waitingForUser = false;
                      current.detector?.reset();
                      if (index !== undefined && index + 1 >= clips.length) {
                        setPhase('finished');
                        return;
                      }
                      setPhase('generating');
                      playCaller(index === undefined ? undefined : index + 1);
                    };
                    const completePlayback = () => {
                      current.simulatorFailed = false;
                      setSimulatorError(null);
                      current.advance = (async () => {
                        for (let attempt = 0; ; attempt++) {
                          try {
                            return await current.client.callerPlayback(
                              reply.turnId,
                              'complete',
                              current.controller.signal,
                              audibleAtEnd,
                            );
                          } catch (error) {
                            if (
                              !closing ||
                              !valid() ||
                              attempt >= 2 ||
                              (error instanceof RunCallerError &&
                                error.code !== 'transport_unavailable')
                            )
                              throw error;
                            // The terminal snapshot can arrive before the response. Retry the
                            // same receipt without asking the now-inaccessible call to restart.
                            await waitMs(STALE_TRANSCRIPT_RETRY_DELAY_MS);
                            if (!valid()) throw error;
                          }
                        }
                      })()
                        .then(async (completion) => {
                          if (!valid()) return false;
                          if (
                            completion &&
                            typeof completion === 'object' &&
                            typeof completion.protectedUserWatermark ===
                              'number' &&
                            Number.isFinite(completion.protectedUserWatermark)
                          ) {
                            current.protectedUserWatermark = Math.max(
                              current.protectedUserWatermark ?? 0,
                              completion.protectedUserWatermark,
                            );
                          }
                          current.callerIntent = undefined;
                          current.callerTurnId = undefined;
                          current.completingTurn = false;
                          if (closing) return stop();
                          current.callerAdvanceReady = true;
                          setPhase('waiting-user');
                          if (current.userFinishedSpeaking)
                            current.nextTurn?.();
                          return true;
                        })
                        .catch(async (error: unknown) => {
                          if (closing) {
                            if (valid()) await stop(true);
                            return false;
                          }
                          simulatorFailed(error);
                          return false;
                        });
                    };
                    current.retryCaller = completePlayback;
                    completePlayback();
                  };
                  await audio.play();
                  if (!valid() || current.audio !== audio) {
                    audio.pause();
                    return;
                  }
                  await current.client.callerPlayback(
                    reply.turnId,
                    'started',
                    current.controller.signal,
                  );
                  if (!valid() || current.audio !== audio) return;
                  started = true;
                  setPhase('running');
                  if (ended) audio.onended?.(new Event('ended'));
                  return;
                } catch (error) {
                  const isStaleTranscript =
                    error instanceof RunCallerError &&
                    ['transcript_changed', 'transcript_pending'].includes(
                      error.code,
                    );
                  if (
                    !isStaleTranscript ||
                    !valid() ||
                    staleAttempt >= MAX_STALE_TRANSCRIPT_RETRIES
                  ) {
                    throw error;
                  }
                  if (current.audio) {
                    current.audio.onended = null;
                    current.audio.onerror = null;
                    current.audio.pause();
                    current.audio.src = '';
                    current.audio = undefined;
                  }
                  current.callerIntent = undefined;
                  if (current.callerTurnId) {
                    const staleTurnId = current.callerTurnId;
                    current.callerTurnId = undefined;
                    await current.client
                      .callerPlayback(staleTurnId, 'cancel')
                      .catch(() => undefined);
                  }
                  if (!valid()) return;
                  if (!latest.current.connected) {
                    current.pendingCaller = () => playCaller(index);
                    return;
                  }
                  await waitMs(STALE_TRANSCRIPT_RETRY_DELAY_MS);
                  if (!valid()) return;
                }
              }
            })()
              .catch(simulatorFailed)
              .finally(() => {
                current.callerRequest = undefined;
              });
          };
          playCaller(interactiveAgent ? undefined : remoteTurns);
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
    if (session.current && muted.current.speaker)
      session.current.audible = false;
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
    simulatorError,
  };
}
