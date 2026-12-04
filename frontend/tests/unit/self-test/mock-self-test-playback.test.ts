import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MockSelfTestService,
  MOCK_RUN_TTL_MS,
  type MockScheduler,
} from '@/mocks/mock-self-test-service';
import {
  createSelfTestState,
  selfTestReducer,
} from '@/domain/self-test/reducer';
import type { SelfTestEvent } from '@/domain/self-test/events';
import { createSelfTestService } from '@/infrastructure/self-test/composition-root';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-30T00:00:00Z'));
});
afterEach(() => vi.useRealTimers());
async function setup(
  scenarioId = 'police-impersonation',
  scheduler?: MockScheduler,
) {
  const service = new MockSelfTestService({ scheduler });
  const run = await service.createRun({
    scenarioId,
    mode: 'ui_simulation',
    idempotencyKey: 'key',
  });
  const events: SelfTestEvent[] = [];
  const unsubscribe = service.subscribe(run.id, (event) => events.push(event));
  return { service, run, events, unsubscribe };
}
describe('mock domain playback', () => {
  it('streams a deterministic run into the same reducer used by every future panel', async () => {
    const { service, run, events } = await setup();
    let state = createSelfTestState(run);
    service.subscribe(run.id, (event) => {
      state = selfTestReducer(state, event);
    });
    await service.startRun(run.id);
    await vi.advanceTimersByTimeAsync(78000);
    expect(state.run).toEqual(await service.getRun(run.id));
    expect(state.run.status).toBe('completed');
    expect(state.run.mode).toBe('ui_simulation');
    expect(state.run.policyDecisions.map((decision) => decision.level)).toEqual(
      ['caution', 'warning', 'critical'],
    );
    expect(events.at(-1)?.type).toBe('run.completed');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('preserves position and remaining delay across pause/resume', async () => {
    const { service, run, events } = await setup();
    await service.startRun(run.id);
    await vi.advanceTimersByTimeAsync(500);
    await service.pauseRun(run.id);
    const before = events.length;
    await vi.advanceTimersByTimeAsync(10000);
    expect(events).toHaveLength(before);
    await service.resumeRun(run.id);
    const resumed = events.length;
    await vi.advanceTimersByTimeAsync(499);
    expect(events).toHaveLength(resumed);
    await vi.advanceTimersByTimeAsync(1);
    expect(events).toHaveLength(resumed + 1);
    const stageEvents = events.filter(
      (event) => event.type === 'stage.updated',
    );
    expect(stageEvents).toHaveLength(2);
    expect(stageEvents[1]).toMatchObject({
      stage: { id: 'audio_ingestion', status: 'complete' },
    });
    await service.stopRun(run.id);
  });
  it('steps exactly one structured event while remaining paused', async () => {
    const { service, run, events } = await setup();
    const first = await service.stepRun(run.id);
    expect(first.status).toBe('paused');
    expect(first.stages[0].status).toBe('active');
    const count = events.length;
    const second = await service.stepRun(run.id);
    expect(second.stages[0].status).toBe('complete');
    expect(events).toHaveLength(count + 1);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('resets a completed run to clean metadata and replays new epoch entity IDs', async () => {
    const { service, run, events } = await setup();
    await service.startRun(run.id);
    await vi.advanceTimersByTimeAsync(78000);
    const first = await service.getRun(run.id);
    const reset = await service.resetRun(run.id);
    expect(reset).toEqual(run);
    expect(events.at(-1)).toMatchObject({ type: 'run.reset', epoch: 1 });
    await service.startRun(run.id);
    await vi.advanceTimersByTimeAsync(78000);
    const second = await service.getRun(run.id);
    expect(second?.transcript).toHaveLength(first!.transcript.length);
    expect(second?.transcript[0].id).not.toBe(first!.transcript[0].id);
    expect(second?.policyDecisions.map((item) => item.level)).toEqual(
      first!.policyDecisions.map((item) => item.level),
    );
  });
  it('stop cancels playback, preserves partial data and requires reset to restart', async () => {
    const { service, run, events } = await setup();
    await service.startRun(run.id);
    await vi.advanceTimersByTimeAsync(20000);
    const before = await service.getRun(run.id);
    await service.stopRun(run.id);
    const count = events.length;
    await vi.advanceTimersByTimeAsync(100000);
    expect(events).toHaveLength(count);
    expect((await service.getRun(run.id))?.transcript).toEqual(
      before?.transcript,
    );
    expect((await service.getRun(run.id))?.status).toBe('stopped');
    await expect(service.startRun(run.id)).rejects.toThrow('Reset');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('ignores callbacks already queued before stop or reset', async () => {
    const callbacks: (() => void)[] = [];
    const scheduler = {
      set: (callback: () => void) => {
        callbacks.push(callback);
        return callbacks.length;
      },
      clear: vi.fn(),
    };
    const { service, run, events } = await setup(
      'police-impersonation',
      scheduler,
    );
    await service.startRun(run.id);
    const stale = callbacks[0];
    await service.stopRun(run.id);
    let count = events.length;
    stale();
    expect(events).toHaveLength(count);
    await service.resetRun(run.id);
    await service.startRun(run.id);
    count = events.length;
    stale();
    expect(events).toHaveLength(count);
    callbacks[1]();
    expect(events).toHaveLength(count + 1);
    await service.stopRun(run.id);
  });
  it.each(['run.started', 'run.resumed'] as const)(
    'respects subscriber stop during %s',
    async (type) => {
      const { service, run, events } = await setup();
      service.subscribe(run.id, (event) => {
        if (event.type === type) void service.stopRun(run.id);
      });
      await service.startRun(run.id);
      if (type === 'run.resumed') {
        await service.pauseRun(run.id);
        await service.resumeRun(run.id);
      }
      const count = events.length;
      await vi.advanceTimersByTimeAsync(100000);
      expect(events).toHaveLength(count);
      expect((await service.getRun(run.id))?.status).toBe('stopped');
      expect(vi.getTimerCount()).toBe(0);
    },
  );
  it('delivers snapshots, isolates consumer mutation/errors, and unsubscribes', async () => {
    const { service, run, events, unsubscribe } = await setup();
    expect(events[0]).toMatchObject({
      type: 'run.snapshot',
      run,
      stateVersion: 0,
    });
    service.subscribe(run.id, (event) => {
      if (event.type === 'stage.updated') event.stage.status = 'failed';
      throw new Error('Consumer failure');
    });
    await service.stepRun(run.id);
    expect((await service.getRun(run.id))?.stages[0].status).toBe('active');
    const count = events.length;
    unsubscribe();
    await service.stepRun(run.id);
    expect(events).toHaveLength(count);
  });
  it('expires active runs and cancels queued playback', async () => {
    const { service, run, events } = await setup();
    await service.startRun(run.id);
    vi.setSystemTime(Date.now() + MOCK_RUN_TTL_MS);
    expect(await service.getRun(run.id)).toBeNull();
    expect(events.at(-1)).toMatchObject({
      type: 'run.failed',
      code: 'RUN_EXPIRED',
    });
    const count = events.length;
    await vi.advanceTimersByTimeAsync(100000);
    expect(events).toHaveLength(count);
  });
  it('keeps independent adapter instances and runs isolated', async () => {
    const { service, run } = await setup();
    const other = await service.createRun({
      scenarioId: 'otp-negation',
      mode: 'ui_simulation',
      idempotencyKey: 'other',
    });
    await service.startRun(run.id);
    await vi.advanceTimersByTimeAsync(20000);
    expect((await service.getRun(other.id))?.status).toBe('ready');
    expect(await createSelfTestService().getRun(run.id)).toBeNull();
    await service.stopRun(run.id);
  });
  it('rejects unsupported timelines without moving ready state or creating timers', async () => {
    const { service, run } = await setup('family-emergency');
    await expect(service.startRun(run.id)).rejects.toThrow();
    expect((await service.getRun(run.id))?.status).toBe('ready');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('OTP timeline emits only INFO despite containing OTP words', async () => {
    const { service, run, events } = await setup('otp-negation');
    await service.startRun(run.id);
    await vi.advanceTimersByTimeAsync(42000);
    expect(
      events
        .filter((event) => event.type === 'policy.issued')
        .map((event) => event.decision.level),
    ).toEqual(['info']);
    expect((await service.getRun(run.id))?.status).toBe('completed');
  });
  it('continue, stop protection and end have distinct behavior and stop cannot emit more AI results', async () => {
    const { service, run, events } = await setup();
    await service.startRun(run.id);
    await vi.advanceTimersByTimeAsync(15000);
    await service.pauseRun(run.id);
    const continued = await service.applyUserDecision(
      run.id,
      'continue_protected',
    );
    expect(continued.status).toBe('playing');
    expect(continued.protectionStoppedAt).toBeUndefined();
    const stopped = await service.applyUserDecision(run.id, 'stop_protection');
    expect(stopped.status).toBe('playing');
    expect(stopped.protectionState).toBe('stopped');
    expect(stopped.endedAt).toBeUndefined();
    const afterStop = events.length;
    await vi.advanceTimersByTimeAsync(20000);
    expect(events).toHaveLength(afterStop);
    expect((await service.getRun(run.id))?.evidence).toEqual(stopped.evidence);
    await expect(
      service.applyUserDecision(run.id, 'continue_protected'),
    ).rejects.toThrow('Reset');
    const ended = await service.applyUserDecision(run.id, 'end_and_verify');
    expect(ended.status).toBe('stopped');
    expect(ended.endedAt).toBeDefined();
    expect(ended.userDecisions?.map((item) => item.action)).toEqual([
      'continue_protected',
      'stop_protection',
      'end_and_verify',
    ]);
    expect(vi.getTimerCount()).toBe(0);
    const reset = await service.resetRun(run.id);
    expect(reset.userDecisions).toBeUndefined();
    expect(reset.protectionStoppedAt).toBeUndefined();
  });
});
