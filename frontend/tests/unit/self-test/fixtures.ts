import { MockSelfTestService } from '@/mocks/mock-self-test-service';
import {
  createSelfTestState,
  selfTestReducer,
} from '@/domain/self-test/reducer';
import { createMockTimeline } from '@/mocks/timelines';
import type { SelfTestState } from '@/domain/self-test/events';
import type { UserAction } from '@/domain/self-test/run';
export async function scenarioState(
  scenarioId = 'police-impersonation',
  untilMs = 77000,
) {
  const run = await new MockSelfTestService().createRun({
    scenarioId,
    mode: 'ui_simulation',
    idempotencyKey: crypto.randomUUID(),
  });
  const start = Date.parse('2026-11-30T00:00:00Z');
  let version = 1;
  let state = selfTestReducer(createSelfTestState(run), {
    type: 'run.started',
    runId: run.id,
    epoch: 0,
    at: new Date(start).toISOString(),
    stateVersion: version,
  });
  for (const item of createMockTimeline(scenarioId, {
    runId: run.id,
    epoch: 0,
    startedAtMs: start,
  }).events.filter((item) => item.atMs <= untilMs))
    state = selfTestReducer(state, {
      ...item.payload,
      runId: run.id,
      epoch: 0,
      at: new Date(start + item.atMs).toISOString(),
      stateVersion: ++version,
      eventId: 'fixture:' + version,
    });
  return state;
}
export function decide(
  state: SelfTestState,
  action: UserAction,
  id = crypto.randomUUID(),
) {
  const at = new Date(
    Date.parse(state.lastEventAt ?? '2026-11-30T00:00:00Z') + 1,
  ).toISOString();
  return selfTestReducer(state, {
    type: 'user.decision',
    decision: { id, action, at },
    runId: state.run.id,
    epoch: state.epoch,
    at,
    stateVersion: (state.stateVersion ?? 0) + 1,
  });
}
