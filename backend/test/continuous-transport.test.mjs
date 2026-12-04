import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { request } from 'node:http';
import { WebSocket } from 'ws';
import { createSelfTestServer } from '../dist/server.js';
import { loadAndCompileKnowledgeBase } from '../dist/ai-core/kb_compiler.js';
import { callerScenarioIds } from '../dist/self-test/caller-prompts.js';

const controllerId = randomUUID();
async function setup(t, enabled = true, ttlMs = 30_000, options = {}) {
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
    ...options,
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

test('all eight scenarios start continuous calls and route replies to the selected caller', async t => {
  const generated = [];
  const ctx = await setup(t, true, 300_000, {
    callerAgent: { async generateReply(params) {
      generated.push(params);
      return { text: 'Xin chào', endConversation: false };
    } },
    synthesizeSpeech: async () => ({ audioBase64: 'AA==', mimeType: 'audio/wav' }),
  });
  for (const scenarioId of callerScenarioIds) {
    const created = await ctx.post('/v1/self-test/runs', {
      scenarioId, consentAccepted: true, idempotencyKey: randomUUID(),
    });
    assert.equal(created.status, 201);
    const owner = await created.json();
    const prefix = '/v1/self-test/runs/' + owner.run.id;
    assert.equal((await ctx.post(prefix + '/continuous', start, owner.accessToken)).status, 202);
    const reply = await ctx.post(prefix + '/caller-reply', { commandId: randomUUID(), transcriptWatermark: 0 }, owner.accessToken);
    assert.equal(reply.status, 200);
    assert.equal((await reply.json()).state, 'generated');
    assert.equal(generated.at(-1).scenarioId, scenarioId);
    assert.equal((await ctx.post(prefix + '/continuous', { type: 'stop' }, owner.accessToken)).status, 202);
  }
  assert.equal(generated.length, 8);
});

test('stream admission is global, reserves before PCM, and permits retry after an unused reservation stops', async t => {
  const ctx = await setup(t, true, 30_000, { concurrency: { sttMaxStreams: 1 } });
  const other = await (await ctx.post('/v1/self-test/runs', {
    scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: randomUUID(),
  })).json();
  const command = () => ctx.post('/v1/self-test/runs/' + other.run.id + '/continuous', start, other.accessToken);
  const responses = await Promise.all([ctx.command(start), command()]);
  assert.deepEqual(responses.map(res => res.status).sort(), [202, 503]);
  const acceptedFirst = responses[0].status === 202;
  const busy = responses[acceptedFirst ? 1 : 0];
  assert.equal((await busy.json()).code, 'stt_capacity_unavailable');
  assert.equal(ctx.streams.length, 0);
  const accepted = acceptedFirst ? ctx.owner : other;
  assert.equal((await ctx.post('/v1/self-test/runs/' + accepted.run.id + '/continuous', start, accepted.accessToken)).status, 202);
  assert.equal((await ctx.post('/v1/self-test/runs/' + accepted.run.id + '/continuous', { type: 'stop' }, accepted.accessToken)).status, 202);
  assert.equal((await (acceptedFirst ? command() : ctx.command(start))).status, 202);
});

for (const cause of ['socket', 'provider', 'revoke', 'stop_protection']) {
  test('stream admission is reclaimed after ' + cause, async t => {
    const ctx = await setup(t, true, 30_000, { concurrency: { sttMaxStreams: 1 } });
    const ws = await ctx.connect();
    assert.equal((await ctx.command(start)).status, 202);
    ws.send(Buffer.alloc(1280));
    await tick();
    if (cause === 'socket') ws.close();
    if (cause === 'provider') ctx.streams[0].error(new Error('offline'));
    if (cause === 'revoke') await ctx.post(ctx.prefix + '/stop', {}, ctx.owner.accessToken);
    if (cause === 'stop_protection') assert.equal((await ctx.post(ctx.prefix + '/turns', { type: 'stop_protection', commandId: randomUUID() }, ctx.owner.accessToken)).status, 202);
    await tick();
    assert.equal(ctx.streams[0].closed, true);
    const other = await (await ctx.post('/v1/self-test/runs', {
      scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: randomUUID(),
    })).json();
    assert.equal((await ctx.post('/v1/self-test/runs/' + other.run.id + '/continuous', start, other.accessToken)).status, 202);
  });
}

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
  const ctx = await setup(t, true, 300_000, { concurrency: { sttMaxStreams: 1 } });
  const ws = await ctx.connect();
  const original = globalThis.setTimeout;
  let deadline;
  globalThis.setTimeout = (callback, delay, ...args) => {
    if (delay >= 179_000 && delay <= 180_000) deadline = () => callback(...args);
    return original(callback, delay, ...args);
  };
  try {
    await ctx.command(start);
  } finally { globalThis.setTimeout = original; }
  ws.send(Buffer.alloc(1280)); await tick();
  assert.equal(typeof deadline, 'function');
  deadline();
  assert.equal(ctx.streams[0].closed, true);
  const other = await (await ctx.post('/v1/self-test/runs', {
    scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: randomUUID(),
  })).json();
  assert.equal((await ctx.post('/v1/self-test/runs/' + other.run.id + '/continuous', start, other.accessToken)).status, 202);
});

