import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { request } from 'node:http';
import { WebSocket } from 'ws';
import { createSelfTestServer } from '../dist/server.js';
import { loadAndCompileKnowledgeBase } from '../dist/ai-core/kb_compiler.js';

const origin = 'https://frontend.example';
async function setup(t, options = {}) {
  const app = createSelfTestServer({
    allowedOrigin: origin,
    knowledge: loadAndCompileKnowledgeBase(),
    extractor: { adapterId: 'test', promptVersion: 'test', extract: async () => { throw Error('offline'); } },
    ...options,
  });
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  t.after(() => app.close());
  const base = 'http://127.0.0.1:' + app.server.address().port;
  const post = (path, body, token) => fetch(base + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(body),
  });
  const create = async (key = randomUUID()) => {
    const res = await post('/v1/self-test/runs', { scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: key });
    assert.ok(res.ok);
    return res.json();
  };
  const connect = async ticket => {
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/v1/self-test/events', { origin });
    await once(ws, 'open');
    ws.send(JSON.stringify({ ticket }));
    return ws;
  };
  return { base, post, create, connect, server: app.server };
}

test('create is idempotent, snapshots require the matching owner, and consent is explicit', async t => {
  const { base, post, create } = await setup(t);
  const key = randomUUID();
  const owner = await create(key);
  assert.deepEqual(await create(key), owner);
  const second = await create();
  const path = '/v1/self-test/runs/' + owner.run.id;
  assert.equal((await fetch(base + path, { headers: { Authorization: 'Bearer ' + second.accessToken } })).status, 401);
  const response = await fetch(base + path, { headers: { Authorization: 'Bearer ' + owner.accessToken } });
  assert.equal((await response.json()).type, 'run.snapshot');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal((await post('/v1/self-test/runs', { scenarioId: 'otp-negation', idempotencyKey: randomUUID() })).status, 400);
  const denied = await fetch(base + path, { headers: { origin: 'https://other.example', Authorization: 'Bearer ' + owner.accessToken } });
  assert.equal(denied.status, 403);
});

test('socket ticket is single-use, reconnect obtains current owner snapshot', async t => {
  const { post, create, connect } = await setup(t);
  const { run, accessToken } = await create();
  const prefix = '/v1/self-test/runs/' + run.id;
  const ticket = async () => (await (await post(prefix + '/ticket', {}, accessToken)).json()).ticket;
  const first = await ticket();
  const ws = await connect(first);
  const [msg] = await once(ws, 'message');
  assert.equal(JSON.parse(msg).run.id, run.id);
  const reused = await connect(first);
  assert.equal((await once(reused, 'close'))[0], 1008);
  const turn = { type: 'advance', commandId: randomUUID() };
  const pushed = new Promise(resolve => {
    const listener = raw => {
      const event = JSON.parse(raw);
      if (event.type !== 'transcript.upserted') return;
      ws.off('message', listener);
      resolve(event);
    };
    ws.on('message', listener);
  });
  assert.equal((await post(prefix + '/turns', turn, accessToken)).status, 202);
  assert.equal((await pushed).utterance.runId, run.id);
  assert.equal((await post(prefix + '/turns', turn, accessToken)).status, 202);
  ws.close();
  const next = await connect(await ticket());
  const snapshot = JSON.parse((await once(next, 'message'))[0]);
  assert.equal(snapshot.run.transcript.length, 1);
  assert.ok(snapshot.stateVersion > 0);
  next.close();
});

test('stop cancels STT and rejects a late provider response', async t => {
  let release, started;
  const ready = new Promise(resolve => { started = resolve; });
  const { base, post, create } = await setup(t, {
    transcribe: async (pcm, signal) => {
      started({ pcm, signal });
      return new Promise(resolve => { release = resolve; });
    },
  });
  const { run, accessToken } = await create();
  const prefix = '/v1/self-test/runs/' + run.id;
  const headers = { 'Content-Type': 'application/octet-stream', Authorization: 'Bearer ' + accessToken, 'Idempotency-Key': randomUUID() };
  const upload = fetch(base + prefix + '/audio', { method: 'POST', headers, body: Buffer.alloc(3200, 1) });
  const { pcm, signal } = await ready;
  const stop = await post(prefix + '/stop', {}, accessToken);
  assert.ok(stop.ok);
  assert.equal(signal.aborted, true);
  assert.ok(pcm.every(byte => byte === 0), 'clear retained PCM immediately, even if STT ignores abort');
  release('Test reply');
  assert.ok(!(await upload).ok);
  assert.equal((await fetch(base + prefix, { headers })).status, 401);
});

