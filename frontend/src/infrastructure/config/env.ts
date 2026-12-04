import { z } from 'zod';

const flag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');
const httpUrl = z
  .url()
  .refine(
    (value) => ['http:', 'https:'].includes(new URL(value).protocol),
    'Expected an HTTP or HTTPS URL',
  );
const wsUrl = z
  .url()
  .refine(
    (value) => ['ws:', 'wss:'].includes(new URL(value).protocol),
    'Expected a WS or WSS URL',
  );
const schema = z.object({
  NEXT_PUBLIC_APP_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  NEXT_PUBLIC_API_BASE_URL: httpUrl.default('http://localhost:4000'),
  NEXT_PUBLIC_WS_BASE_URL: wsUrl.default('ws://localhost:4000'),
  NEXT_PUBLIC_DEFAULT_EXECUTION_MODE: z
    .enum(['ui_simulation', 'replay_real_pipeline', 'live_pipeline'])
    .default('replay_real_pipeline'),
  NEXT_PUBLIC_ENABLE_SELF_TEST: flag.prefault('true'),
  NEXT_PUBLIC_ENABLE_LIVE_TEST: flag.prefault('true'),
  NEXT_PUBLIC_ENABLE_DEMO_STAGE: flag,
});

export function parsePublicEnv(input: Record<string, unknown>) {
  const result = schema.safeParse(input);
  if (!result.success) {
    // Report names, never values (an invalid value can contain sensitive data).
    throw new Error(
      'Invalid environment configuration: ' +
        result.error.issues.map((issue) => issue.path.join('.')).join(', '),
    );
  }
  return result.data;
}

// Explicit references let Next.js inline public values consistently in browser builds.
export const env = parsePublicEnv({
  NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  NEXT_PUBLIC_WS_BASE_URL: process.env.NEXT_PUBLIC_WS_BASE_URL,
  NEXT_PUBLIC_DEFAULT_EXECUTION_MODE:
    process.env.NEXT_PUBLIC_DEFAULT_EXECUTION_MODE,
  NEXT_PUBLIC_ENABLE_SELF_TEST: process.env.NEXT_PUBLIC_ENABLE_SELF_TEST,
  NEXT_PUBLIC_ENABLE_LIVE_TEST: process.env.NEXT_PUBLIC_ENABLE_LIVE_TEST,
  NEXT_PUBLIC_ENABLE_DEMO_STAGE: process.env.NEXT_PUBLIC_ENABLE_DEMO_STAGE,
});
export const featureFlags = {
  selfTest: env.NEXT_PUBLIC_ENABLE_SELF_TEST,
  liveTest: env.NEXT_PUBLIC_ENABLE_LIVE_TEST,
  demoStage: env.NEXT_PUBLIC_ENABLE_DEMO_STAGE,
};