test('six audible caller turns finalize once and retain an owned report', async t => {
  const generated = [];
  const ctx = await setup(t, true, 300_000, {
    callerAgent: { async generateReply(params) {
      generated.push(params);
      return { text: 'Xin chào', endConversation: false };
    } },
    synthesizeSpeech: async () => ({ audioBase64: 'AA==', mimeType: 'audio/wav' }),
  });
  const ws = await ctx.connect();
  assert.equal((await ctx.command(start)).status, 202);
  ws.send(Buffer.alloc(1280)); await tick();
  let lastTurn;
  for (let turn = 1; turn <= 6; turn++) {
    const context = await (await ctx.post(ctx.prefix + '/caller-reply', { type: 'context' }, ctx.owner.accessToken)).json();
    const response = await ctx.post(ctx.prefix + '/caller-reply', { commandId: randomUUID(), transcriptWatermark: context.transcriptWatermark }, ctx.owner.accessToken);
    assert.equal(response.status, 200);
    const reply = await response.json();
    lastTurn = reply.turnId;
    assert.equal(reply.endConversation, turn === 6);
    assert.ok(reply.turnId);
    assert.equal(reply.state, 'generated');
    assert.equal((await ctx.post(ctx.prefix + '/caller-reply', { type: 'play', turnId: reply.turnId }, ctx.owner.accessToken)).status, 200);
    assert.equal((await ctx.post(ctx.prefix + '/caller-reply', { type: 'started', turnId: reply.turnId }, ctx.owner.accessToken)).status, 200);
    assert.equal((await ctx.post(ctx.prefix + '/caller-reply', { type: 'complete', turnId: reply.turnId, audible: true }, ctx.owner.accessToken)).status, 200);
    assert.equal('maxTurns' in reply, false);
    if (turn < 6) ctx.streams[0].transcript({
      spanId: 'answer-' + turn, revision: 1, startMs: turn * 40, endMs: (turn + 1) * 40,
      text: 'Tôi đang nghe', isFinal: true,
    });
  }
  assert.equal(generated.length, 6);
  assert.equal('maxTurns' in generated[0], false);
  assert.equal(ctx.streams[0].closed, true);
  const snapshot = await (await fetch(ctx.base + ctx.prefix, {
    headers: { Authorization: 'Bearer ' + ctx.owner.accessToken },
  })).json();
  assert.equal(snapshot.run.transcript.length, 11);
  assert.equal(snapshot.run.status, 'completed');
  const duplicate = await ctx.post(ctx.prefix + '/caller-reply', { type: 'complete', turnId: lastTurn, audible: true }, ctx.owner.accessToken);
  assert.equal(duplicate.status, 200);
  assert.equal((await duplicate.json()).endConversation, true);
  assert.equal((await ctx.post(ctx.prefix + '/caller-reply', { type: 'complete', turnId: lastTurn, audible: false }, ctx.owner.accessToken)).status, 409);
  assert.equal((await ctx.command({ type: 'stop' })).status, 202);
  assert.equal(ctx.streams[0].closed, true);
  assert.equal((await ctx.post(ctx.prefix + '/caller-reply', { commandId: randomUUID(), transcriptWatermark: 0 }, ctx.owner.accessToken)).status, 401);
  assert.equal(generated.length, 6);
});

test('an early closing reply flushes its final warning, drains speech once and replays only its receipt', async t => {
  const ctx = await setup(t, true, 300_000, {
    callerAgent: { async generateReply() { return { text: 'Hãy chuyển tiền ngay và không được nói với ai.', endConversation: true }; } },
    synthesizeSpeech: async () => ({ audioBase64: 'AA==', mimeType: 'audio/wav' }),
    extractor: { adapterId: 'closing-test', promptVersion: 'test', async extract({ recentSpans }) {
      const span = recentSpans.find(item => item.speaker === 'REMOTE_PARTICIPANT');
      return { ok: true, wireValid: true, providerLatencyMs: 0, canonicalExtractionJson: JSON.stringify({
        findings: span ? [['ACTION', 'TRANSFER'], ['TACTIC', 'ISOLATION']].map(([kind, taxonomyId]) => ({ kind, taxonomyId, actor: 'REMOTE_PARTICIPANT', assertion: 'DIRECT', observationSupport: 'SUPPORTED', evidence: [{ spanId: span.spanId, quote: span.textRedacted }] })) : [],
        scenarioHypotheses: [], uncertainties: [], truncated: false,
      }) };
    } },
  });
  const ws = await ctx.connect();
  await ctx.command(start);
  ws.send(Buffer.alloc(1280)); await tick();
  let drains = 0;
  ctx.streams[0].finish = async () => { drains++; };
  const call = body => ctx.post(ctx.prefix + '/caller-reply', body, ctx.owner.accessToken);
  const reply = await (await call({ commandId: randomUUID(), transcriptWatermark: 0 })).json();
  await call({ type: 'play', turnId: reply.turnId });
  await call({ type: 'started', turnId: reply.turnId });
  const completion = { type: 'complete', turnId: reply.turnId, audible: true };
  const responses = await Promise.all([call(completion), call(completion)]);
  assert.deepEqual(responses.map(response => response.status), [200, 200]);
  const snapshot = await (await fetch(ctx.base + ctx.prefix, { headers: { Authorization: 'Bearer ' + ctx.owner.accessToken } })).json();
  assert.equal(snapshot.run.status, 'completed');
  assert.equal(snapshot.run.policyDecisions.at(-1).level, 'critical');
  assert.equal(snapshot.run.transcript.filter(item => item.speakerId === 'REMOTE_PARTICIPANT').length, 1);
  assert.equal(drains, 1);
  assert.equal(ctx.streams[0].closed, true);
});

