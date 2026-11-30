import type { SelfTestRun, SelfTestService } from '@/domain/self-test/run';
import type { SelfTestState } from '@/domain/self-test/events';
import {
  MockSelfTestService,
  type MockRunStore,
} from '@/mocks/mock-self-test-service';

// Omit the server registry to give each Workspace provider an isolated adapter.
export function createSelfTestService(
  options: {
    mockRunStore?: MockRunStore;
    initialRun?: SelfTestRun;
    initialState?: SelfTestState;
  } = {},
): SelfTestService {
  return new MockSelfTestService({
    store: options.mockRunStore,
    initialRun: options.initialRun,
    initialState: options.initialState,
  });
}
