// Standalone integration test. Start the replay-enabled frontend first (backend/README.md).
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium, expect } from '@playwright/test';
import { createSelfTestServer } from '../../backend/dist/server.js';
import { loadAndCompileKnowledgeBase } from '../../backend/dist/ai-core/index.js';

const origin = process.env.SELF_TEST_UI_ORIGIN ?? 'http://localhost:3000';
const backendPort = Number(process.env.SELF_TEST_PORT ?? 4000);
const reply = 'Tôi không đọc mã đâu.';
let audioUploads = 0;
let streamingFrames = 0;
let streamsOpened = 0;
let streamsClosed = 0;
let sawNonSilentStream = false;
const backend = createSelfTestServer({
  allowedOrigin: origin,
  knowledge: loadAndCompileKnowledgeBase('strict_release'),
  streamingSpeech: {
    open(onTranscript) {
      streamsOpened++;
      let frames = 0;
      let closed = false;
      return {
        write(pcm) {
          assert.equal(pcm.length, 1280, '40ms mono16k PCM frame');
          assert.equal(closed, false);
          streamingFrames++;
          frames++;
          sawNonSilentStream ||= pcm.some((byte) => byte !== 0);
          const tick = frames % 50;
          if (tick === 10 || tick === 20)
            onTranscript({
              spanId: 'browser-stream-' + Math.floor(frames / 50),
              revision: tick === 10 ? 1 : 2,
              startMs: Math.floor(frames / 50) * 2000,
              endMs: frames * 40,
              text: tick === 10 ? 'Tôi không đọc' : reply,
              isFinal: tick === 20,
              stability: tick === 10 ? 0.9 : 1,
            });
          return true;
        },
        close() {
          if (!closed) {
            closed = true;
            streamsClosed++;
          }
        },
      };
    },
  },
  // Only the provider boundary is simulated. The scheduler, validation, policy,
  // HTTP, WebSocket, recording, browser reducer and report are the real implementations.
  extractor: {
    adapterId: 'browser-test',
    promptVersion: 'synthetic',
    async extract({ recentSpans }) {
      const concepts = [
        ['cán bộ công an', 'CLAIM', 'AUTHORITY_CLAIM', 'DIRECT'],
        ['nói với ai', 'TACTIC', 'ISOLATION', 'DIRECT'],
        ['chuyển tiền ngay', 'ACTION', 'TRANSFER', 'DIRECT'],
        ['không được chia sẻ mã OTP', 'ACTION', 'DISCLOSE_SECRET', 'NEGATED'],
      ];
      const findings = recentSpans.flatMap((span) =>
        concepts
          .filter(([text]) => span.textRedacted.includes(text))
          .map(([, kind, taxonomyId, assertion]) => ({
            kind,
            taxonomyId,
            assertion,
            actor: span.speaker,
            observationSupport: 'SUPPORTED',
            evidence: [{ spanId: span.spanId, quote: span.textRedacted }],
          })),
      );
      return {
        ok: true,
        wireValid: true,
        canonicalExtractionJson: JSON.stringify({
          findings,
          scenarioHypotheses: [],
          uncertainties: [],
          truncated: false,
        }),
        retractedTargets: [],
        providerLatencyMs: 0,
      };
    },
  },
  async transcribe(pcm) {
    assert.ok(
      pcm.length > 3000 && pcm.length <= 640000 && pcm.length % 2 === 0,
    );
    assert.ok(
      pcm.some((byte) => byte !== 0),
      'synthetic microphone produced non-silent PCM',
    );
    audioUploads++;
    return reply;
  },
});
backend.server.listen(backendPort);
await once(backend.server, 'listening');
let browser;
let page;
try {
  browser = await chromium.launch({
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  });
  const context = await browser.newContext({
    permissions: ['microphone'],
    viewport: { width: 1440, height: 1000 },
  });
  page = await context.newPage();
  await page.addInitScript(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    window.__engineMicrophones = [];
    navigator.mediaDevices.getUserMedia = async (...args) => {
      const stream = await original(...args);
      window.__engineMicrophones.push(stream);
      return stream;
    };
  });
  const frames = [];
  page.on('websocket', (ws) =>
    ws.on('framereceived', (frame) => {
      if (ws.url().endsWith('/v1/self-test/events'))
        frames.push(JSON.parse(frame.payload.toString()));
    }),
  );
  async function launch(scenario) {
    await page.goto(origin + '/self-test/' + scenario);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Bắt đầu chạy tình huống' }).click();
    await expect(
      page.getByRole('button', { name: 'Bắt đầu cuộc gọi', exact: true }),
    ).toBeEnabled({ timeout: 15000 });
  }
  async function decision(act) {
    const index = frames.length;
    await act();
    await expect
      .poll(
        () =>
          frames.slice(index).find((e) => e.type === 'policy.issued')?.decision
            .level,
        { timeout: 10000 },
      )
      .toBeTruthy();
    return frames.slice(index).find((e) => e.type === 'policy.issued').decision;
  }
  const advance = () =>
    page.getByRole('button', { name: 'Hiện lời người gọi tiếp theo' }).click();
  await launch('police-impersonation');
  const firstRunUrl = page.url();
  await page
    .getByRole('button', { name: 'Bắt đầu cuộc gọi', exact: true })
    .click();
  await expect.poll(() => streamsOpened, { timeout: 10000 }).toBe(1);
  await expect
    .poll(() => streamingFrames, { timeout: 10000 })
    .toBeGreaterThan(25);
  await page.getByRole('button', { name: 'Tắt micro', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Bật micro', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  assert.equal(
    await page.evaluate(() =>
      window.__engineMicrophones
        .at(-1)
        .getAudioTracks()
        .every((track) => !track.enabled),
    ),
    true,
    'phone mute disables actual microphone tracks',
  );
  await page.getByRole('button', { name: 'Bật micro', exact: true }).click();
  assert.equal(
    await page.evaluate(() =>
      window.__engineMicrophones
        .at(-1)
        .getAudioTracks()
        .every((track) => track.enabled),
    ),
    true,
  );
  await page
    .getByRole('button', { name: 'Tắt âm thanh người gọi', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Bật âm thanh người gọi', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page
    .getByRole('button', { name: 'Bật âm thanh người gọi', exact: true })
    .click();
  const warning = page.locator('.ws-phone-report[data-level=critical]');
  await expect(warning).toBeVisible({ timeout: 30000 });
  await expect(page.locator('.ws-evidence-pane')).toContainText(
    'Hãy chuyển tiền ngay',
  );
  assert.equal(
    await page.getByRole('dialog').count(),
    0,
    'merged report remains inside the phone',
  );
  await page.screenshot({
    path: 'frontend/.cache/phone-live-desktop.png',
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'Kết thúc và xác minh', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Gọi lại', exact: true }),
  ).toBeEnabled({ timeout: 10000 });
  assert.equal(
    await page.evaluate(() =>
      window.__engineMicrophones.every((stream) =>
        stream.getTracks().every((track) => track.readyState === 'ended'),
      ),
    ),
    true,
  );
  await page.getByRole('button', { name: 'Gọi lại', exact: true }).click();
  await expect.poll(() => page.url(), { timeout: 15000 }).not.toBe(firstRunUrl);
  await expect.poll(() => streamsOpened, { timeout: 10000 }).toBe(2);
  await expect(
    page.getByRole('button', { name: 'Kết thúc lượt thử', exact: true }),
  ).toBeEnabled();
  await page
    .getByRole('button', { name: 'Kết thúc lượt thử', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Gọi lại', exact: true }),
  ).toBeEnabled({ timeout: 10000 });
  await page
    .getByRole('link', { name: 'Xem chi tiết kỹ thuật', exact: true })
    .click();
  await expect(page).toHaveURL(/\/result\?run=/);
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText('Bạn vừa kiểm tra các khả năng');
  await page.reload();
  await expect(heading).toHaveText('Bạn vừa kiểm tra các khả năng');

  await page.setViewportSize({ width: 390, height: 844 });
  await launch('otp-negation');
  const mobileFirst = frames.length;
  await page
    .getByRole('button', { name: 'Bắt đầu cuộc gọi', exact: true })
    .click();
  await expect
    .poll(
      () =>
        frames
          .slice(mobileFirst)
          .find((event) => event.type === 'policy.issued')?.decision.level,
      { timeout: 10000 },
    )
    .toBe('info');
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
    'merged mobile phone layout has no horizontal overflow',
  );
  await page.screenshot({
    path: 'frontend/.cache/phone-live-mobile.png',
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'Kết thúc lượt thử', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Gọi lại', exact: true }),
  ).toBeEnabled({ timeout: 10000 });
  await page.setViewportSize({ width: 1440, height: 1000 });

  async function launchEngine(scenario) {
    await page.goto(origin + '/engine-test');
    await page.getByLabel('Kịch bản').selectOption(scenario);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Tạo phiên kiểm thử' }).click();
    await expect(
      page.getByRole('button', { name: 'Hiện lời người gọi tiếp theo' }),
    ).toBeEnabled({ timeout: 10000 });
  }
  await launchEngine('otp-negation');
  assert.equal((await decision(advance)).level, 'info');
  const runUrl = page.url();
  await page.reload();
  const advanceButton = page.getByRole('button', {
    name: 'Hiện lời người gọi tiếp theo',
  });
  await expect(advanceButton).toBeEnabled();
  await page.getByRole('textbox', { name: 'Lời đáp của bạn' }).fill(reply);
  assert.equal(
    (
      await decision(() =>
        page.getByRole('button', { name: 'Gửi lời đáp' }).click(),
      )
    ).level,
    'info',
  );
  await decision(async () => {
    const mic = page.getByRole('button', { name: 'Giữ để ghi âm' });
    await mic.focus();
    await page.keyboard.down('Space');
    try {
      await expect(
        page.getByRole('button', { name: 'Đang ghi âm…' }),
      ).toBeVisible();
      // Collect actual MediaRecorder frames from Chromium's synthetic device.
      await new Promise((resolve) => setTimeout(resolve, 850));
    } finally {
      await page.keyboard.up('Space');
    }
  });
  assert.equal(audioUploads, 1);
  assert.ok(
    frames.some(
      (e) =>
        e.type === 'transcript.upserted' &&
        e.utterance.text === reply &&
        e.utterance.speakerLabelVi.includes('giọng nói'),
    ),
  );
  const stored = await page.evaluate(() =>
    JSON.stringify([
      Object.entries(sessionStorage),
      Object.entries(localStorage),
    ]),
  );
  assert.ok(!stored.includes(reply));
  await page.getByRole('button', { name: 'Dừng và xóa lượt thử' }).click();
  await page.waitForURL((url) => url.href !== runUrl);
  await page.goto(runUrl);
  await expect(
    page.getByRole('textbox', { name: 'Lời đáp của bạn' }),
  ).toHaveCount(0);
  // The independent diagnostic surface uses the same real backend lifecycle.
  await page.goto(origin + '/engine-test');
  await page.getByLabel('Kịch bản').selectOption('otp-negation');
  await expect(
    page.getByRole('button', { name: 'Tạo phiên kiểm thử' }),
  ).toBeDisabled();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Tạo phiên kiểm thử' }).click();
  await expect(page).toHaveURL(/\/engine-test\?run=/);
  const engineRunUrl = page.url();
  await expect(advanceButton).toBeEnabled({ timeout: 15000 });
  assert.equal((await decision(advance)).level, 'info');
  const transcript = page.locator('section').filter({
    has: page.getByRole('heading', {
      name: 'Transcript thực tế',
      exact: true,
    }),
  });
  await expect(transcript).toContainText('OTP');
  const typedReply = 'Tôi sẽ tự xác minh qua ngân hàng.';
  await page.getByRole('textbox', { name: 'Lời đáp của bạn' }).fill(typedReply);
  await decision(() =>
    page.getByRole('button', { name: 'Gửi lời đáp' }).click(),
  );
  await expect(transcript).toContainText(typedReply);
  await decision(async () => {
    const mic = page.getByRole('button', { name: 'Giữ để ghi âm' });
    await mic.focus();
    await page.keyboard.down('Space');
    try {
      await expect(
        page.getByRole('button', { name: 'Đang ghi âm…' }),
      ).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, 850));
    } finally {
      await page.keyboard.up('Space');
    }
  });
  assert.equal(audioUploads, 2);
  await expect(transcript).toContainText(reply);
  const tracePanel = page.locator('section').filter({
    has: page.getByRole('heading', { name: 'Local traces', exact: true }),
  });
  await expect(tracePanel.getByRole('table')).toBeVisible({ timeout: 10000 });
  await expect(tracePanel).toContainText('browser-test');
  await expect(tracePanel).toContainText('semantic_analysis');
  await expect(tracePanel).toContainText('synthetic');
  await page.reload();
  await expect(transcript).toContainText(typedReply);
  await expect(tracePanel.getByRole('table')).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: 'Kết thúc và xem kết quả' }).click();
  await expect(
    page.getByRole('heading', { name: 'Mức độ cuối phiên' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Dừng và xóa phiên', exact: true })
    .click();
  await expect(page).toHaveURL(origin + '/engine-test');
  await page.goto(engineRunUrl);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Không thể truy cập phiên này' }),
  ).toContainText('Không thể truy cập phiên này');
  await expect(
    page.getByRole('heading', { name: 'Local traces', exact: true }),
  ).toHaveCount(0);
  // Continuous browser test: actual AudioWorklet + fake Chromium microphone,
  // injected streaming provider only. No mocked UI, sockets, PCM or scheduler.
  await page.goto(origin + '/engine-test');
  await page.getByLabel('Kịch bản').selectOption('otp-negation');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Tạo phiên kiểm thử' }).click();
  await expect(page).toHaveURL(/\/engine-test\?run=/);
  const continuousUrl = page.url();
  const startContinuous = page.getByRole('button', {
    name: 'Bắt đầu liên tục',
    exact: true,
  });
  await expect(startContinuous).toBeEnabled({ timeout: 15000 });
  const consent = page.getByLabel(/Tôi đồng ý lưu chẩn đoán/);
  await expect(consent).not.toBeChecked();
  await consent.check();
  await expect(page.getByLabel('Chu kỳ phân tích')).toHaveValue('4000');
  await page.getByLabel('Chu kỳ phân tích').selectOption('3000');
  const continuousEventStart = frames.length;
  const streamsBefore = streamsOpened;
  const closedBefore = streamsClosed;
  const framesBefore = streamingFrames;
  await startContinuous.click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Micro đang truyền liên tục' }),
  ).toBeVisible();
  await expect
    .poll(() => streamingFrames - framesBefore, { timeout: 10000 })
    .toBeGreaterThan(30);
  assert.equal(
    streamsOpened,
    streamsBefore + 1,
    'one persistent streaming provider',
  );
  assert.equal(
    await page.evaluate(() => window.__engineMicrophones.length),
    1,
    'one microphone permission/capture session',
  );
  await expect(transcript).toContainText(reply);
  await expect
    .poll(
      () =>
        frames
          .slice(continuousEventStart)
          .filter(
            (event) =>
              event.type === 'transcript.upserted' &&
              event.utterance.speakerId === 'REMOTE_PARTICIPANT',
          ).length,
      { timeout: 10000 },
    )
    .toBeGreaterThan(0);
  assert.ok(
    frames
      .slice(continuousEventStart)
      .some(
        (event) =>
          event.type === 'transcript.upserted' &&
          event.utterance.isFinal === false,
      ),
    'real interim event rendered through canonical schema',
  );
  await expect(
    page.getByText(/Chẩn đoán chi tiết của lần gọi/).first(),
  ).toBeVisible({ timeout: 10000 });
  await page
    .getByText(/Chẩn đoán chi tiết của lần gọi/)
    .first()
    .click();
  await expect(
    page.getByText('Đầu vào model', { exact: true }).first(),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Dừng và giữ báo cáo', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Mức độ cuối phiên' }),
  ).toBeVisible({ timeout: 10000 });
  await expect.poll(() => streamsClosed).toBe(closedBefore + 1);
  assert.ok(
    sawNonSilentStream,
    'actual synthetic device generated non-silent PCM',
  );
  assert.equal(
    await page.evaluate(() =>
      window.__engineMicrophones.every((stream) =>
        stream.getTracks().every((track) => track.readyState === 'ended'),
      ),
    ),
    true,
    'Stop releases every browser microphone track',
  );
  const stoppedFrames = streamingFrames;
  await page.waitForTimeout(250);
  assert.equal(streamingFrames, stoppedFrames, 'no PCM after Stop');
  await expect(transcript).toContainText(reply);
  await page.reload();
  await expect(transcript).toContainText(reply);
  await page
    .getByRole('button', { name: 'Dừng và xóa phiên', exact: true })
    .click();
  await expect(page).toHaveURL(origin + '/engine-test');
  await page.goto(continuousUrl);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Không thể truy cập phiên này' }),
  ).toBeVisible();
  console.info(
    'PASS: continuous Start, automatic real audio clip, single uninterrupted microphone/stream, 40ms PCM, interim/final STT, opted-in diagnostic JSON, Stop flush/report/reload, track cleanup and purge.',
  );
  console.info(
    'PASS: engine-test consent, script, typed and recorded replies, actual transcript, owner traces, reload, completion and purge.',
  );
  console.info(
    'PASS: rendered grounded critical warning, persisted authorized report on reload, negated control, typed and microphone replies, reconnect and purge.',
  );
} catch (error) {
  if (page && !page.isClosed()) {
    console.error(
      'Browser alerts:',
      await page.getByRole('alert').allTextContents(),
    );
    await page.screenshot({
      path: 'frontend/.cache/phone-live-failure.png',
      fullPage: true,
    });
  }
  throw error;
} finally {
  await browser?.close();
  await backend.close();
}
