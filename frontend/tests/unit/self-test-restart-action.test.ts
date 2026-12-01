import { beforeEach, expect, it, vi } from 'vitest';
import { restartSelfTestRun } from '@/app/self-test/[scenarioId]/actions';
import { scenarioState } from './self-test-fixture';
const backend = vi.hoisted(() => ({ get: vi.fn(), launch: vi.fn() }));
vi.mock('@/infrastructure/self-test/backend-service', () => ({
  getBackendRun: backend.get,
  launchBackendRun: backend.launch,
}));
beforeEach(() => vi.clearAllMocks());
it('rejects restart without ownership and never launches from an active run', async () => {
  backend.get.mockResolvedValueOnce(null);
  expect(await restartSelfTestRun(crypto.randomUUID())).toBeNull();
  backend.get.mockResolvedValueOnce({
    ...(await scenarioState('police-impersonation', -1)).run,
    status: 'playing',
  });
  expect(await restartSelfTestRun(crypto.randomUUID())).toBeNull();
  expect(backend.launch).not.toHaveBeenCalled();
});
it('uses the owned scenario and fresh consent to create a new session', async () => {
  const previous = {
    ...(await scenarioState('police-impersonation', -1)).run,
    status: 'completed',
    mode: 'replay_real_pipeline',
  };
  const fresh = { ...previous, id: crypto.randomUUID(), status: 'ready' };
  backend.get.mockResolvedValueOnce(previous).mockResolvedValueOnce(fresh);
  backend.launch.mockResolvedValueOnce({ status: 'success', runId: fresh.id });
  expect(await restartSelfTestRun(previous.id)).toEqual(fresh);
  expect(backend.get).toHaveBeenNthCalledWith(1, previous.id);
  expect(backend.get).toHaveBeenNthCalledWith(2, fresh.id);
  expect(backend.launch).toHaveBeenCalledWith({
    scenarioId: previous.scenarioId,
    mode: 'replay_real_pipeline',
    consentAccepted: true,
    idempotencyKey: expect.any(String),
  });
});
it('returns no new session when creation fails', async () => {
  backend.get.mockResolvedValueOnce({
    ...(await scenarioState('police-impersonation', -1)).run,
    status: 'completed',
  });
  backend.launch.mockResolvedValueOnce({ status: 'error', code: 'failed' });
  expect(await restartSelfTestRun(crypto.randomUUID())).toBeNull();
  expect(backend.get).toHaveBeenCalledOnce();
});
