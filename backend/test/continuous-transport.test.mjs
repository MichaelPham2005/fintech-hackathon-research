import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { request } from 'node:http';
import { WebSocket } from 'ws';
import { createSelfTestServer } from '../dist/server.js';
import { loadAndCompileKnowledgeBase } from '../dist/ai-core/kb_compiler.js';

const controllerId = randomUUID();
async function setup(t, enabled = true, ttlMs = 30_000) {
  const streams = [];
  const app = createSelfTestServer({ allowedOrigin: 'https://frontend.example', ttlMs,
    knowledge: loadAndCompileKnowledgeBase(),
    extractor: { adapterId: 'test', promptVersion: 'test', extract: async () => { throw Error('offline'); } },
    streamingSpeech: enabled ? { open(transcript, error) {
      const stream = { transcript, error, frames: [], closed: false, writable: true,
        write(frame) { this.frames.push(Buffer.from(frame)); return this.writable; },
        close() { this.closed = true; } };
      streams.push(stream); return stream;
    } } : undefined,
  });
  app.server.listen(0, '127.0.0.1'); await once(app.server, 'listening');
  t.after(() => app.close());
  const base = 'http://127.0.0.1:' + app.server.address().port;
  const post = (path, body, token) => fetch(base + path, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Self-Test-Controller': controllerId, ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
  const owner = await (await post('/v1/self-test/runs', { scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: randomUUID() })).json();
  const prefix = '/v1/self-test/runs/' + owner.run.id;
  const command = body => post(prefix + '/continuous', body, owner.accessToken);
  async function connect(channel = 'audio') {
    const { ticket } = await (await post(prefix + '/ticket', { channel }, owner.accessToken)).json();
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/v1/self-test/events', { origin: 'https://frontend.example' });
    await once(ws, 'open'); ws.send(JSON.stringify({ ticket }));
    await once(ws, 'message'); return ws;
  }
  return { streams, command, connect, post, prefix, owner, base };
}
const start = { type: 'start', intervalMs: 3000, diagnostics: false };
const tick = () => new Promise(resolve => setTimeout(resolve, 30));

test('legacy bodyless POST ticket defaults to the event channel', async t => {
  const ctx = await setup(t);
  const response = await fetch(ctx.base + ctx.prefix + '/ticket', {
    method: 'POST', headers: { Authorization: 'Bearer ' + ctx.owner.accessToken },
  });
  assert.equal(response.status, 200);
  const { ticket } = await response.json();
  const ws = new WebSocket(ctx.base.replace('http:', 'ws:') + '/v1/self-test/events', { origin: 'https://frontend.example' });
  await once(ws, 'open'); ws.send(JSON.stringify({ ticket }));
  assert.equal(JSON.parse((await once(ws, 'message'))[0]).type, 'run.snapshot');
  ws.close();
});

test('empty streamed proxy request defaults to event ticket while nonempty untyped body rejects', async t => {
  const ctx = await setup(t);
  const chunked = await new Promise((resolve, reject) => {
    const req = request(ctx.base + ctx.prefix + '/ticket', {
      method: 'POST', headers: { Authorization: 'Bearer ' + ctx.owner.accessToken, 'Transfer-Encoding': 'chunked' },
    }, res => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', reject); req.end();
  });
  assert.equal(chunked, 200);
  const response = await fetch(ctx.base + ctx.prefix + '/ticket', {
    method: 'POST', headers: { Authorization: 'Bearer ' + ctx.owner.accessToken }, duplex: 'half',
    body: new ReadableStream({ start(controller) { setTimeout(() => controller.close(), 30); } }),
  });
  assert.equal(response.status, 200);
  const { ticket } = await response.json();
  const ws = new WebSocket(ctx.base.replace('http:', 'ws:') + '/v1/self-test/events', { origin: 'https://frontend.example' });
  await once(ws, 'open'); ws.send(JSON.stringify({ ticket }));
  assert.equal(JSON.parse((await once(ws, 'message'))[0]).type, 'run.snapshot'); ws.close();
  const invalid = await fetch(ctx.base + ctx.prefix + '/ticket', {
    method: 'POST', headers: { Authorization: 'Bearer ' + ctx.owner.accessToken }, duplex: 'half',
    body: new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([123, 125])); controller.close(); } }),
  });
  assert.equal(invalid.status, 415);
});

test('continuous cadence and availability validate before activation', async t => {
  const ctx = await setup(t, false);
  assert.equal((await ctx.command(start)).status, 503);
  assert.equal((await ctx.command({ ...start, intervalMs: 1000 })).status, 400);
  assert.equal((await ctx.post(ctx.prefix + '/continuous', start, 'wrong')).status, 401);
});

