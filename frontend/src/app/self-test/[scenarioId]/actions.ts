'use server';
import type { LaunchResult } from '@/domain/self-test/run';
import { featureFlags } from '@/infrastructure/config/env';
import { launchRun } from '@/infrastructure/self-test/launch-run';
import { selfTestService } from '@/infrastructure/self-test/self-test-service';

export async function createSelfTestRun(input: unknown): Promise<LaunchResult> {
  return launchRun(input, selfTestService, featureFlags.selfTest);
}
