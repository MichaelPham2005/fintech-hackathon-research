'use server';

import { launchBackendRun } from '@/infrastructure/self-test/backend-service';

export async function createEngineTestRun(input: unknown) {
  return launchBackendRun(input);
}