test('authenticated audio publisher coexists with events and forwards PCM only while active', async t => {
  const ctx = await setup(t);
  const events = await ctx.connect('events');
  const audio = await ctx.connect();
  assert.equal(ctx.streams.length, 0);
  assert.equal((await ctx.command(start)).status, 202);
  audio.send(Buffer.alloc(1280, 7)); await tick();
  assert.equal(ctx.streams.length, 1);
  assert.equal(ctx.streams[0].frames[0].length, 1280);
  ctx.streams[0].transcript({ spanId: 'test', revision: 1, startMs: 0, endMs: 40, text: 'Xin chào', isFinal: false });
  await tick();
  const res = await fetch(ctx.base + ctx.prefix, { headers: { Authorization: 'Bearer ' + ctx.owner.accessToken } });
  assert.ok((await res.json()).run.transcript.some(span => span.text === 'Xin chào'));
  assert.equal((await ctx.command({ type: 'stop' })).status, 202);
  assert.equal(ctx.streams[0].closed, true);
  assert.equal(events.readyState, WebSocket.OPEN);
  events.close();
});

for (const cause of ['socket', 'revoke', 'wrong_frame', 'backpressure', 'rate']) {
  test('continuous stream closes on ' + cause, async t => {
    const ctx = await setup(t);
    const ws = await ctx.connect(); await ctx.command(start);
    ws.send(Buffer.alloc(1280)); await tick();
    const provider = ctx.streams[0]; assert.ok(provider);
    if (cause === 'socket') ws.close();
    if (cause === 'revoke') await ctx.post(ctx.prefix + '/stop', {}, ctx.owner.accessToken);
    if (cause === 'wrong_frame') ws.send(Buffer.alloc(1278));
    if (cause === 'backpressure') { provider.writable = false; ws.send(Buffer.alloc(1280)); }
    if (cause === 'rate') for (let n = 0; n < 55; n++) ws.send(Buffer.alloc(1280));
    await tick(); assert.equal(provider.closed, true);
  });
}

test('audio before continuous start never reaches provider', async t => {
  const ctx = await setup(t); const ws = await ctx.connect();
  const closed = once(ws, 'close'); ws.send(Buffer.alloc(1280)); await closed;
  assert.equal(ctx.streams.length, 0);
});

test('continuous duration deadline closes provider at the fixed three-minute bound', async t => {
  const ctx = await setup(t, true, 300_000);
  const ws = await ctx.connect();
  const original = globalThis.setTimeout;
  let deadline;
  globalThis.setTimeout = (callback, delay, ...args) => {
    if (delay === 180_000) deadline = () => callback(...args);
    return original(callback, delay, ...args);
  };
  try {
    await ctx.command(start);
  } finally { globalThis.setTimeout = original; }
  ws.send(Buffer.alloc(1280)); await tick();
  assert.equal(typeof deadline, 'function');
  deadline();
  assert.equal(ctx.streams[0].closed, true);
});

test('owner expiry immediately closes the provider and suppresses late results', async t => {
  const ctx = await setup(t, true, 250);
  const ws = await ctx.connect(); await ctx.command(start);
  ws.send(Buffer.alloc(1280)); await tick();
  const provider = ctx.streams[0]; assert.ok(provider);
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.equal(provider.closed, true);
  provider.transcript({ spanId: 'late', revision: 1, startMs: 0, endMs: 40, text: 'late', isFinal: true });
  assert.equal((await ctx.command(start)).status, 401);
});

test('normal stop waits for the half-closed provider final before engine flush', async t => {
  const ctx = await setup(t);
  const ws = await ctx.connect(); await ctx.command(start);
  ws.send(Buffer.alloc(1280)); await tick();
  const provider = ctx.streams[0];
  let finishStarted = false, release;
  provider.finish = () => { finishStarted = true; return new Promise(resolve => { release = resolve; }); };
  const stopping = ctx.command({ type: 'stop' });
  await tick(); assert.equal(finishStarted, true); assert.equal(provider.closed, false);
  provider.transcript({ spanId: 'final', revision: 1, startMs: 0, endMs: 40, text: 'Final before flush', isFinal: true });
  release(); assert.equal((await stopping).status, 202);
  assert.equal(provider.closed, true);
  const response = await fetch(ctx.base + ctx.prefix, { headers: { Authorization: 'Bearer ' + ctx.owner.accessToken } });
  assert.ok((await response.json()).run.transcript.some(span => span.text === 'Final before flush'));
});

test('duplicate starts preserve the stream and concurrent stops share a single final flush', async t => {
  const ctx = await setup(t);
  const ws = await ctx.connect();
  assert.equal((await ctx.command(start)).status, 202);
  assert.equal((await ctx.command(start)).status, 202);
  assert.equal((await ctx.command({ ...start, intervalMs: 4000 })).status, 409);
  ws.send(Buffer.alloc(1280));
  await tick();
  assert.equal(ctx.streams.length, 1);
  const provider = ctx.streams[0];
  let release, finishes = 0;
  provider.finish = () => {
    finishes++;
    return new Promise(resolve => { release = resolve; });
  };
  const stops = [ctx.command({ type: 'stop' }), ctx.command({ type: 'stop' })];
  await tick();
  assert.equal(finishes, 1);
  assert.equal((await ctx.command(start)).status, 409);
  release();
  assert.deepEqual((await Promise.all(stops)).map(res => res.status), [202, 202]);
  assert.equal((await ctx.command({ type: 'stop' })).status, 202);
  assert.equal((await ctx.command(start)).status, 409);
});
