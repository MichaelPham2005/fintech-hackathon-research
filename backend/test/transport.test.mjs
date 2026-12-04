import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { request } from 'node:http';
import { WebSocket } from 'ws';
import { createSelfTestServer } from '../dist/server.js';
import { loadAndCompileKnowledgeBase } from '../dist/ai-core/kb_compiler.js';

const origin = 'https://frontend.example';
const controllerId = randomUUID();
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
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Self-Test-Controller': controllerId, ...(token && { Authorization: 'Bearer ' + token }) }, body: JSON.stringify(body),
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

test('upload admission is shared across runs and holds cancelled work until the provider settles', async t => {
  const entered = Promise.withResolvers(), completion = Promise.withResolvers();
  let calls = 0;
  const { base, post, create } = await setup(t, {
    concurrency: { sttMaxUploads: 1 },
    transcribe: async () => {
      calls++;
      if (calls === 1) { entered.resolve(); await completion.promise; }
      return 'Xin chào';
    },
  });
  t.after(() => completion.resolve());
  const [first, second] = await Promise.all([create(), create()]);
  const path = owner => '/v1/self-test/runs/' + owner.run.id;
  const commandId = randomUUID();
  const upload = owner => fetch(base + path(owner) + '/audio', {
    method: 'POST', headers: {
      Authorization: 'Bearer ' + owner.accessToken, 'X-Self-Test-Controller': controllerId,
      'Content-Type': 'application/octet-stream', 'Idempotency-Key': commandId,
    }, body: Buffer.alloc(3200),
  });
  const pending = upload(first);
  await entered.promise;
  const denied = await upload(second);
  assert.equal(denied.status, 503);
  assert.equal((await denied.json()).code, 'stt_capacity_unavailable');
  assert.equal(calls, 1);
  await post(path(first) + '/stop', {}, first.accessToken);
  assert.equal((await upload(second)).status, 503, 'revocation cannot free a still-running provider');
  completion.resolve();
  assert.equal((await pending).status, 409);
  assert.equal((await upload(second)).status, 202, 'overload retries the same command and PCM');
  assert.equal((await upload(second)).status, 202);
  assert.equal(calls, 2, 'successful upload replay does not consume another provider call');
});

test('AI admission is shared by independent HTTP runs, not recreated for each engine', { timeout: 5000 }, async t => {
  let active = 0, peak = 0, completed = 0;
  const done = Promise.withResolvers();
  const { post, create } = await setup(t, {
    concurrency: { aiMaxConcurrent: 2, aiMaxQueued: 2 },
    extractor: {
      adapterId: 'test', promptVersion: 'test',
      async extract() {
        peak = Math.max(peak, ++active);
        await new Promise(resolve => setTimeout(resolve, 100));
        active--;
        if (++completed === 4) done.resolve();
        throw new Error('test provider offline');
      },
    },
  });
  const owners = await Promise.all(Array.from({ length: 4 }, () => create()));
  const replies = await Promise.all(owners.map(owner =>
    post('/v1/self-test/runs/' + owner.run.id + '/turns',
      { type: 'text', commandId: randomUUID(), text: 'Xin chào' }, owner.accessToken)));
  assert.deepEqual(replies.map(res => res.status), [202, 202, 202, 202]);
  await done.promise;
  assert.equal(peak, 2);
  assert.equal(active, 0);
});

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
  const turn = { type: 'advance', commandId: randomUUID(), expectedPosition: 0 };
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

test('one controller owns mutations while independent event tickets remain usable by viewers', async t => {
  const { base, create, connect } = await setup(t);
  const { run, accessToken } = await create();
  const prefix = '/v1/self-test/runs/' + run.id;
  const first = randomUUID(), second = randomUUID();
  const send = (controller, operation, body) => fetch(base + prefix + '/' + operation, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json', 'X-Self-Test-Controller': controller },
    body: JSON.stringify(body),
  });
  const a = await (await send(first, 'ticket', {})).json();
  const b = await (await send(second, 'ticket', {})).json();
  assert.equal(a.control, true);
  assert.equal(b.control, false);
  for (const ticket of [a.ticket, b.ticket]) {
    const ws = await connect(ticket);
    assert.equal(JSON.parse((await once(ws, 'message'))[0]).type, 'run.snapshot');
    ws.close();
  }
  for (const [operation, body] of [
    ['turns', { type: 'advance', commandId: randomUUID(), expectedPosition: 0 }],
    ['continuous', { type: 'start', intervalMs: 3000, diagnostics: false }],
    ['ticket', { channel: 'audio' }],
    ['stop', {}],
  ]) {
    const denied = await send(second, operation, body);
    assert.equal(denied.status, 409);
    assert.equal((await denied.json()).code, 'controller_conflict');
  }
  const turn = { type: 'advance', commandId: randomUUID(), expectedPosition: 0 };
  const duplicate = { ...turn, commandId: randomUUID() };
  const responses = await Promise.all([send(first, 'turns', turn), send(first, 'turns', duplicate)]);
  assert.deepEqual(responses.map(res => res.status).sort(), [202, 409], 'concurrent intents cannot skip a caller line');
  const accepted = responses[0].status === 202 ? turn : duplicate;
  assert.equal((await send(first, 'turns', accepted)).status, 202, 'same-ID retry stays idempotent');
  const snapshot = await (await fetch(base + prefix, { headers: { Authorization: 'Bearer ' + accessToken } })).json();
  assert.equal(snapshot.run.transcript.length, 1);
  const other = await create();
  const independent = await fetch(base + '/v1/self-test/runs/' + other.run.id + '/turns', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + other.accessToken, 'Content-Type': 'application/json', 'X-Self-Test-Controller': second },
    body: JSON.stringify({ ...turn, commandId: randomUUID() }),
  });
  assert.equal(independent.status, 202, 'a second judge controls their own run independently');
});

