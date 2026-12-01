'use server';
import type { LaunchResult } from '@/domain/self-test/run';
import { featureFlags } from '@/infrastructure/config/env';
import { launchRun } from '@/infrastructure/self-test/launch-run';
import { selfTestService } from '@/infrastructure/self-test/self-test-service';
import { launchBackendRun } from '@/infrastructure/self-test/backend-service';

export async function createSelfTestRun(input: unknown): Promise<LaunchResult> {
  if (
    input &&
    typeof input === 'object' &&
    'mode' in input &&
    input.mode === 'replay_real_pipeline'
  )
    return launchBackendRun(input);
  return launchRun(input, selfTestService, featureFlags.selfTest);
}