for (const cause of ['withdraw', 'expire']) {
  test(cause + ' cuts off a partially uploaded utterance while the sender is stalled', async t => {
    let sttCalls = 0;
    const { server, base, post, create } = await setup(t, {
      ttlMs: cause === 'expire' ? 500 : 30_000,
      transcribe: async () => { sttCalls++; return 'Late reply'; },
    });
    const { run, accessToken } = await create();
    const path = '/v1/self-test/runs/' + run.id;
    const headers = { 'Content-Type': 'application/octet-stream', Authorization: 'Bearer ' + accessToken, 'Idempotency-Key': randomUUID() };
    const received = new Promise(resolve => {
      server.once('request', req => req.once('data', resolve));
    });
    const partial = request(base + path + '/audio', { method: 'POST', headers });
    partial.on('error', () => {}); // Revoking before end of request closes this socket.
    const closed = new Promise(resolve => partial.once('close', resolve));
    t.after(() => partial.destroy());
    partial.write(Buffer.alloc(2048, 42));
    const firstChunk = await received;
    if (cause === 'withdraw') assert.equal((await post(path + '/stop', {}, accessToken)).status, 204);
    const ended = await Promise.race([
      closed.then(() => true),
      new Promise(resolve => setTimeout(() => resolve(false), 1500).unref()),
    ]);
    assert.equal(ended, true, 'stalled upload must close without needing another chunk');
    assert.ok(firstChunk.every(byte => byte === 0), 'release and wipe the retained prefix');
    partial.end(Buffer.alloc(2048, 7));
    assert.equal(sttCalls, 0);
    assert.equal((await fetch(base + path, { headers })).status, 401);
  });
}

test('PCM upload limits, idempotency and silence do not create fictitious user turns', async t => {
  let calls = 0;
  const { base, create } = await setup(t, { transcribe: async () => { calls++; return ''; } });
  const { run, accessToken } = await create();
  const headers = { Authorization: 'Bearer ' + accessToken, 'Idempotency-Key': randomUUID(), 'Content-Type': 'application/octet-stream' };
  const url = base + '/v1/self-test/runs/' + run.id;
  const send = bytes => fetch(url + '/audio', { method: 'POST', headers, body: bytes });
  assert.equal((await send(Buffer.alloc(640002))).status, 413);
  assert.equal((await send(Buffer.alloc(3))).status, 400);
  assert.equal((await send(Buffer.alloc(3200))).status, 422);
  assert.equal((await send(Buffer.alloc(3200))).status, 422);
  assert.equal((await send(Buffer.alloc(3200, 1))).status, 409);
  assert.equal(calls, 1);
  assert.equal((await (await fetch(url, { headers })).json()).run.transcript.length, 0);
});

test('capacity and expiration bound owner state', async t => {
  const { base, post, create } = await setup(t, { ttlMs: 750, maxRuns: 1 });
  const owner = await create();
  const req = { scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: randomUUID() };
  assert.equal((await post('/v1/self-test/runs', req)).status, 429);
  await new Promise(resolve => setTimeout(resolve, 800));
  const auth = { Authorization: 'Bearer ' + owner.accessToken };
  assert.equal((await fetch(base + '/v1/self-test/runs/' + owner.run.id, { headers: auth })).status, 401);
  assert.equal((await post('/v1/self-test/runs', req)).status, 201);
});