test('controller ownership survives live sockets and the disconnect grace, then permits a fresh claim', async t => {
  const { base, create, connect } = await setup(t);
  const { run, accessToken } = await create();
  const prefix = '/v1/self-test/runs/' + run.id;
  const primary = randomUUID(), viewer = randomUUID();
  const ticket = async controllerId => (await (await fetch(base + prefix + '/ticket', {
    method: 'POST', headers: { Authorization: 'Bearer ' + accessToken, 'X-Self-Test-Controller': controllerId },
  })).json());
  const claim = await ticket(primary);
  const ws = await connect(claim.ticket);
  await once(ws, 'message');
  const now = Date.now;
  try {
    Date.now = () => now() + 16_000;
    assert.equal((await ticket(viewer)).control, false, 'a connected controller cannot be stolen');
    const closed = once(ws, 'close');
    ws.close();
    await closed;
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal((await ticket(viewer)).control, false, 'the reconnect grace retains control');
    Date.now = () => now() + 32_000;
    assert.equal((await ticket(viewer)).control, true, 'an abandoned controller can be replaced after grace');
    assert.equal((await ticket(primary)).control, false);
  } finally { Date.now = now; }
});

test('a transient STT failure retries the same recording without replaying an accepted turn', async t => {
  let calls = 0;
  const { base, create } = await setup(t, {
    transcribe: async () => {
      if (++calls === 1) throw Error('temporary provider failure');
      return 'Xin chào';
    },
  });
  const { run, accessToken } = await create();
  const prefix = '/v1/self-test/runs/' + run.id;
  const headers = {
    Authorization: 'Bearer ' + accessToken, 'X-Self-Test-Controller': randomUUID(),
    'Content-Type': 'application/octet-stream', 'Idempotency-Key': randomUUID(),
  };
  const upload = bytes => fetch(base + prefix + '/audio', { method: 'POST', headers, body: bytes });
  assert.equal((await upload(Buffer.alloc(3200, 1))).status, 503);
  assert.equal((await upload(Buffer.alloc(3200, 2))).status, 409, 'failed IDs still bind the original PCM hash');
  assert.equal((await upload(Buffer.alloc(3200, 1))).status, 202);
  assert.equal((await upload(Buffer.alloc(3200, 1))).status, 202);
  assert.equal(calls, 2);
  const snapshot = await (await fetch(base + prefix, { headers })).json();
  assert.equal(snapshot.run.transcript.length, 1);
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
  const headers = { 'Content-Type': 'application/octet-stream', Authorization: 'Bearer ' + accessToken, 'Idempotency-Key': randomUUID(), 'X-Self-Test-Controller': controllerId };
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
    const headers = { 'Content-Type': 'application/octet-stream', Authorization: 'Bearer ' + accessToken, 'Idempotency-Key': randomUUID(), 'X-Self-Test-Controller': controllerId };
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
  const headers = { Authorization: 'Bearer ' + accessToken, 'Idempotency-Key': randomUUID(), 'Content-Type': 'application/octet-stream', 'X-Self-Test-Controller': controllerId };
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

test('completed and stopped reports have separate bounded capacity without evicting active runs', async t => {
  const { base, post, create } = await setup(t, {
    maxRuns: 1, maxRetainedRuns: 2,
    streamingSpeech: { open() { throw Error('audio not used'); } },
  });
  const owners = [];
  const keys = [];
  for (let i = 0; i < 3; i++) {
    const key = randomUUID();
    keys.push(key);
    const owner = await create(key);
    owners.push(owner);
    const path = '/v1/self-test/runs/' + owner.run.id;
    if (i === 1) {
      assert.equal((await post(path + '/turns', { type: 'stop_protection', commandId: randomUUID() }, owner.accessToken)).status, 202);
    } else {
      assert.equal((await post(path + '/continuous', { type: 'start', intervalMs: 3000, diagnostics: false }, owner.accessToken)).status, 202);
      assert.equal((await post(path + '/continuous', { type: 'stop' }, owner.accessToken)).status, 202);
    }
  }
  const get = owner => fetch(base + '/v1/self-test/runs/' + owner.run.id, {
    headers: { Authorization: 'Bearer ' + owner.accessToken },
  });
  assert.equal((await get(owners[0])).status, 401, 'only the oldest retained report is evicted');
  assert.equal((await (await get(owners[1])).json()).run.status, 'stopped');
  assert.equal((await (await get(owners[2])).json()).run.status, 'completed');
  const retried = await create(keys[2]);
  assert.equal(retried.run.id, owners[2].run.id);
  assert.equal(retried.run.status, 'completed');
  assert.equal(retried.accessToken, owners[2].accessToken);
  const retired = await post('/v1/self-test/runs', { scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: keys[0] });
  assert.equal(retired.status, 410, 'eviction cannot resurrect the old consent');
  const active = await create();
  const blocked = await post('/v1/self-test/runs', { scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: randomUUID() });
  assert.equal(blocked.status, 429);
  assert.equal((await get(active)).status, 200);
  assert.equal((await get(owners[2])).status, 200);
});

test('more than 32 sequential completed runs do not exhaust active capacity', async t => {
  const { post, create } = await setup(t, {
    maxRetainedRuns: 2,
    streamingSpeech: { open() { throw Error('audio not used'); } },
  });
  for (let i = 0; i < 35; i++) {
    const owner = await create();
    const path = '/v1/self-test/runs/' + owner.run.id + '/continuous';
    assert.equal((await post(path, { type: 'start', intervalMs: 3000, diagnostics: false }, owner.accessToken)).status, 202);
    assert.equal((await post(path, { type: 'stop' }, owner.accessToken)).status, 202);
  }
  await create();
});

test('completed reports retain their transcript and original expiry while a new run is admitted', async t => {
  const { base, post, create } = await setup(t, { maxRuns: 1, ttlMs: 1500 });
  const owner = await create();
  const path = '/v1/self-test/runs/' + owner.run.id;
  const headers = { Authorization: 'Bearer ' + owner.accessToken };
  await post(path + '/turns', { type: 'text', commandId: randomUUID(), text: 'Xin chào' }, owner.accessToken);
  for (let i = 0; i < 100; i++) {
    const snapshot = await (await fetch(base + path, { headers })).json();
    if (snapshot.run.status === 'degraded') break;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.equal((await post(path + '/turns', { type: 'finish', commandId: randomUUID() }, owner.accessToken)).status, 202);
  await create();
  const report = (await (await fetch(base + path, { headers })).json()).run;
  assert.equal(report.status, 'completed');
  assert.equal(report.transcript[0].text, 'Xin chào');
  await new Promise(resolve => setTimeout(resolve, 1500));
  assert.equal((await fetch(base + path, { headers })).status, 401);
});

test('abandoned ready runs expire early without expiring started calls or reviving creation keys', async t => {
  const { base, post, create } = await setup(t, { maxRuns: 2, ttlMs: 10_000, readyTtlMs: 250 });
  const key = randomUUID();
  const abandoned = await create(key);
  const started = await create();
  await post('/v1/self-test/runs/' + started.run.id + '/turns', {
    type: 'text', commandId: randomUUID(), text: 'Xin chào',
  }, started.accessToken);
  await new Promise(resolve => setTimeout(resolve, 300));
  const get = owner => fetch(base + '/v1/self-test/runs/' + owner.run.id, {
    headers: { Authorization: 'Bearer ' + owner.accessToken },
  });
  const retry = await post('/v1/self-test/runs', { scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: key });
  assert.equal(retry.status, 410);
  assert.equal((await get(abandoned)).status, 401);
  assert.equal((await get(started)).status, 200);
  await create();
});

test('a successful audio retry charges STT once and adds one protected-user turn', async t => {
  let calls = 0;
  const { base, create } = await setup(t, { transcribe: async () => { calls++; return 'Tôi sẽ tự kiểm tra.'; } });
  const { run, accessToken } = await create();
  const headers = { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/octet-stream', 'Idempotency-Key': randomUUID(), 'X-Self-Test-Controller': controllerId };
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
  await post(path + '/turns', {type:'advance', commandId:randomUUID(), expectedPosition:0}, owner.accessToken);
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
  await post(path + '/turns', {type:'advance', commandId:randomUUID(), expectedPosition:0}, owner.accessToken);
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
