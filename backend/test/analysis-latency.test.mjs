import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { SelfTestRunEngine } from '../dist/self-test/run.js';
import { loadAndCompileKnowledgeBase } from '../dist/ai-core/kb_compiler.js';

const knowledge = loadAndCompileKnowledgeBase();
async function until(check) {
  for (let i = 0; i < 100; i++) {
    if (check()) return;
    await delay(10);
  }
  assert.fail('Expected event within one second, before the cadence tick');
}
function setup(t, extract = async () => []) {
  const requests = [];
  const engine = new SelfTestRunEngine({
    id: randomUUID(), scenarioId: 'police-impersonation', selfTestConsent: true,
    knowledge, emit() {}, extractor: {
      adapterId: 'latency-regression', promptVersion: 'test',
      async extract(req) {
        requests.push(req);
        const findings = await extract(req);
        return { ok: true, wireValid: true, httpStatus: 200, providerLatencyMs: 1,
          canonicalExtractionJson: JSON.stringify({ findings, scenarioHypotheses: [], uncertainties: [], truncated: false }),
          retractedTargets: [] };
      },
    },
  });
  t.after(() => engine.stop());
  engine.startContinuous({ intervalMs: 4000, diagnostics: true });
  return { engine, requests };
}
function stt(engine, revision, text = 'Toi khong doc ma', extra = {}) {
  engine.streamTranscript({ spanId: 'user', revision, text, startMs: 0,
    endMs: revision * 100, isFinal: false, stability: 0.9, ...extra });
}
const flush = (engine) => engine.flushContinuous();
const caller = (engine, id = 'caller') => engine.recordAgentCallerTurn('Xin anh xac minh.', id, 100, 1000);

test('same-text final preserves in-flight findings and does not request duplicate inference', async (t) => {
  let release;
  const { engine, requests } = setup(t, (req) => new Promise((resolve) => {
    const span = req.recentSpans.at(-1);
    release = () => resolve([{ kind: 'ACTION', taxonomyId: 'DISCLOSE_SECRET',
      actor: 'PROTECTED_USER', assertion: 'NEGATED', observationSupport: 'SUPPORTED',
      evidence: [{ spanId: span.spanId, quote: span.textRedacted }] }]);
  }));
  stt(engine, 1);
  flush(engine);
  await until(() => release);
  stt(engine, 2, undefined, { isFinal: true });
  assert.equal(engine.snapshot().transcript[0].revision, 1);
  release();
  await until(() => engine.snapshot().policyDecisions.length === 1);
  assert.equal(engine.snapshot().evidence[0].status, 'validated');
  const clauses = engine.snapshot().transcript[0].assertionClauses;
  assert.ok(clauses.length > 0);
  stt(engine, 3, undefined, { isFinal: true });
  flush(engine);
  await delay(30);
  assert.equal(requests.length, 1);
  assert.equal(engine.snapshot().evidence[0].status, 'validated');
  assert.deepEqual(engine.snapshot().transcript[0].assertionClauses, clauses);
});

test('unchanged unstable text is admitted once when it becomes final', async (t) => {
  const { engine, requests } = setup(t);
  stt(engine, 1, undefined, { stability: 0.1 });
  flush(engine);
  assert.equal(requests.length, 0);
  stt(engine, 2, undefined, { isFinal: true });
  flush(engine);
  await until(() => requests.length === 1);
  assert.equal(requests[0].recentSpans[0].revision, 1);
  await until(() => engine.snapshot().policyDecisions.length === 1);
  stt(engine, 3, undefined, { isFinal: true });
  flush(engine);
  await delay(30);
  assert.equal(requests.length, 1);
});

test('completed interactive caller dispatches immediately with the live budget', async (t) => {
  const { engine, requests } = setup(t);
  caller(engine);
  await until(() => requests.length === 1);
  assert.ok(requests[0].timeoutMs > 3000 && requests[0].timeoutMs <= 3440);
});

test('queued revisions drain after inference without parallel dispatch or another cadence tick', async (t) => {
  let release;
  const { engine, requests } = setup(t, () => requests.length === 1
    ? new Promise((resolve) => { release = () => resolve([]); }) : []);
  stt(engine, 1);
  flush(engine);
  await until(() => release);
  stt(engine, 2, 'Toi dang nghe');
  stt(engine, 3, 'Toi khong chuyen tien', { isFinal: true });
  await delay(20);
  assert.equal(requests.length, 1);
  release();
  await until(() => requests.length === 2);
  assert.equal(requests[1].recentSpans.at(-1).revision, 3);
  assert.equal(requests[1].recentSpans.at(-1).textRedacted, 'Toi khong chuyen tien');
  await until(() => engine.snapshot().policyDecisions.length === 1);
  assert.equal(JSON.parse(engine.traces().traces[0].diagnostics.policyDecision).analysisStatus, 'DEGRADED');
});

