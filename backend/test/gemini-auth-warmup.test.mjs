import test from 'node:test';
import assert from 'node:assert/strict';
import { GoogleAuth } from 'google-auth-library';
import { GeminiCompactExtractorAdapter } from '../dist/ai-core/gemini_adapter.js';

const tick = () => new Promise((resolve) => setImmediate(resolve));
const request = () => ({ callId: 'warmup-test', consentEpoch: 1,
  recentSpans: [], priorActiveFindings: [], timeoutMs: 1000 });
function stub(t, getClient) {
  const original = GoogleAuth.prototype.getClient;
  const fetch = globalThis.fetch;
  GoogleAuth.prototype.getClient = getClient;
  globalThis.fetch = async () => new Response('{}', { status: 200 });
  t.after(() => { GoogleAuth.prototype.getClient = original; globalThis.fetch = fetch; });
}
const adapter = () => new GeminiCompactExtractorAdapter({
  provider: 'vertex', vertexProject: 'test-project', fallbackProvider: 'none',
});

test('Vertex resolves credentials and warms token before first extraction, reusing client', async (t) => {
  let clients = 0;
  let tokens = 0;
  stub(t, async () => { clients++; return { async getAccessToken() { tokens++; return { token: 'test' }; } }; });
  const instance = adapter();
  await tick();
  assert.equal(clients, 1);
  assert.equal(tokens, 1);
  await instance.extract(request());
  await instance.extract(request());
  assert.equal(clients, 1);
  assert.equal(tokens, 3);
});

test('failed credential warmup is handled and retried on demand', async (t) => {
  let attempts = 0;
  stub(t, async () => {
    if (++attempts === 1) throw new Error('temporary credentials unavailable');
    return { async getAccessToken() { return { token: 'test' }; } };
  });
  const instance = adapter();
  await tick();
  assert.equal(attempts, 1);
  await instance.extract(request());
  assert.equal(attempts, 2);
});

test('revoked extraction never dispatches after credential warmup completes', async (t) => {
  let release;
  let fetches = 0;
  stub(t, () => new Promise((resolve) => { release = () => resolve({
    async getAccessToken() { return { token: 'test' }; },
  }); }));
  globalThis.fetch = async () => { fetches++; return new Response('{}'); };
  const instance = adapter();
  const controller = new AbortController();
  const pending = instance.extract({ ...request(), signal: controller.signal });
  await tick();
  controller.abort();
  release();
  await pending;
  assert.equal(fetches, 0);
});
