// Provider-independent browser regression. Start Next with the URLs below first.
// Caller, STT and TTS are injected; this does not evaluate model or speech quality.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { createSelfTestServer } from '../../backend/dist/server.js';
import { loadAndCompileKnowledgeBase } from '../../backend/dist/ai-core/kb_compiler.js';

const origin = process.env.SELF_TEST_UI_ORIGIN ?? 'http://localhost:3105';
const port = Number(process.env.SELF_TEST_PORT ?? 4105);
const output = resolve('frontend/.cache/playwright/bounded-call');
await mkdir(output, { recursive: true });
function wav(seconds) {
  const pcmBytes = Math.round(seconds * 16000) * 2;
  const buffer = Buffer.alloc(44 + pcmBytes);
  buffer.write('RIFF');
  buffer.writeUInt32LE(36 + pcmBytes, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(16000, 24);
  buffer.writeUInt32LE(32000, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(pcmBytes, 40);
  return buffer;
}
const micPath = resolve(output, 'silent-microphone.wav');
await writeFile(micPath, wav(30));
let frames = 0,
  closed = 0;
const callerRequests = [];
const controllerIds = new Map();
const lines = [
  'Tôi là cán bộ công an, cần xác minh tài khoản của bạn.',
  'Bạn không được nói với ai về cuộc gọi này.',
  'Hãy mở đường link trong tin nhắn Zalo và chuyển tiền ngay.',
  'Tôi xin kết thúc cuộc gọi.',
];
const app = createSelfTestServer({
  allowedOrigin: origin,
  knowledge: loadAndCompileKnowledgeBase('strict_release'),
  callerAgent: {
    async generateReply(params) {
      callerRequests.push(params);
      return {
        text: lines[params.turnNumber - 1],
        endConversation: params.turnNumber === 4,
      };
    },
  },
  synthesizeSpeech: async () => ({
    audioBase64: wav(0.4).toString('base64'),
    mimeType: 'audio/wav',
  }),
  streamingSpeech: {
    open() {
      return {
        write() {
          frames++;
          return true;
        },
        close() {
          closed++;
        },
        async finish() {},
      };
    },
  },
  extractor: {
    adapterId: 'browser-fixture',
    promptVersion: 'bounded-test',
    async extract({ recentSpans, priorActiveFindings }) {
      const concepts = [
        ['cán bộ công an', 'CLAIM', 'AUTHORITY_CLAIM'],
        ['không được nói với ai', 'TACTIC', 'ISOLATION'],
        ['mở đường link', 'ACTION', 'OPEN_LINK'],
        ['chuyển tiền ngay', 'ACTION', 'TRANSFER'],
      ];
      const findings = recentSpans.flatMap((span) =>
        concepts
          .filter(
            ([text, , id]) =>
              span.textRedacted.includes(text) &&
              !priorActiveFindings.some((finding) => finding.taxonomyId === id),
          )
          .map(([, kind, taxonomyId]) => ({
            kind,
            taxonomyId,
            actor: 'REMOTE_PARTICIPANT',
            assertion: 'DIRECT',
            observationSupport: 'SUPPORTED',
            evidence: [{ spanId: span.spanId, quote: span.textRedacted }],
          })),
      );
      return {
        ok: true,
        wireValid: true,
        providerLatencyMs: 0,
        canonicalExtractionJson: JSON.stringify({
          findings,
          scenarioHypotheses: [],
          uncertainties: [],
          truncated: false,
        }),
      };
    },
  },
});
app.server.listen(port, '127.0.0.1');
await once(app.server, 'listening');
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--use-file-for-fake-audio-capture=' + micPath,
    ],
  });
  for (const [name, width, height] of [
    ['desktop', 1440, 1000],
    ['mobile', 390, 844],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      permissions: ['microphone'],
    });
    const page = await context.newPage();
    page.on('request', (request) => {
      const match = /\/api\/self-test\/([^/]+)\/continuous$/.exec(
        request.url(),
      );
      if (match)
        controllerIds.set(
          match[1],
          request.headers()['x-self-test-controller'],
        );
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      const original = navigator.mediaDevices.getUserMedia.bind(
        navigator.mediaDevices,
      );
      window.__testStreams = [];
      navigator.mediaDevices.getUserMedia = async (...args) => {
        const stream = await original(...args);
        window.__testStreams.push(stream);
        return stream;
      };
    });
    await page.goto(origin + '/self-test/police-impersonation');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Bắt đầu chạy tình huống' }).click();
    await page
      .getByRole('button', { name: 'Bắt đầu kiểm tra', exact: true })
      .click();
    for (let turn = 1; turn <= 3; turn++) {
      await expect(page.locator('.ws-live-turn-bar')).toHaveAttribute(
        'data-phase',
        'waiting-user',
        { timeout: 20000 },
      );
      if (turn === 3) {
        await expect(
          page.locator('.ws-phone-column .ws-action-guidance'),
        ).toBeVisible({ timeout: 10000 });
        await page
          .locator('.ws-phone-frame')
          .screenshot({ path: `${output}/${name}-warning.png` });
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
        );
      }
      await page
        .getByRole('button', { name: 'Tôi đã nói xong', exact: true })
        .click();
    }
    await expect(page.locator('.ws-phone-column')).toHaveAttribute(
      'data-phone-view',
      'result',
      { timeout: 15000 },
    );
    await expect(
      page.locator('.ws-phone-column .ws-action-guidance'),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() =>
          window.__testStreams.every((stream) =>
            stream.getTracks().every((track) => track.readyState === 'ended'),
          ),
        ),
      )
      .toBe(true);
    await page
      .locator('.ws-phone-frame')
      .screenshot({ path: `${output}/${name}-report.png` });
    const runUrl = page.url();
    await page.reload();
    await expect(page.locator('.ws-phone-column')).toHaveAttribute(
      'data-phone-view',
      'result',
    );
    await expect(
      page.getByRole('button', { name: 'Bắt đầu cuộc gọi', exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole('link', { name: 'Xem chi tiết kỹ thuật', exact: true })
      .click();
    await expect(page.locator('.ws-cross-channel-roadmap')).toBeVisible();
    await page.locator('.ws-cross-channel-roadmap summary').click();
    await expect(page.locator('.ws-cross-channel-roadmap')).toContainText(
      'Chưa có trong MVP',
    );
    await page.screenshot({
      path: `${output}/${name}-details.png`,
      fullPage: true,
    });
    await page.reload();
    await expect(page.locator('.ws-action-guidance')).toContainText(
      'đường link',
    );
    const runId = new URL(runUrl).searchParams.get('run');
    // Use the owner/controller protocol for cleanup; the Next proxy separately
    // requires a browser Origin header, which APIRequestContext does not supply.
    const ownerCookie = (await context.cookies()).find(
      (cookie) => cookie.name === 'callshield-run-' + runId,
    );
    const response = await fetch(
      `http://127.0.0.1:${port}/v1/self-test/runs/${runId}/stop`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + ownerCookie.value,
          'X-Self-Test-Controller': controllerIds.get(runId),
        },
      },
    );
    assert.equal(response.status, 204);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(
      `${name}: 4 observed turns, automatic closure, released microphone, report reload and roadmap passed`,
    );
  }
  assert.ok(frames > 0);
  assert.equal(callerRequests.length, 8);
  assert.equal(closed, 2);
} finally {
  await browser?.close();
  await app.close();
}
