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
  const execute = useCallback(
    async (action: PlaybackAction): Promise<boolean> => {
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
    [seed.id],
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
    retry: () => execute(lastAction.current),
  };
}
