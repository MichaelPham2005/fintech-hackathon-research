import type { LiveTestService } from '@/domain/live-test/service';
import {
  MockLiveTestService,
  type MockLiveTestOptions,
} from '@/mocks/mock-live-test-service';

// Each caller owns an isolated authority emulator. Real transport is not wired yet.
export function createLiveTestService(
  options: MockLiveTestOptions = {},
): LiveTestService {
  return new MockLiveTestService(options);
}

export function reuseLiveTestService(
  existing?: LiveTestService,
): LiveTestService {
  const service = existing ?? createLiveTestService();
  // Hot reload must update mock commands without discarding existing rooms and credentials.
  if (
    service.constructor.name === MockLiveTestService.name &&
    Object.getPrototypeOf(service) !== MockLiveTestService.prototype
  )
    Object.setPrototypeOf(service, MockLiveTestService.prototype);
  return service;
}
