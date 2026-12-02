import { expect, it, vi } from 'vitest';
vi.mock('@/infrastructure/config/env', () => ({
  env: { NEXT_PUBLIC_DEFAULT_EXECUTION_MODE: 'replay_real_pipeline' },
}));
import { mockScenarioCatalogue } from '@/mocks/scenario-catalogue';
import { parseScenarioCatalogue } from '@/infrastructure/self-test/scenario-schema';

it('live configuration only launches scenarios with real scripts and backend support', () => {
  const scenarios = parseScenarioCatalogue(mockScenarioCatalogue);
  expect(
    scenarios.filter((item) => item.enabled).map((item) => item.id),
  ).toEqual(['police-impersonation', 'otp-negation']);
  expect(
    scenarios
      .filter((item) => item.enabled)
      .every(
        (item) =>
          item.executionModes.length === 1 &&
          item.executionModes[0] === 'replay_real_pipeline',
      ),
  ).toBe(true);
});
