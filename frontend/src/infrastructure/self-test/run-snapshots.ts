import type { SelfTestState } from '@/domain/self-test/events';
import {
  createSelfTestState,
  selfTestReducer,
} from '@/domain/self-test/reducer';
import { parseSelfTestEvent } from './event-validation';

const PREFIX = 'callshield:self-test:v1:';
const TTL_MS = 30 * 60 * 1000;
const LIMIT = 12;
export interface RunSnapshotRepository {
  load(runId: string, scenarioId: string): SelfTestState | null;
  save(state: SelfTestState): boolean;
}
export class BrowserRunSnapshotRepository implements RunSnapshotRepository {
  constructor(
    private readonly storage: Storage,
    private readonly now = Date.now,
  ) {}
  load(runId: string, scenarioId: string): SelfTestState | null {
    try {
      const raw = this.storage.getItem(PREFIX + runId);
      if (!raw) return null;
      const item = JSON.parse(raw) as { savedAt?: unknown; event?: unknown };
      if (
        typeof item.savedAt !== 'number' ||
        item.savedAt > this.now() ||
        this.now() - item.savedAt >= TTL_MS
      ) {
        this.storage.removeItem(PREFIX + runId);
        return null;
      }
      const event = parseSelfTestEvent(item.event);
      if (
        event.type !== 'run.snapshot' ||
        event.run.id !== runId ||
        event.runId !== runId ||
        event.run.scenarioId !== scenarioId ||
        event.run.mode !== 'ui_simulation'
      )
        return null;
      const state = createSelfTestState(
        {
          ...event.run,
          status: 'ready',
          protectionState: 'not_started',
          transcript: [],
          evidence: [],
          observations: [],
          policyDecisions: [],
          userDecisions: undefined,
          protectionStoppedAt: undefined,
          degradation: undefined,
          degradationHistory: undefined,
        },
        event.epoch,
      );
      return selfTestReducer(state, event);
    } catch {
      return null;
    }
  }
  save(state: SelfTestState): boolean {
    if (state.run.mode !== 'ui_simulation') return false;
    try {
      const keys = Array.from({ length: this.storage.length }, (_, index) =>
        this.storage.key(index),
      ).filter((key): key is string => !!key?.startsWith(PREFIX));
      const key = PREFIX + state.run.id;
      if (!keys.includes(key) && keys.length >= LIMIT)
        this.storage.removeItem(keys[0]);
      const event = parseSelfTestEvent({
        type: 'run.snapshot',
        run: state.run,
        runId: state.run.id,
        epoch: state.epoch,
        at: new Date(this.now()).toISOString(),
        stateVersion: state.stateVersion,
        eventId:
          state.run.id +
          ':saved:' +
          state.epoch +
          ':' +
          (state.stateVersion ?? 0),
      });
      this.storage.setItem(key, JSON.stringify({ savedAt: this.now(), event }));
      return true;
    } catch {
      return false;
    }
  }
}
export function browserRunSnapshots(): RunSnapshotRepository {
  try {
    return new BrowserRunSnapshotRepository(window.sessionStorage);
  } catch {
    return { load: () => null, save: () => false };
  }
}
