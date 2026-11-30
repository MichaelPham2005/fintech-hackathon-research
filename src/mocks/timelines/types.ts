import type { EventPayload } from '@/domain/self-test/events';
export interface MockTimelineContext {
  runId: string;
  epoch: number;
  startedAtMs: number;
}
export interface TimedMockEvent {
  atMs: number;
  payload: EventPayload;
}
export interface MockTimeline {
  fixtureVersion: string;
  events: TimedMockEvent[];
}
