import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocket } from 'ws';
import { createSelfTestServer } from '../dist/server.js';
import { GeminiCompactExtractorAdapter, loadAndCompileKnowledgeBase } from '../dist/ai-core/index.js';
import { createGoogleStreamingSpeech } from '../dist/streaming-speech.js';

if (!process.argv.includes('--live-google') || !process.env.GEMINI_API_KEY || !process.env.GOOGLE_CLOUD_PROJECT)
  throw new Error('Explicit --live-google, GEMINI_API_KEY and GOOGLE_CLOUD_PROJECT required');
async function sources() {
  const directory = new URL('../dist/', import.meta.url);
  const files = (await readdir(directory, { recursive: true })).filter(f => f.endsWith('.js')).sort();
  const result = {};
  for (const file of files) result[file] = createHash('sha256').update(await readFile(new URL(file.replaceAll('\\', '/'), directory))).digest('hex');
  for (const file of ['../package-lock.json', '../assets/04_vietnam_scam_knowledge_base.json', '../../frontend/public/engine-test-audio/manifest.json', '../../frontend/public/engine-test-audio/otp-negation-1.wav']) {
    result[file] = createHash('sha256').update(await readFile(new URL(file, directory))).digest('hex');
  }
  result.runner = createHash('sha256').update(await readFile(fileURLToPath(import.meta.url))).digest('hex');
  return result;
}
const report = { at: new Date().toISOString(), synthetic: true, model: process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite', intervalMs: 4000, thinking: 'minimal', maxOutputTokens: 1536, sourceBefore: await sources(), attempts: [], events: [] };
const provider = new GeminiCompactExtractorAdapter({ apiKey: process.env.GEMINI_API_KEY, modelId: report.model });
const app = createSelfTestServer({
  allowedOrigin: 'http://localhost:3000', modelId: report.model, knowledge: loadAndCompileKnowledgeBase(),
  streamingSpeech: createGoogleStreamingSpeech(process.env.GOOGLE_CLOUD_PROJECT),
  extractor: { adapterId: provider.adapterId, promptVersion: provider.promptVersion, async extract(request) {
    const attempt = { number: report.attempts.length + 1, dispatchedAt: new Date().toISOString(), invokedProvider: false };
    report.attempts.push(attempt);
    if (attempt.number > 6) throw new Error('Bounded smoke quota exhausted');
    attempt.invokedProvider = true;
    const result = await provider.extract(request);
    Object.assign(attempt, { ok: result.ok, wireValid: result.wireValid, status: result.httpStatus, error: result.errorCode, timedOut: result.timedOut, inputTokens: result.usageAvailable === false ? null : result.inputTokens, outputTokens: result.usageAvailable === false ? null : result.outputTokens, providerMs: result.providerLatencyMs });
    return result;
  } },
});
app.server.listen(0, '127.0.0.1');
await once(app.server, 'listening');
const base = 'http://127.0.0.1:' + app.server.address().port;
let token, runId, eventSocket, audioSocket;
const post = async (suffix, body) => {
  const response = await fetch(base + '/v1/self-test/runs' + suffix, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error('HTTP_' + response.status);
  return response.status === 204 ? null : response.json();
};
const connect = async channel => {
  const { ticket } = await post('/' + runId + '/ticket', { channel });
  const socket = new WebSocket(base.replace('http:', 'ws:') + '/v1/self-test/events', { origin: 'http://localhost:3000' });
  await once(socket, 'open');
  const ready = once(socket, 'message');
  socket.send(JSON.stringify({ ticket }));
  await ready;
  return socket;
};
try {
  const created = await post('', { scenarioId: 'police-impersonation', consentAccepted: true, idempotencyKey: randomUUID() });
  token = created.accessToken; runId = created.run.id;
  eventSocket = await connect('events');
  eventSocket.on('message', data => report.events.push(JSON.parse(data)));
  audioSocket = await connect('audio');
  await post('/' + runId + '/continuous', { type: 'start', intervalMs: 4000, diagnostics: true });
  const audio = await readFile(new URL('../../frontend/public/engine-test-audio/otp-negation-1.wav', import.meta.url));
  let data;
  for (let p = 12; p + 8 <= audio.length;) { const size = audio.readUInt32LE(p + 4); if (audio.toString('ascii', p, p + 4) === 'data') data = audio.subarray(p + 8, p + 8 + size); p += 8 + size + size % 2; }
  if (!data) throw new Error('Missing fixture PCM');
  const pcm = Buffer.alloc(1280 * 440);
  for (let i = 0; i * 6 + 5 < data.length; i++) pcm.writeInt16LE(Math.round((data.readInt16LE(i * 6) + data.readInt16LE(i * 6 + 2) + data.readInt16LE(i * 6 + 4)) / 3), i * 2);
  const started = performance.now();
  const releaseTimes = [3700, 9910, 16210];
  let released = 0;
  for (let frame = 0; frame < 440; frame++) {
    if (audioSocket.readyState !== WebSocket.OPEN) throw new Error('Audio socket closed');
    audioSocket.send(pcm.subarray(frame * 1280, (frame + 1) * 1280));
    if (released < releaseTimes.length && performance.now() - started >= releaseTimes[released]) {
      await post('/' + runId + '/turns', { type: 'advance', commandId: randomUUID() }); released++;
    }
    await delay(Math.max(0, started + (frame + 1) * 40 - performance.now()));
  }
  await post('/' + runId + '/continuous', { type: 'stop' });
  const response = await fetch(base + '/v1/self-test/runs/' + runId + '/traces', { headers: { Authorization: 'Bearer ' + token } });
  if (!response.ok) throw new Error('Traces unavailable');
  report.traces = await response.json();
  report.completed = true;
} catch (error) { report.completed = false; report.error = /^[A-Za-z0-9_ ]+$/.test(error.message) ? error.message : 'SMOKE_FAILED'; }
finally {
  eventSocket?.close(); audioSocket?.close();
  await app.close();
  report.sourceAfter = await sources();
  report.sourceUnchanged = JSON.stringify(report.sourceBefore) === JSON.stringify(report.sourceAfter);
  const destination = new URL(`../verification/continuous-engine-${Date.now()}.json`, import.meta.url);
  await writeFile(destination, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ report: destination.pathname, completed: report.completed, attempts: report.attempts.length, valid: report.attempts.filter(r => r.ok && r.wireValid).length, policies: report.events.filter(e => e.type === 'policy.issued').map(e => e.decision.level), sourceUnchanged: report.sourceUnchanged }));
}
if (!report.completed) process.exitCode = 1;
