import type { ScenarioDefinition } from '@/domain/self-test/scenario';
import type {
  CreateRunInput,
  FixturePreviewDefinition,
  SelfTestRun,
  SelfTestService,
  UserAction,
} from '@/domain/self-test/run';
import { pipelineStages } from '@/domain/shared/status';
import { MockScenarioCatalogueService } from '@/infrastructure/self-test/mock-scenario-service';
import { vi } from '@/i18n/vi';
import {
  createSelfTestState,
  selfTestReducer,
} from '@/domain/self-test/reducer';
import type {
  EventPayload,
  SelfTestEvent,
  SelfTestState,
} from '@/domain/self-test/events';
import { parseSelfTestEvent } from '@/infrastructure/self-test/event-validation';
import { createMockTimeline } from './timelines';
import type { MockTimeline } from './timelines/types';

export const MOCK_RUN_TTL_MS = 30 * 60 * 1000;
const MAX_RUNS = 256;
interface Playback {
  position: number;
  elapsedMs: number;
  timeline?: MockTimeline;
  timer?: unknown;
  scheduledAt?: number;
  token: number;
  running: boolean;
  serial: number;
  listeners: Set<(event: SelfTestEvent) => void>;
  queue: SelfTestEvent[];
  dispatching: boolean;
  disposed: boolean;
}
type StoredRun = {
  run: SelfTestRun;
  expiresAt: number;
  state?: SelfTestState;
  playback?: Playback;
};
export interface MockScheduler {
  set(callback: () => void, delayMs: number): unknown;
  clear(handle: unknown): void;
}
const defaultScheduler: MockScheduler = {
  set: (callback, delay) => {
    const timer = setTimeout(callback, delay);
    timer.unref?.();
    return timer;
  },
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};
export type MockRunStore = Map<string, StoredRun>;