test('late final correction across interactive caller boundary updates the original utterance', async (t) => {
  const { engine } = setup(t);
  stt(engine, 1, 'Toi chuyen tien');
  caller(engine);
  const before = engine.snapshot().transcript.find((x) => x.id === 'stt-user');
  assert.equal(before.isFinal, false);
  stt(engine, 2, 'Toi khong chuyen tien', { isFinal: true });
  const spans = engine.snapshot().transcript.filter((x) => x.id.startsWith('stt-'));
  assert.equal(spans.length, 1);
  assert.equal(spans[0].text, 'Toi khong chuyen tien');
  assert.equal(spans[0].startedAtMs, before.startedAtMs);
  assert.equal(spans[0].revision, 2);
});

test('six delayed conversation turns retain successful analyses through identical final STT updates', async (t) => {
  const { engine, requests } = setup(t, async (req) => {
    await delay(1300);
    const span = req.recentSpans.findLast((x) => x.speaker === 'REMOTE_PARTICIPANT');
    return [{ kind: 'ACTION', taxonomyId: 'TRANSFER', actor: 'REMOTE_PARTICIPANT',
      assertion: 'DIRECT', observationSupport: 'SUPPORTED',
      evidence: [{ spanId: span.spanId, quote: span.textRedacted }] }];
  });
  for (let turn = 1; turn <= 6; turn++) {
    const input = { spanId: `user-${turn}`, revision: 1, startMs: 0,
      endMs: turn * 1000, text: 'Toi dang nghe', stability: 0.9, isFinal: false };
    engine.streamTranscript(input);
    engine.recordAgentCallerTurn('Hay chuyen tien ngay.', `caller-${turn}`, 100);
    await until(() => requests.length === turn);
    engine.streamTranscript({ ...input, revision: 2, isFinal: true });
    for (let i = 0; i < 250 && engine.snapshot().policyDecisions.length < turn; i++) await delay(10);
    assert.equal(engine.snapshot().policyDecisions.length, turn);
    assert.equal(engine.snapshot().status, 'playing');
  }
  assert.equal(requests.length, 6);
  assert.equal(engine.snapshot().evidence.filter((x) => x.status === 'validated').length, 6);
  assert.ok(engine.traces().traces.every((x) =>
    JSON.parse(x.diagnostics.policyDecision).analysisStatus === 'OK'));
});

test('live continuous extraction can finish beyond the former 1940ms cutoff', async (t) => {
  const { engine } = setup(t, async () => { await delay(2200); return []; });
  caller(engine);
  for (let i = 0; i < 280 && !engine.snapshot().policyDecisions.length; i++) await delay(10);
  assert.equal(engine.snapshot().policyDecisions.length, 1);
  assert.equal(engine.snapshot().status, 'playing');
});

test('revocation discards queued work instead of dispatching it after settlement', async (t) => {
  let release;
  const { engine, requests } = setup(t, () => new Promise((resolve) => { release = () => resolve([]); }));
  stt(engine, 1);
  flush(engine);
  await until(() => release);
  stt(engine, 2, 'Toi khong chuyen tien', { isFinal: true });
  engine.stop();
  release();
  await delay(30);
  assert.equal(requests.length, 1);
  assert.deepEqual(engine.snapshot().transcript, []);
});

test('graceful stop waits for the coalesced final correction after in-flight work', async (t) => {
  let release;
  const { engine, requests } = setup(t, () => requests.length === 1
    ? new Promise((resolve) => { release = () => resolve([]); }) : []);
  stt(engine, 1);
  flush(engine);
  await until(() => release);
  stt(engine, 2, 'Toi khong chuyen tien', { isFinal: true });
  const stopped = engine.stopContinuous();
  release();
  await stopped;
  assert.equal(requests.length, 2);
  assert.equal(requests[1].recentSpans[0].revision, 2);
  assert.equal(engine.snapshot().policyDecisions.length, 1);
  assert.equal(engine.snapshot().status, 'completed');
});
