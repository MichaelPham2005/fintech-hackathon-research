import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConcurrencyGate, limitSemanticExtractor } from '../dist/concurrency.js';

const tick = () => new Promise(resolve => setImmediate(resolve));
const request = (callId, signal) => ({
  callId, consentEpoch: 1, recentSpans: [], priorActiveFindings: [],
  timeoutMs: 1000, signal,
});
const response = {
  ok: false, httpStatus: 503, timedOut: false, rateLimited: false,
  errorCode: 'TEST_OFFLINE', wireValid: false, canonicalExtractionJson: null,
  retractedTargets: [], inputTokens: 0, outputTokens: 0, thoughtsTokens: 0,
  providerLatencyMs: 0,
};

test('bounded FIFO removes cancelled waiters and never releases a permit twice', async () => {
  const gate = new ConcurrencyGate(1, 3);
  const release = gate.tryAcquire();
  const controller = new AbortController();
  const cancelled = gate.acquire(controller.signal, 1000);
  const next = gate.acquire(undefined, 1000);
  const last = gate.acquire(undefined, 1000);
  await assert.rejects(gate.acquire(undefined, 1000), { code: 'CAPACITY_EXCEEDED' });
  const rejection = assert.rejects(cancelled, { name: 'AbortError' });
  controller.abort();
  await rejection;
  release();
  const releaseNext = await next;
  release();
  assert.equal(gate.tryAcquire(), undefined, 'an old release cannot free the next owner');
  releaseNext();
  const releaseLast = await last;
  assert.equal(gate.tryAcquire(), undefined, 'queued work keeps FIFO priority over new arrivals');
  releaseLast();
  const reused = gate.tryAcquire();
  assert.equal(typeof reused, 'function');
  reused();
});

test('expired queue entries never take a provider slot', async () => {
  const gate = new ConcurrencyGate(1, 1);
  const release = gate.tryAcquire();
  await assert.rejects(gate.acquire(undefined, 15), { code: 'QUEUE_TIMEOUT' });
  release();
  const reused = gate.tryAcquire();
  assert.equal(typeof reused, 'function');
  reused();
});

test('AI shares slots across calls, deducts queue time and holds an aborted provider until settlement', async () => {
  const calls = [];
  let active = 0, peak = 0;
  const adapter = limitSemanticExtractor({
    adapterId: 'test', promptVersion: 'test',
    extract(req) {
      active++;
      peak = Math.max(peak, active);
      const deferred = Promise.withResolvers();
      calls.push({ req, ...deferred });
      return deferred.promise.finally(() => active--);
    },
  }, new ConcurrencyGate(1, 1));
  const firstController = new AbortController();
  const first = adapter.extract(request('first', firstController.signal));
  await tick();
  firstController.abort();
  const second = adapter.extract(request('second'));
  const overflow = await adapter.extract(request('third'));
  assert.equal(overflow.errorCode, 'AI_CAPACITY_EXCEEDED');
  assert.equal(overflow.ok, false);
  assert.equal(overflow.usageAvailable, false);
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(calls.length, 1, 'abort is not proof the physical provider stopped');
  calls[0].resolve(response);
  await first;
  await tick();
  assert.equal(calls.length, 2);
  assert.ok(calls[1].req.timeoutMs < 990, 'queueing cannot reset the original deadline');
  calls[1].resolve(response);
  const result = await second;
  assert.ok(result.admissionWaitMs >= 20);
  assert.equal(peak, 1);
});

test('AI cancels queued calls and rejects work without a usable deadline before dispatch', async () => {
  const gate = new ConcurrencyGate(1, 1);
  const release = gate.tryAcquire();
  let calls = 0;
  const adapter = limitSemanticExtractor({
    adapterId: 'test', promptVersion: 'test',
    async extract() { calls++; return response; },
  }, gate);
  const controller = new AbortController();
  const cancelled = adapter.extract(request('cancelled', controller.signal));
  const rejection = assert.rejects(cancelled, { name: 'AbortError' });
  controller.abort();
  await rejection;
  const expired = await adapter.extract({ ...request('expired'), timeoutMs: 365 });
  assert.equal(expired.errorCode, 'AI_QUEUE_TIMEOUT');
  release();
  assert.equal(calls, 0);
  assert.equal((await adapter.extract({ ...request('too-short'), timeoutMs: 349 })).errorCode, 'AI_QUEUE_TIMEOUT');
  assert.equal((await adapter.extract(request('fresh'))).errorCode, 'TEST_OFFLINE');
  assert.equal(calls, 1);
});
