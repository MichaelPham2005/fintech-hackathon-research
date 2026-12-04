import type { SelfTestService } from '@/domain/self-test/run';
import type { MockRunStore } from '@/mocks/mock-self-test-service';
import { createSelfTestService } from './composition-root';

// Server entry bundles share metadata through this bounded, expiring mock store.
const runtime = globalThis as typeof globalThis & {
  callShieldMockRuns?: MockRunStore;
};
runtime.callShieldMockRuns ??= new Map();
export const selfTestService: SelfTestService = createSelfTestService({
  mockRunStore: runtime.callShieldMockRuns,
});
