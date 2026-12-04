import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from '@/infrastructure/config/env';
describe('public environment', () => {
  it('enables Self-Test and Live Test entry by default while keeping Auto Demo off', () => {
    const env = parsePublicEnv({});
    expect(env.NEXT_PUBLIC_ENABLE_SELF_TEST).toBe(true);
    expect(env.NEXT_PUBLIC_ENABLE_LIVE_TEST).toBe(true);
    expect(env.NEXT_PUBLIC_ENABLE_DEMO_STAGE).toBe(false);
    expect(env.NEXT_PUBLIC_DEFAULT_EXECUTION_MODE).toBe('replay_real_pipeline');
  });
  it('parses false as false rather than coercing a truthy string', () => {
    expect(
      parsePublicEnv({ NEXT_PUBLIC_ENABLE_LIVE_TEST: 'false' })
        .NEXT_PUBLIC_ENABLE_LIVE_TEST,
    ).toBe(false);
    expect(
      parsePublicEnv({ NEXT_PUBLIC_ENABLE_SELF_TEST: 'false' })
        .NEXT_PUBLIC_ENABLE_SELF_TEST,
    ).toBe(false);
    expect(
      parsePublicEnv({ NEXT_PUBLIC_ENABLE_SELF_TEST: 'true' })
        .NEXT_PUBLIC_ENABLE_SELF_TEST,
    ).toBe(true);
  });
  it.each(['yes', '1', '', 'TRUE'])('rejects invalid flag %s', (value) => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_ENABLE_LIVE_TEST: value }),
    ).toThrow('NEXT_PUBLIC_ENABLE_LIVE_TEST');
  });
  it.each([
    { NEXT_PUBLIC_API_BASE_URL: 'javascript:alert(1)' },
    { NEXT_PUBLIC_WS_BASE_URL: 'https://example.com' },
    { NEXT_PUBLIC_DEFAULT_EXECUTION_MODE: 'replay' },
    { NEXT_PUBLIC_APP_ENV: 'unknown' },
  ])('rejects invalid configuration without disclosing values', (input) => {
    expect(() => parsePublicEnv(input)).toThrow(
      'Invalid environment configuration',
    );
    expect(() => parsePublicEnv(input)).not.toThrow(Object.values(input)[0]);
  });
});