test('a successful audio retry charges STT once and adds one protected-user turn', async t => {
  let calls = 0;
  const { base, create } = await setup(t, { transcribe: async () => { calls++; return 'Tôi sẽ tự kiểm tra.'; } });
  const { run, accessToken } = await create();
  const headers = { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/octet-stream', 'Idempotency-Key': randomUUID() };
  const url = base + '/v1/self-test/runs/' + run.id;
  for (let i = 0; i < 2; i++) {
    assert.equal((await fetch(url + '/audio', { method: 'POST', headers, body: Buffer.alloc(3200, 1) })).status, 202);
  }
  assert.equal(calls, 1);
  const snapshot = (await (await fetch(url, { headers })).json()).run;
  assert.equal(snapshot.transcript.length, 1);
  assert.equal(snapshot.transcript[0].text, 'Tôi sẽ tự kiểm tra.');
  assert.equal(snapshot.stages.find(s => s.id === 'speech_to_text').status, 'complete');
});

test('late retry of a stopped run creation cannot restore an old consent grant', async t => {
  const { post, create } = await setup(t);
  const key = randomUUID();
  const owner = await create(key);
  assert.equal((await post('/v1/self-test/runs/' + owner.run.id + '/stop', {}, owner.accessToken)).status, 204);
  const retried = await post('/v1/self-test/runs', { scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: key });
  assert.equal(retried.status, 410);
});

test('trace endpoint requires the matching bearer owner and clears after protection stop', async t => {
  const {base, post, create} = await setup(t);
  const owner = await create();
  const other = await create();
  const path = '/v1/self-test/runs/' + owner.run.id;
  const get = token => fetch(base + path + '/traces', {headers: token ? {Authorization: 'Bearer ' + token} : {}});
  assert.equal((await get()).status, 401);
  assert.equal((await get(other.accessToken)).status, 401);
  const empty = await get(owner.accessToken);
  assert.equal(empty.status, 200);
  assert.equal(empty.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await empty.json(), {traces: []});
  await post(path + '/turns', {type:'advance', commandId:randomUUID()}, owner.accessToken);
  let traces;
  for (let i=0; i<100; i++) {
    traces = await (await get(owner.accessToken)).json();
    if (traces.traces.length) break;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.equal(traces.traces[0].errorCode, 'EXTRACTOR_ERROR');
  await post(path + '/turns', {type:'stop_protection', commandId:randomUUID()}, owner.accessToken);
  assert.deepEqual(await (await get(owner.accessToken)).json(), {traces: []});
  assert.equal((await post(path + '/stop', {}, owner.accessToken)).status, 204);
  assert.equal((await get(owner.accessToken)).status, 401);
});

test('trace expiry revokes a pending extractor and rejects late completion', async t => {
  let release, providerSignal;
  const {base, post, create} = await setup(t, {
    ttlMs: 500,
    extractor: {adapterId:'fake', promptVersion:'test', extract: req => {
      providerSignal = req.signal;
      return new Promise(resolve => {release = resolve;});
    }},
  });
  const owner = await create();
  const path = '/v1/self-test/runs/' + owner.run.id;
  await post(path + '/turns', {type:'advance', commandId:randomUUID()}, owner.accessToken);
  for (let i=0; i<100 && !release; i++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(release);
  await new Promise(resolve => setTimeout(resolve, 550));
  const get = () => fetch(base + path + '/traces', {headers: {Authorization:'Bearer ' + owner.accessToken}});
  assert.equal((await get()).status, 401);
  assert.equal(providerSignal.aborted, true);
  release({ok:true, wireValid:true, inputTokens:99, outputTokens:55});
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal((await get()).status, 401);
});

test('invalid outgoing snapshots close the socket without sending malformed data', async t => {
  const {SelfTestRunEngine} = await import('../dist/self-test/run.js');
  const {post, create, connect} = await setup(t);
  const owner = await create();
  const prefix = '/v1/self-test/runs/' + owner.run.id;
  const ticket = (await (await post(prefix + '/ticket', {}, owner.accessToken)).json()).ticket;
  const original = SelfTestRunEngine.prototype.snapshot;
  SelfTestRunEngine.prototype.snapshot = function () { return {...original.call(this), status:'INVALID'}; };
  t.after(() => {SelfTestRunEngine.prototype.snapshot = original;});
  const ws = await connect(ticket);
  let messages = 0;
  ws.on('message', () => messages++);
  assert.equal((await once(ws, 'close'))[0], 1011);
  assert.equal(messages, 0);
  SelfTestRunEngine.prototype.snapshot = original;
});
