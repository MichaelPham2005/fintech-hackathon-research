'use client';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type {
  SelfTestRun,
  SelfTestService,
  UserAction,
} from '@/domain/self-test/run';
import { SelfTestPlaybackUnavailableError } from '@/domain/self-test/run';
import {
  createSelfTestState,
  selfTestReducer,
} from '@/domain/self-test/reducer';
import { createSelfTestService } from '@/infrastructure/self-test/composition-root';
import { browserRunSnapshots } from '@/infrastructure/self-test/run-snapshots';
import {
  BackendSelfTestClient,
  type TurnCommand,
} from '@/infrastructure/self-test/backend-client';

export type PlaybackAction =
  | 'play'
  | 'pause'
  | 'resume'
  | 'reset'
  | 'restart'
  | 'step'
  | 'stop'
  | UserAction;
export function useSelfTestRun(initialRun: SelfTestRun) {
  const [seed] = useState(initialRun);
  const [state, dispatch] = useReducer(
    selfTestReducer,
    initialRun,
    createSelfTestState,
  );
  const service = useRef<SelfTestService | null>(null);
  const backend = useRef<BackendSelfTestClient | null>(null);
  const retryCommand = useRef<TurnCommand | null>(null);
  const inFlight = useRef(false);
  const lastAction = useRef<PlaybackAction>('play');
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [restored, setRestored] = useState(false);
  const [snapshotAvailable, setSnapshotAvailable] = useState(true);
  const snapshotSaved = useRef(true);
  useEffect(() => {
    if (seed.mode === 'replay_real_pipeline') {
      const client = new BackendSelfTestClient(seed.id);
      backend.current = client;
      const unsubscribe = client.subscribe(dispatch, setReady, () =>
        setUnavailable(true),
      );
      return () => {
        unsubscribe();
        backend.current = null;
      };
    }
    const repository = browserRunSnapshots();
    const saved = repository.load(seed.id, seed.scenarioId);
    let current = saved ?? createSelfTestState(seed);
    let needsRestart =
      !!saved &&
      !['ready', 'stopped', 'completed', 'failed'].includes(saved.run.status);
    if (needsRestart)
      current = selfTestReducer(current, {
        type: 'run.snapshot',
        run: { ...current.run, status: 'paused' },
        runId: seed.id,
        epoch: current.epoch,
        at: new Date().toISOString(),
        stateVersion: (current.stateVersion ?? 0) + 1,
      });
    const adapter = createSelfTestService({
      initialRun: current.run,
      initialState: saved ? current : undefined,
    });
    service.current = adapter;
    const unsubscribe = adapter.subscribe(seed.id, (event) => {
      current = selfTestReducer(current, event);
      if (event.type === 'run.reset') needsRestart = false;
      dispatch(event);
      setRestored(needsRestart);
      snapshotSaved.current = repository.save(current);
      setSnapshotAvailable(snapshotSaved.current);
      setReady(true);
    });
    return () => {
      service.current = null;
      unsubscribe();
      void adapter.stopRun(seed.id).catch(() => undefined);
    };
  }, [seed]);
  const sendTurn = useCallback(async (command: TurnCommand) => {
    const client = backend.current;
    if (!client || inFlight.current) return false;
    inFlight.current = true;
    setPending(true);
    setError(false);
    retryCommand.current = command;
    try {
      await client.turn(command);
      retryCommand.current = null;
      return true;
    } catch {
      if (backend.current === client) setError(true);
      return false;
    } finally {
      inFlight.current = false;
      if (backend.current === client) setPending(false);
    }
  }, []);
  const sendAudio = async (pcm: Uint8Array<ArrayBuffer>, key: string) => {
    const client = backend.current;
    if (!client) throw new Error('Session unavailable');
    await client.audio(pcm, key);
  };
  const execute = useCallback(
    async (action: PlaybackAction): Promise<boolean> => {
      if (backend.current) {
        const type = action === 'end_and_verify' ? 'finish' : action;
        if (
          type === 'finish' ||
          type === 'continue_protected' ||
          type === 'stop_protection'
        )
          return sendTurn({ type, commandId: crypto.randomUUID() });
        return false;
      }
      const adapter = service.current;
      if (!adapter || inFlight.current) return false;
      inFlight.current = true;
      lastAction.current = action;
      setPending(true);
      setError(false);
      try {
        if (action === 'restart') {
          await adapter.resetRun(seed.id);
          await adapter.startRun(seed.id);
        } else if (
          ['continue_protected', 'stop_protection', 'end_and_verify'].includes(
            action,
          )
        )
          await adapter.applyUserDecision(seed.id, action as UserAction);
        else {
          const methods = {
            play: 'startRun',
            pause: 'pauseRun',
            resume: 'resumeRun',
            reset: 'resetRun',
            step: 'stepRun',
            stop: 'stopRun',
          } as const;
          await adapter[methods[action as keyof typeof methods]](seed.id);
        }
        return true;
      } catch (error) {
        if (
          error instanceof SelfTestPlaybackUnavailableError &&
          service.current === adapter
        )
          setUnavailable(true);
        if (service.current === adapter) setError(true);
        return false;
      } finally {
        inFlight.current = false;
        if (service.current === adapter) setPending(false);
      }
    },
    [seed.id, sendTurn],
  );
  return {
    state,
    execute,
    pending,
    ready,
    error,
    unavailable,
    restored,
    snapshotAvailable,
    hasSnapshot: () => snapshotSaved.current,
    retry: () =>
      retryCommand.current
        ? sendTurn(retryCommand.current)
        : execute(lastAction.current),
    sendTurn,
    sendAudio,
    purge: async () => {
      const client = backend.current;
      if (!client) throw new Error('Session unavailable');
      await client.stop();
    },
  };
}