export class MockSelfTestService
  extends MockScenarioCatalogueService
  implements SelfTestService
{
  private readonly store: MockRunStore;
  private readonly now: () => number;
  private readonly newId: () => string;
  private readonly scheduler: MockScheduler;
  constructor(
    options: {
      catalogue?: ScenarioDefinition[];
      store?: MockRunStore;
      now?: () => number;
      newId?: () => string;
      scheduler?: MockScheduler;
      initialRun?: SelfTestRun;
      initialState?: SelfTestState;
    } = {},
  ) {
    super(options.catalogue);
    this.store = options.store ?? new Map();
    this.now = options.now ?? Date.now;
    this.newId = options.newId ?? (() => crypto.randomUUID());
    this.scheduler = options.scheduler ?? defaultScheduler;
    if (options.initialRun) {
      const snapshot = parseSelfTestEvent({
        type: 'run.snapshot',
        run: options.initialRun,
        runId: options.initialRun.id,
        epoch: options.initialState?.epoch ?? 0,
        at: new Date(this.now()).toISOString(),
      });
      if (
        snapshot.type !== 'run.snapshot' ||
        snapshot.run.mode !== 'ui_simulation' ||
        (snapshot.run.status !== 'ready' && !options.initialState)
      )
        throw new Error('Mock hydration requires a ready simulation run');
      const run = structuredClone(snapshot.run);
      this.store.set('hydrated:' + run.id, {
        run,
        state: options.initialState
          ? { ...structuredClone(options.initialState), run }
          : createSelfTestState(run),
        expiresAt: this.now() + MOCK_RUN_TTL_MS,
      });
    }
  }
  async getFixturePreview(
    scenarioId: string,
  ): Promise<FixturePreviewDefinition | null> {
    const scenario = await this.getScenario(scenarioId);
    if (!scenario) return null;
    const excerpts = Object.hasOwn(vi.disclosure.excerpts, scenarioId)
      ? vi.disclosure.excerpts[
          scenarioId as keyof typeof vi.disclosure.excerpts
        ]
      : [];
    return {
      scenarioId,
      source: scenario.audioSource,
      durationMs: scenario.fixtureDurationMs,
      excerpts: [...excerpts],
      audioAvailable: false,
    };
  }
  private prune() {
    for (const [key, record] of this.store)
      if (record.expiresAt <= this.now()) {
        this.cancel(record, false);
        if (record.playback?.listeners.size)
          this.commit(record, {
            type: 'run.failed',
            code: 'RUN_EXPIRED',
            messageVi: vi.mockEngine.expired,
          });
        if (record.playback) {
          record.playback.disposed = true;
          record.playback.listeners.clear();
          record.playback.queue = [];
        }
        this.store.delete(key);
      }
  }
  async createRun(input: CreateRunInput): Promise<SelfTestRun> {
    if (input.mode !== 'ui_simulation')
      throw new Error('The mock service only supports UI simulation');
    if (!input.idempotencyKey)
      throw new Error('Run creation requires an idempotency key');
    const scenario = await this.getScenario(input.scenarioId);
    if (!scenario?.enabled || !scenario.executionModes.includes(input.mode))
      throw new Error('Scenario is unavailable');
    this.prune();
    const existing = this.store.get(input.idempotencyKey);
    if (existing) {
      if (
        existing.run.scenarioId !== input.scenarioId ||
        existing.run.mode !== input.mode
      )
        throw new Error('Idempotency key does not match the requested run');
      return structuredClone(existing.run);
    }
    // No await between lookup and insertion: concurrent retries share one run.
    const run: SelfTestRun = {
      id: this.newId(),
      scenarioId: scenario.id,
      mode: 'ui_simulation',
      status: 'ready',
      protectionState: 'not_started',
      transcript: [],
      evidence: [],
      observations: [],
      policyDecisions: [],
      stages: pipelineStages.map((id) => ({
        id,
        labelVi: vi.disclosure.pipeline[id],
        status: 'waiting',
      })),
    };
    if (this.store.size >= MAX_RUNS) {
      const key = this.store.keys().next().value!;
      const oldest = this.store.get(key)!;
      this.cancel(oldest, false);
      if (oldest.playback?.listeners.size)
        this.commit(oldest, {
          type: 'run.failed',
          code: 'RUN_EVICTED',
          messageVi: vi.mockEngine.expired,
        });
      if (oldest.playback) {
        oldest.playback.disposed = true;
        oldest.playback.listeners.clear();
        oldest.playback.queue = [];
      }
      this.store.delete(key);
    }
    this.store.set(input.idempotencyKey, {
      run,
      state: createSelfTestState(run),
      expiresAt: this.now() + MOCK_RUN_TTL_MS,
    });
    return structuredClone(run);
  }
  async getRun(runId: string): Promise<SelfTestRun | null> {
    this.prune();
    const record = [...this.store.values()].find(
      (record) => record.run.id === runId,
    );
    return record ? structuredClone(record.run) : null;
  }
  private context(record: StoredRun) {
    record.state ??= createSelfTestState(record.run);
    record.playback ??= {
      position: 0,
      elapsedMs: 0,
      token: 0,
      running: false,
      serial: record.state.stateVersion ?? 0,
      listeners: new Set(),
      queue: [],
      dispatching: false,
      disposed: false,
    };
    return { state: record.state, playback: record.playback };
  }
  private record(runId: string): StoredRun {
    this.prune();
    const record = [...this.store.values()].find(
      (item) => item.run.id === runId,
    );
    if (!record) throw new Error('Run does not exist or has expired');
    this.context(record);
    return record;
  }
  private cancel(record: StoredRun, measure = true) {
    const playback = record.playback;
    if (!playback) return;
    if (measure && playback.running && playback.scheduledAt !== undefined) {
      const next = playback.timeline?.events[playback.position];
      playback.elapsedMs = Math.min(
        next?.atMs ?? playback.elapsedMs,
        playback.elapsedMs + Math.max(0, this.now() - playback.scheduledAt),
      );
    }
    playback.token++;
    if (playback.timer !== undefined) this.scheduler.clear(playback.timer);
    playback.timer = undefined;
    playback.scheduledAt = undefined;
    playback.running = false;
  }
  private publish(record: StoredRun, event: SelfTestEvent) {
    const { playback } = this.context(record);
    playback.queue.push(event);
    if (playback.dispatching) return;
    playback.dispatching = true;
    try {
      while (playback.queue.length && !playback.disposed) {
        const next = playback.queue.shift()!;
        for (const listener of [...playback.listeners]) {
          if (playback.disposed) break;
          if (!playback.listeners.has(listener)) continue;
          try {
            listener(structuredClone(next));
          } catch {
            /* A consumer cannot interrupt the run or other subscribers. */
          }
        }
      }
    } finally {
      playback.dispatching = false;
    }
  }
  private commit(
    record: StoredRun,
    payload: EventPayload,
    epoch?: number,
  ): boolean {
    const { state, playback } = this.context(record);
    const version = ++playback.serial;
    const event = parseSelfTestEvent({
      ...payload,
      runId: record.run.id,
      epoch: epoch ?? state.epoch,
      at: new Date(this.now()).toISOString(),
      stateVersion: version,
      eventId: record.run.id + ':' + (epoch ?? state.epoch) + ':' + version,
    });
    const next = selfTestReducer(state, event);
    if (next === state) return false;
    record.state = next;
    record.run = next.run;
    this.publish(record, event);
    return true;
  }
  private prepare(record: StoredRun): MockTimeline {
    const { state, playback } = this.context(record);
    if (playback.timeline) return playback.timeline;
    const timeline = createMockTimeline(record.run.scenarioId, {
      runId: record.run.id,
      epoch: state.epoch,
      startedAtMs: this.now(),
    });
    timeline.events.forEach((item, index) => {
      if (
        !Number.isFinite(item.atMs) ||
        item.atMs < 0 ||
        (index > 0 && item.atMs < timeline.events[index - 1].atMs)
      )
        throw new Error('Invalid mock timeline ordering');
      parseSelfTestEvent({
        ...item.payload,
        runId: record.run.id,
        epoch: state.epoch,
        at: new Date(this.now() + item.atMs).toISOString(),
      });
    });
    playback.timeline = timeline;
    return timeline;
  }
  private consume(record: StoredRun) {
    const { playback } = this.context(record);
    const next = playback.timeline?.events[playback.position];
    if (!next) return;
    playback.position++;
    playback.elapsedMs = Math.max(playback.elapsedMs, next.atMs);
    if (
      !record.run.protectionStoppedAt ||
      next.payload.type === 'run.completed'
    )
      this.commit(record, next.payload);
    if (['completed', 'failed', 'stopped'].includes(record.run.status))
      this.cancel(record, false);
  }
  private schedule(record: StoredRun) {
    const { state, playback } = this.context(record);
    if (!playback.running || playback.timer !== undefined || playback.disposed)
      return;
    const next = playback.timeline?.events[playback.position];
    if (!next) return;
    const token = ++playback.token,
      epoch = state.epoch;
    playback.scheduledAt = this.now();
    playback.timer = this.scheduler.set(
      () => {
        this.prune();
        if (
          playback.disposed ||
          !playback.running ||
          playback.token !== token ||
          record.state?.epoch !== epoch
        )
          return;
        playback.timer = undefined;
        playback.scheduledAt = undefined;
        this.consume(record);
        this.schedule(record);
      },
      Math.max(0, next.atMs - playback.elapsedMs),
    );
  }
  async startRun(runId: string): Promise<void> {
    const record = this.record(runId),
      { playback } = this.context(record);
    if (playback.running) return;
    if (record.run.status !== 'ready')
      throw new Error('Reset the run before starting it again');
    const timeline = this.prepare(record);
    playback.running = true;
    this.commit(record, {
      type: 'run.started',
      fixtureVersion: timeline.fixtureVersion,
    });
    this.schedule(record);
  }
  async pauseRun(runId: string): Promise<void> {
    const record = this.record(runId);
    if (record.run.status === 'paused') return;
    if (!['playing', 'processing', 'degraded'].includes(record.run.status))
      throw new Error('Run cannot be paused');
    this.cancel(record);
    this.commit(record, { type: 'run.paused' });
  }
  async resumeRun(runId: string): Promise<void> {
    const record = this.record(runId),
      { playback } = this.context(record);
    if (playback.running) return;
    if (record.run.status !== 'paused') throw new Error('Run is not paused');
    if (!playback.timeline)
      throw new Error('Reset a restored run before resuming playback');
    playback.running = true;
    this.commit(record, { type: 'run.resumed' });
    this.schedule(record);
  }
  async stepRun(runId: string): Promise<SelfTestRun> {
    const record = this.record(runId);
    if (record.run.status === 'ready') {
      const timeline = this.prepare(record);
      this.commit(record, {
        type: 'run.started',
        fixtureVersion: timeline.fixtureVersion,
      });
      this.commit(record, { type: 'run.paused' });
    } else if (
      ['playing', 'processing', 'degraded'].includes(record.run.status)
    ) {
      this.cancel(record);
      this.commit(record, { type: 'run.paused' });
    }
    if (record.run.status !== 'paused')
      throw new Error('Run cannot advance in its current state');
    const { playback } = this.context(record);
    if (!playback.timeline?.events[playback.position])
      throw new Error('No timeline events remain');
    this.consume(record);
    return structuredClone(record.run);
  }
  async resetRun(runId: string): Promise<SelfTestRun> {
    const record = this.record(runId),
      { state, playback } = this.context(record);
    this.cancel(record, false);
    playback.position = 0;
    playback.elapsedMs = 0;
    playback.timeline = undefined;
    playback.queue = [];
    const run: SelfTestRun = {
      id: record.run.id,
      scenarioId: record.run.scenarioId,
      mode: 'ui_simulation',
      status: 'ready',
      protectionState: 'not_started',
      transcript: [],
      evidence: [],
      observations: [],
      policyDecisions: [],
      stages: pipelineStages.map((id) => ({
        id,
        labelVi: vi.disclosure.pipeline[id],
        status: 'waiting',
      })),
    };
    this.commit(record, { type: 'run.reset', run }, state.epoch + 1);
    return structuredClone(record.run);
  }
  async stopRun(runId: string): Promise<void> {
    const record = this.record(runId);
    this.cancel(record);
    if (['completed', 'stopped', 'failed'].includes(record.run.status)) return;
    this.commit(record, { type: 'run.stopped' });
  }
  async applyUserDecision(
    runId: string,
    action: UserAction,
  ): Promise<SelfTestRun> {
    const record = this.record(runId);
    if (['completed', 'stopped', 'failed'].includes(record.run.status)) {
      if (action === 'end_and_verify') return structuredClone(record.run);
      throw new Error('The run has already ended');
    }
    if (action === 'stop_protection' && record.run.protectionStoppedAt)
      return structuredClone(record.run);
    if (action === 'continue_protected' && record.run.protectionStoppedAt)
      throw new Error('Reset the run before enabling protection again');
    const { playback } = this.context(record);
    if (
      action === 'continue_protected' &&
      record.run.status === 'paused' &&
      !playback.timeline
    )
      throw new Error('Reset a restored run before continuing playback');
    if (action === 'end_and_verify') this.cancel(record);
    if (
      !this.commit(record, {
        type: 'user.decision',
        decision: {
          id: runId + ':decision:' + (playback.serial + 1),
          action,
          at: new Date(this.now()).toISOString(),
        },
      })
    )
      throw new Error('User decision is invalid for the current run');
    if (action === 'continue_protected' && record.run.status === 'paused')
      await this.resumeRun(runId);
    return structuredClone(record.run);
  }
  subscribe(
    runId: string,
    onEvent: (event: SelfTestEvent) => void,
  ): () => void {
    const record = this.record(runId),
      { state, playback } = this.context(record);
    playback.listeners.add(onEvent);
    const version = state.stateVersion ?? 0;
    try {
      onEvent(
        parseSelfTestEvent({
          type: 'run.snapshot',
          run: structuredClone(record.run),
          runId,
          epoch: state.epoch,
          at: new Date(this.now()).toISOString(),
          eventId: runId + ':' + state.epoch + ':snapshot:' + version,
          stateVersion: version,
        }),
      );
    } catch {
      /* Subscription state remains valid if a consumer throws. */
    }
    return () => {
      playback.listeners.delete(onEvent);
    };
  }
}
