// Explicit opt-in. Only built-in fictional scripts and the synthetic microphone fixture enter this test.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, expect } from '@playwright/test';
import { createSelfTestServer } from '../../backend/dist/server.js';
import {
  GeminiCompactExtractorAdapter,
  loadAndCompileKnowledgeBase,
} from '../../backend/dist/ai-core/index.js';
import { createGoogleTranscriber } from '../../backend/dist/speech.js';

if (!process.argv.includes('--live-google') || !process.env.GEMINI_API_KEY)
  throw new Error(
    'Supply --live-google and a backend GEMINI_API_KEY to run this paid/quota-consuming smoke test.',
  );
const root = fileURLToPath(new URL('../../', import.meta.url));
const dist = path.join(root, 'backend/dist');
const audio = path.join(
  root,
  'feasibility-tests/datasets/audio/AUD_11_OVERLAPPING_SPEAKERS_protected_user_track.wav',
);
const digest = (file) =>
  createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function manifest() {
  const files = [
    ...fs
      .readdirSync(dist, { recursive: true })
      .filter((f) => f.endsWith('.js'))
      .map((f) => path.join(dist, f)),
    audio,
    path.join(root, 'backend/package-lock.json'),
    path.join(root, 'backend/assets/04_vietnam_scam_knowledge_base.json'),
    fileURLToPath(import.meta.url),
  ];
  return Object.fromEntries(
    files.map((f) => [path.relative(root, f).replaceAll('\\', '/'), digest(f)]),
  );
}
const origin = process.env.SELF_TEST_UI_ORIGIN ?? 'http://localhost:3000';
const modelId = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
const provider = new GeminiCompactExtractorAdapter({
  apiKey: process.env.GEMINI_API_KEY,
  modelId,
});
const report = {
  timestamp: new Date().toISOString(),
  node: process.version,
  modelId,
  prompt: provider.promptVersion,
  thinking: 'minimal',
  temperature: 0,
  maxOutputTokens: 1536,
  deadlineMs: 2000,
  origin,
  execution:
    'Local production frontend, real Gemini, optional real Google STT, synthetic speech only',
  frontendArtifact: process.env.SELF_TEST_UI_ARTIFACT || 'unrecorded',
  sourceBefore: manifest(),
  attempts: [],
  decisions: [],
  speech: [],
};
const reportFile = process.env.SELF_TEST_REPORT;
function save() {
  if (reportFile)
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2) + '\n');
}
if (reportFile)
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2), { flag: 'wx' });
let providerBlocked = false;
const stt = process.env.GOOGLE_CLOUD_PROJECT
  ? createGoogleTranscriber(process.env.GOOGLE_CLOUD_PROJECT)
  : null;
const backend = createSelfTestServer({
  allowedOrigin: origin,
  modelId,
  knowledge: loadAndCompileKnowledgeBase('strict_release'),
  extractor: {
    adapterId: provider.adapterId,
    promptVersion: provider.promptVersion,
    async extract(req) {
      if (providerBlocked || report.attempts.length >= 5)
        throw Error('Smoke request limit');
      const row = {
        prefix: req.recentSpans.map((s) => ({
          speaker: s.speaker,
          text: s.textRedacted,
        })),
        timeoutMs: req.timeoutMs,
      };
      report.attempts.push(row);
      const r = await provider.extract(req);
      Object.assign(row, {
        http: r.httpStatus,
        error: r.errorCode,
        wireValid: r.wireValid,
        providerMs: r.providerLatencyMs,
        inputTokens: r.inputTokens,
        outputTokens: r.outputTokens,
      });
      if ([400, 401, 402, 403, 404, 429].includes(r.httpStatus))
        providerBlocked = true;
      save();
      return r;
    },
  },
  transcribe: stt
    ? async (pcm, signal) => {
        assert.equal(report.speech.length, 0);
        const started = performance.now();
        const row = { pcmMs: pcm.length / 32 };
        report.speech.push(row);
        try {
          const text = await stt(pcm, signal);
          Object.assign(row, {
            text,
            status: text ? 'transcribed' : 'silence',
          });
          return text;
        } catch (e) {
          row.status = 'provider_unavailable';
          throw e;
        } finally {
          row.sttMs = performance.now() - started;
          save();
        }
      }
    : undefined,
});
backend.server.listen(Number(process.env.SELF_TEST_PORT || 4000));
await once(backend.server, 'listening');
let browser;
try {
  browser = await chromium.launch({
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--use-file-for-fake-audio-capture=' + audio,
    ],
  });
  const page = await browser.newPage({
    permissions: ['microphone'],
    viewport: { width: 1440, height: 1000 },
  });
  const frames = [];
  page.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      if (ws.url().endsWith('/v1/self-test/events'))
        frames.push({
          ...JSON.parse(payload.toString()),
          receipt: performance.now(),
        });
    }),
  );
  for (const [scenario, n] of [
    ['otp-negation', 1],
    ['police-impersonation', 3],
  ]) {
    if (providerBlocked) break;
    // Keep this bounded provider comparison on the manual diagnostic surface.
    // The production phone starts automatic continuous playback instead.
    await page.goto(origin + '/engine-test');
    await page.getByLabel('Kịch bản').selectOption(scenario);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Tạo phiên kiểm thử' }).click();
    const advance = page.getByRole('button', {
      name: 'Hiện lời người gọi tiếp theo',
    });
    await expect(advance).toBeEnabled({ timeout: 15000 });
    const count = n + (stt && scenario === 'otp-negation' ? 1 : 0);
    for (let i = 0; i < count && !providerBlocked; i++) {
      if (await page.getByRole('dialog').isVisible())
        await page.keyboard.press('Escape');
      const first = frames.length;
      const voice = i === n;
      let start = performance.now();
      if (voice) {
        await page.getByRole('button', { name: 'Giữ để ghi âm' }).focus();
        await page.keyboard.down('Space');
        await expect(
          page.getByRole('button', { name: 'Đang ghi âm…' }),
        ).toBeVisible();
        await delay(4000);
        start = performance.now();
        await page.keyboard.up('Space');
      } else await advance.click();
      const result = () =>
        frames
          .slice(first)
          .find(
            (e) =>
              e.type === 'policy.issued' ||
              (e.type === 'stage.updated' && e.stage.status === 'degraded') ||
              e.type === 'service.degraded',
          );
      await expect.poll(() => Boolean(result()), { timeout: 25000 }).toBe(true);
      const event = result();
      const level =
        event.type === 'policy.issued' ? event.decision.level : null;
      const expected = level === 'info' ? 'active' : (level ?? 'degraded');
      const badge = page
        .locator('p')
        .filter({ hasText: /^Trạng thái bảo vệ:/ });
      await expect(badge).toContainText(expected);
      const row = {
        scenario,
        source: voice ? 'synthetic microphone' : 'fixed text',
        turn: i + 1,
        level,
        rendered: await badge.textContent(),
        actionToSocketMs: event.receipt - start,
      };
      report.decisions.push(row);
      save();
      console.info(JSON.stringify(row));
      // Let the wrapper record provider cancellation before deciding whether to send another request.
      await delay(200);
    }
  }
} finally {
  await browser?.close();
  await backend.close();
  report.sourceUnchanged =
    JSON.stringify(manifest()) === JSON.stringify(report.sourceBefore);
  save();
  console.info(
    'Gemini attempts:',
    report.attempts.length,
    'STT attempts:',
    report.speech.length,
  );
}
