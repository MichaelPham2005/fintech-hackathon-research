import { createPoliceTimeline } from './police-impersonation';
import { SelfTestPlaybackUnavailableError } from '@/domain/self-test/run';
import { createOtpTimeline } from './otp-negation';
import type { MockTimeline, MockTimelineContext } from './types';
export function createMockTimeline(
  scenarioId: string,
  context: MockTimelineContext,
): MockTimeline {
  if (scenarioId === 'police-impersonation')
    return createPoliceTimeline(context);
  if (scenarioId === 'otp-negation') return createOtpTimeline(context);
  throw new SelfTestPlaybackUnavailableError();
}
