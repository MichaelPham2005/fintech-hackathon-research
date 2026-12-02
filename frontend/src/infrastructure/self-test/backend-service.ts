import 'server-only';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { env, featureFlags } from '@/infrastructure/config/env';
import type { LaunchResult } from '@/domain/self-test/run';
import { parseSelfTestEvent } from './event-validation';

const base =
  (
    process.env.CALLSHIELD_INTERNAL_API_URL ?? env.NEXT_PUBLIC_API_BASE_URL
  ).replace(/\/$/, '') + '/v1/self-test/runs';
const launch = z.object({
  scenarioId: z.enum([
    'police-impersonation',
    'family-emergency',
    'scholarship-fee',
    'otp-negation',
    'reported-scam',
    'speaker-correction',
    'insufficient-evidence',
    'ai-degraded',
  ]),
  mode: z.literal('replay_real_pipeline'),
  consentAccepted: z.literal(true),
  idempotencyKey: z.uuid(),
});
const cookieName = (id: string) => 'callshield-run-' + id;
const enabled = () =>
  featureFlags.selfTest &&
  env.NEXT_PUBLIC_DEFAULT_EXECUTION_MODE === 'replay_real_pipeline';

export async function launchBackendRun(input: unknown): Promise<LaunchResult> {
  const parsed = launch.safeParse(input);
  if (!enabled() || !parsed.success)
    return { status: 'error', code: 'unavailable' };
  try {
    const { scenarioId, consentAccepted, idempotencyKey } = parsed.data;
    const response = await fetch(base, {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenarioId, consentAccepted, idempotencyKey }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error('create');
    const data = z
      .object({
        run: z.object({
          id: z.uuid(),
          scenarioId: z.literal(scenarioId),
          mode: z.literal('replay_real_pipeline'),
        }),
        accessToken: z.string().min(16),
      })
      .parse(await response.json());
    (await cookies()).set(cookieName(data.run.id), data.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 30 * 60,
    });
    return { status: 'success', runId: data.run.id };
  } catch {
    return { status: 'error', code: 'failed' };
  }
}

export async function requestOwnedRun(
  id: string,
  suffix:
    | ''
    | '/audio'
    | '/turns'
    | '/ticket'
    | '/stop'
    | '/traces'
    | '/continuous'
    | '/caller-reply',
  prepareRequest: () => RequestInit & { duplex?: 'half' } = () => ({}),
) {
  if (!enabled() || !z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const token = (await cookies()).get(cookieName(id))?.value;
  if (!token) return new Response(null, { status: 403 });
  // Creating the forward stream starts reading the incoming request.
  const init = prepareRequest();
  const headers = new Headers(init.headers);
  headers.set('Authorization', 'Bearer ' + token);
  return fetch(base + '/' + id + suffix, {
    ...init,
    cache: 'no-store',
    redirect: 'error',
    headers,
    signal: init.signal ?? AbortSignal.timeout(12_000),
  });
}
export async function getBackendRun(id: string) {
  try {
    const response = await requestOwnedRun(id, '');
    if (!response.ok) return null;
    const event = parseSelfTestEvent(await response.json());
    return event.type === 'run.snapshot' &&
      event.runId === id &&
      event.run.mode === 'replay_real_pipeline'
      ? event.run
      : null;
  } catch {
    return null;
  }
}