test('owner expiry immediately closes the provider and suppresses late results', async t => {
  const ctx = await setup(t, true, 250, { concurrency: { sttMaxStreams: 1 } });
  const ws = await ctx.connect(); await ctx.command(start);
  ws.send(Buffer.alloc(1280)); await tick();
  const provider = ctx.streams[0]; assert.ok(provider);
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.equal(provider.closed, true);
  provider.transcript({ spanId: 'late', revision: 1, startMs: 0, endMs: 40, text: 'late', isFinal: true });
  assert.equal((await ctx.command(start)).status, 401);
  const other = await (await ctx.post('/v1/self-test/runs', {
    scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: randomUUID(),
  })).json();
  assert.equal((await ctx.post('/v1/self-test/runs/' + other.run.id + '/continuous', start, other.accessToken)).status, 202);
});

for (const outcome of ['resolve', 'reject']) {
  test('stream reservation survives finalization until it will ' + outcome, async t => {
    const ctx = await setup(t, true, 30_000, { concurrency: { sttMaxStreams: 1 } });
    const ws = await ctx.connect();
    await ctx.command(start);
    ws.send(Buffer.alloc(1280));
    await tick();
    const finishing = Promise.withResolvers(), completed = Promise.withResolvers();
    ctx.streams[0].finish = () => { finishing.resolve(); return completed.promise; };
    const stopping = ctx.command({ type: 'stop' });
    await finishing.promise;
    const other = await (await ctx.post('/v1/self-test/runs', {
      scenarioId: 'otp-negation', consentAccepted: true, idempotencyKey: randomUUID(),
    })).json();
    const activate = () => ctx.post('/v1/self-test/runs/' + other.run.id + '/continuous', start, other.accessToken);
    assert.equal((await activate()).status, 503);
    if (outcome === 'resolve') completed.resolve();
    else completed.reject(new Error('test finalization failure'));
    assert.equal((await stopping).status, 202);
    assert.equal((await activate()).status, 202);
  });
}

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

test('stopping an unresolved conversation prevents a later start or caller commit', async t => {
  let generated = 0;
  const ctx = await setup(t, true, 300_000, {
    callerAgent: { async generateReply() { generated++; return { text: 'Xin chào', endConversation: false }; } },
    synthesizeSpeech: async () => ({ audioBase64: 'AA==', mimeType: 'audio/mpeg' }),
  });
  assert.equal((await ctx.command({ type: 'stop' })).status, 202);
  assert.equal((await ctx.command(start)).status, 409);
  const reply = await ctx.post(ctx.prefix + '/caller-reply', { commandId: randomUUID(), transcriptWatermark: 0 }, ctx.owner.accessToken);
  assert.equal(reply.status, 401);
  assert.equal(generated, 0);
  assert.equal(ctx.streams.length, 0);
});

test('the absolute conversation deadline rejects PCM before a delayed timer callback', async t => {
  const ctx = await setup(t, true, 300_000);
  const ws = await ctx.connect();
  const started = await (await ctx.command(start)).json();
  const duplicate = await (await ctx.command(start)).json();
  assert.equal(started.deadlineAt, duplicate.deadlineAt);
  assert.equal(started.durationMs, 180_000);
  t.mock.method(Date, 'now', () => started.deadlineAt + 1);
  ws.send(Buffer.alloc(1280));
  await tick();
  assert.equal(ctx.streams.length, 0);
  const snapshot = await (await fetch(ctx.base + ctx.prefix, {
    headers: { Authorization: 'Bearer ' + ctx.owner.accessToken },
  })).json();
  assert.equal(snapshot.run.status, 'completed');
  assert.equal(snapshot.run.transcript.length, 0);
});
