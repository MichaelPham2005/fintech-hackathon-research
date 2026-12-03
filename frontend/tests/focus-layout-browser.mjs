// Geometry checks only: creates an authorized empty synthetic run, never starts capture/inference.
import { chromium, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const origin = process.env.SELF_TEST_UI_ORIGIN ?? 'http://localhost:3000';
const output = '.cache/playwright/focus-layout';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  for (const [name, width, height] of [
    ['desktop', 1440, 900],
    ['mobile', 390, 844],
  ]) {
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    let snapshot, sendSnapshot, lastFixture;
    await page.routeWebSocket('**/v1/self-test/events', (socket) => {
      const server = socket.connectToServer();
      server.onMessage((message) => {
        const event = JSON.parse(message.toString());
        if (event.type === 'run.snapshot') {
          snapshot = event;
          sendSnapshot = (value) => socket.send(JSON.stringify(value));
        }
        socket.send(message);
      });
    });
    await page.goto(origin + '/self-test/police-impersonation');
    const consent = page.getByRole('checkbox');
    const launch = page.getByRole('button', {
      name: 'Bắt đầu chạy tình huống',
    });
    await expect(launch).toBeDisabled();
    if (name === 'desktop') await expect(launch).toBeInViewport({ ratio: 1 });
    await page.screenshot({
      path: `${output}/${name}-consent.png`,
      fullPage: true,
    });
    await consent.check();
    await launch.click();
    await page.waitForURL(/\?run=/);
    await expect(
      page.getByRole('region', { name: 'Kiểm tra cuộc gọi trực tiếp' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Chi tiết agent' }),
    ).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.ws-stage-rail')).toBeVisible();
    if (name === 'desktop') {
      await expect(page.locator('.ws-phone-frame')).toBeInViewport({
        ratio: 1,
      });
      await expect(
        page.getByRole('button', { name: 'Tắt micro' }),
      ).toBeInViewport({ ratio: 1 });
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    expect(overflow).toBe(false);
    await page.screenshot({
      path: `${output}/${name}-ready.png`,
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Chi tiết agent' }).click();
    await expect(
      page.getByRole('button', { name: 'Chi tiết agent' }),
    ).toHaveAttribute('aria-expanded', 'false');
    await page.screenshot({
      path: `${output}/${name}-details.png`,
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Chi tiết agent' }).click();
    await expect.poll(() => !!sendSnapshot, { timeout: 15000 }).toBe(true);
    // Synthetic event snapshots exercise real React/Zod/reducer/layout code. No provider call.
    for (const [index, level] of ['info', 'caution', 'critical'].entries()) {
      const fixture = structuredClone(snapshot);
      fixture.eventId = `layout-${level}`;
      fixture.stateVersion = (snapshot.stateVersion ?? 0) + index + 1;
      const run = fixture.run,
        at = new Date().toISOString();
      const quote = 'Hãy chuyển tiền ngay để hoàn tất xác minh.';
      const action =
        'Không chuyển tiền hoặc cung cấp bí mật theo yêu cầu chưa xác minh. Liên hệ cơ quan Công an qua kênh độc lập.';
      // Preparing avoids the disconnected-live-runtime guard: no capture is opened in this fixture test.
      run.status = level === 'info' ? 'preparing' : 'playing';
      run.protectionState = level === 'info' ? 'active' : level;
      run.transcript = [
        {
          id: 'layout-turn',
          runId: run.id,
          speakerId: 'REMOTE_PARTICIPANT',
          speakerLabelVi: 'Người gọi mẫu',
          startedAtMs: 0,
          endedAtMs: 1000,
          text: quote,
          isFinal: true,
          assertionType: 'direct',
        },
      ];
      run.evidence = [
        {
          id: 'layout-evidence',
          utteranceId: 'layout-turn',
          quote,
          assertionType: 'direct',
          source: 'current_run',
          status: 'validated',
          createdAt: at,
        },
      ];
      run.observations = [
        {
          id: 'layout-finding',
          code: 'TRANSFER',
          labelVi: 'Yêu cầu chuyển tiền',
          summaryVi: quote,
          evidenceIds: ['layout-evidence'],
          status: 'validated',
          createdAt: at,
          updatedAt: at,
        },
      ];
      run.policyDecisions = [
        {
          id: `layout-policy-${level}`,
          level,
          labelVi:
            level === 'critical'
              ? 'Nguy cơ nghiêm trọng'
              : level === 'caution'
                ? 'Cần thận trọng'
                : 'Thông tin',
          summaryVi: quote + ' ' + action,
          actionVi: action,
          reasonCodes: ['TRANSFER'],
          observationIds: ['layout-finding'],
          policyVersion: 'synthetic-layout',
          issuedAt: at,
        },
      ];
      run.observations.push({
        ...run.observations[0],
        id: 'layout-urgency',
        code: 'URGENCY',
        labelVi: 'Thúc ép thời gian',
      });
      run.policyDecisions[0].observationIds.push('layout-urgency');
      sendSnapshot(fixture);
      lastFixture = fixture;
      await expect(page.locator('.ws-phone-column')).toHaveAttribute(
        'data-phone-view',
        level === 'critical' ? 'warning' : 'call',
      );
      if (level === 'info')
        await expect(page.locator('.ws-monitoring-pill')).toHaveText(
          'Bảo vệ đang hoạt động',
        );
      if (level === 'caution') {
        await expect(page.locator('.ws-phone-headsup')).toBeVisible();
        await expect(
          page.getByRole('button', { name: 'Tắt micro' }),
        ).toBeVisible();
      }
      if (level === 'critical') {
        await expect(
          page.locator('.ws-phone-screen > .ws-warning-controls'),
        ).toBeVisible();
        await expect(
          page
            .locator('.ws-phone-screen > .ws-warning-controls')
            .getByRole('button', { name: 'Kết thúc và xác minh' }),
        ).toBeInViewport({ ratio: 1 });
      }
      await page.locator('.ws-phone-frame').scrollIntoViewIfNeeded();
      await page
        .locator('.ws-phone-frame')
        .evaluate((node) =>
          window.scrollTo(
            0,
            window.scrollY +
              node.getBoundingClientRect().bottom -
              innerHeight +
              8,
          ),
        );
      await page
        .locator('.ws-phone-frame')
        .screenshot({ path: `${output}/${name}-${level}-phone.png` });
      const dimensions = await page
        .locator('.ws-phone-content')
        .evaluate((node) => ({
          scroll: node.scrollHeight,
          client: node.clientHeight,
        }));
      expect(
        dimensions.scroll,
        `${name} ${level} phone text must fit`,
      ).toBeLessThanOrEqual(dimensions.client + 1);
      await page
        .locator('.ws-phone-frame')
        .screenshot({ path: `${output}/${name}-${level}-phone.png` });
    }
    const completed = structuredClone(lastFixture);
    completed.eventId = 'layout-completed';
    completed.stateVersion++;
    completed.run.status = 'completed';
    completed.run.protectionState = 'stopped';
    sendSnapshot(completed);
    await expect(page.locator('.ws-phone-column')).toHaveAttribute(
      'data-phone-view',
      'result',
    );
    await expect(page.locator('.ws-evidence-pane .ws-policy')).toContainText(
      'Nguy cơ nghiêm trọng',
    );
    await page.screenshot({
      path: `${output}/${name}-completed.png`,
      fullPage: true,
    });
    await page.request.post(`${origin}/api/self-test/${snapshot.run.id}/stop`);
    await context.close();
    console.log(
      `${name} ${width}x${height}: consent, ready, details, 3 zero-scroll phone states, completion passed (synthetic events)`,
    );
  }
} finally {
  await browser.close();
}
