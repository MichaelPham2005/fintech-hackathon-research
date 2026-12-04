import { test, expect } from '@playwright/test';

test('landing forensics, context and pipeline work from the keyboard', async ({
  page,
}) => {
  await page.goto('/');
  const reminder = page.getByRole('tab', { name: 'Nhắc bảo mật ngân hàng' });
  await reminder.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByText('NO ALERT · Không có yêu cầu đáng ngờ trong câu này'),
  ).toBeVisible();
  const context = page.getByRole('tablist', {
    name: 'Cùng từ khóa, khác ý định',
  });
  await context.getByRole('tab', { name: 'Yêu cầu OTP', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('NEGATED · Lời khuyên bảo mật')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('REPORTED · Lời kể lại')).toBeVisible();
  await page.getByRole('tab', { name: /3 AI hiểu ngữ cảnh/ }).click();
  await expect(
    page.getByText('1,760 → 305 tokens', { exact: true }),
  ).toBeVisible();
  await page
    .getByText('Phương pháp đo, ngoại lệ và phiên bản', { exact: true })
    .click();
  await expect(page.getByText(/hai ngoại lệ 3.53 s và 4.75 s/)).toBeVisible();
  const deepLinks = page.locator('.scenario-links a');
  await expect(deepLinks).toHaveCount(8);
  for (const href of await deepLinks.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('href')!),
  )) {
    expect((await page.request.get(href)).status()).toBe(200);
  }
});

for (const width of [390, 768, 1280, 1440]) {
  test(
    'landing story fits and renders at ' + width + 'px',
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await page.getByRole('tab', { name: 'Nhắc bảo mật ngân hàng' }).click();
      await page.getByRole('tab', { name: /5 Quy tắc quyết định/ }).click();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await page.screenshot({
        path: '.cache/playwright/landing-' + width + '.png',
        fullPage: true,
      });
    },
  );
}

test('gateway exposes Self-Test and Live Test while keeping Auto Demo and the gallery unavailable', async ({
  page,
  request,
}) => {
  const response = await page.goto('/');
  expect(response?.headers()['content-security-policy']).toContain(
    "object-src 'none'",
  );
  expect(response?.headers()['content-security-policy']).not.toContain(
    'unsafe-eval',
  );
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(
    page
      .getByRole('navigation', { name: 'Điều hướng chính', exact: true })
      .getByRole('link'),
  ).toHaveCount(2);
  await expect(
    page.getByRole('link', { name: 'Khám phá tình huống', exact: true }),
  ).toHaveAttribute('href', '/self-test');
  await expect(
    page.getByRole('button', { name: 'Sắp có', exact: true }),
  ).toHaveCount(1);
  expect((await request.get('/self-test')).status()).toBe(200);
  for (const route of ['/demo-stage', '/dev/components', '/khong-ton-tai']) {
    expect((await request.get(route)).status()).toBe(404);
  }
  for (const route of ['/live', '/live/create'])
    expect((await request.get(route)).status()).toBe(200);
});

for (const width of [390, 1440]) {
  test(
    'public gateway opens the simulated Live Test from the keyboard at ' +
      width +
      'px',
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const live = page.getByRole('region', {
        name: 'Cuộc gọi trực tiếp',
        exact: true,
      });
      await expect(
        live.getByText('Mô phỏng giao diện', { exact: true }),
      ).toHaveCount(0);
      const action = live.getByRole('link', {
        name: 'Thử trên hai thiết bị',
        exact: true,
      });
      await action.focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/[/]live$/);
      await expect(
        page.getByText('2 người · 2 thiết bị', { exact: true }),
      ).toBeVisible();
      await page.getByRole('link', { name: 'Tạo phiên', exact: true }).click();
      await expect(page).toHaveURL(/[/]live[/]create$/);
      await expect(
        page.getByRole('button', { name: 'Tạo phiên', exact: true }),
      ).toBeVisible();
    },
  );
}

for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1280, 800],
  [1440, 900],
]) {
  test('shell and keyboard navigation at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Before money moves, words do.',
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    const primary = page.getByRole('link', {
      name: 'Khám phá tình huống',
      exact: true,
    });
    if (width === 390) {
      const box = await primary.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y + box!.height).toBeLessThanOrEqual(height);
    }
    await expect(
      page.getByText(
        'CallShield chỉ phân tích hội thoại trong cuộc gọi trên CallShield. Sản phẩm không nghe các cuộc gọi điện thoại thông thường hoặc cuộc gọi từ ứng dụng khác.',
      ),
    ).toBeVisible();
    await expect(
      page
        .locator('footer')
        .getByText('Cuộc gọi đến. Bạn làm chủ.', { exact: true }),
    ).toBeVisible();
    const footerNotice = page
      .locator('footer')
      .getByText(
        'CallShield hỗ trợ nhận biết dấu hiệu thao túng tài chính, không xác minh danh tính người gọi. Bạn giữ quyền quyết định cuối cùng.',
        { exact: true },
      );
    await expect(footerNotice).toBeVisible();
    if (width >= 1280) {
      expect(
        await footerNotice.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getClientRects().length;
        }),
      ).toBe(1);
    }
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Đến nội dung chính' });
    await expect(skip).toBeFocused();
    await expect(skip).toHaveCSS('outline-width', '2px');
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
    if (width < 1280) {
      const trigger = page.getByRole('button', { name: 'Mở điều hướng' });
      const box = await trigger.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
      await trigger.click();
      await expect(
        page.getByRole('dialog', { name: 'Điều hướng' }),
      ).toBeVisible();
      await expect(page.getByRole('status')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
    } else {
      await expect(
        page.getByRole('navigation', {
          name: 'Điều hướng chính',
          exact: true,
        }),
      ).toBeVisible();
    }
  });
}

test('primary action opens the existing Self-Test entry using the keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Before money moves, words do.',
  );
  await expect(
    page.getByRole('link', { name: 'Khám phá tình huống', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Đến nội dung chính' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Khám phá tình huống', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/self-test$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Khám phá CallShield',
  );
});

test('illustration loops automatically without playback controls', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const flow = page.getByRole('list', {
    name: 'Minh họa cách CallShield hỗ trợ',
  });
  await expect(flow).toBeVisible();
  await expect(
    page.getByRole('button', { name: /hiệu ứng minh họa/ }),
  ).toHaveCount(0);
  const infiniteCount = await flow.evaluate(
    (element) =>
      element
        .getAnimations({ subtree: true })
        .filter(
          (animation) => animation.effect!.getTiming().iterations === Infinity,
        ).length,
  );
  expect(infiniteCount).toBeGreaterThan(3);
  // Sample a node across a cycle boundary without waiting for an infinite animation.
  const colors = await flow
    .locator('.process-flow-node-0')
    .evaluate((element) => {
      const animation = element.getAnimations()[0];
      animation.currentTime = 720;
      const active = getComputedStyle(element).backgroundColor;
      animation.currentTime = 7200;
      const reset = getComputedStyle(element).backgroundColor;
      animation.currentTime = 7920;
      const next = getComputedStyle(element).backgroundColor;
      return { active, reset, next };
    });
  expect(colors.active).not.toBe(colors.reset);
  expect(colors.next).toBe(colors.active);
  const repeatability = await flow.evaluate((element) => {
    const animations = element.getAnimations({ subtree: true });
    const timings = animations.map((animation) =>
      animation.effect!.getTiming(),
    );
    animations.forEach((animation) => animation.pause());
    const normalize = (value: string) =>
      value.replace(/-?d+.d+/g, (number) => Number(number).toFixed(4));
    const snapshot = (time: number) => {
      animations.forEach((animation) => {
        animation.currentTime = time;
      });
      return Array.from(element.querySelectorAll('*')).flatMap((child) =>
        [null, '::before', '::after'].map((pseudo) => {
          const style = getComputedStyle(child, pseudo);
          return [
            style.backgroundColor,
            style.opacity,
            style.transform,
            style.left,
          ]
            .map(normalize)
            .join('|');
        }),
      );
    };
    const checkpoints = [0, 432, 864, 1728, 2592, 3456, 4608, 6120, 7056];
    return {
      synchronized: timings.every(
        (timing) => timing.duration === 7200 && timing.delay === 0,
      ),
      frames: checkpoints.map((time) => [
        snapshot(time),
        snapshot(time + 7200),
        snapshot(time + 14400),
      ]),
    };
  });
  expect(repeatability.synchronized).toBe(true);
  for (const [first, second, third] of repeatability.frames) {
    expect(second).toEqual(first);
    expect(third).toEqual(first);
  }
  await expect(
    page
      .locator('#cach-hoat-dong')
      .getByText('Mô phỏng giao diện', { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Xử lý qua AI thật', { exact: false }),
  ).toHaveCount(0);
});

test('reduced motion keeps the process static and readable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const flow = page.getByRole('list', {
    name: 'Minh họa cách CallShield hỗ trợ',
  });
  await expect(flow).toBeVisible();
  await expect(flow.getByRole('listitem')).toHaveCount(3);
  await expect(flow.locator('.process-flow-dot')).not.toBeVisible();
  expect(
    await flow.evaluate(
      (element) => element.getAnimations({ subtree: true }).length,
    ),
  ).toBe(0);
  for (const node of await flow.locator('.process-flow-node').all()) {
    await expect(node).toHaveCSS('animation-name', 'none');
  }
});

for (const [width, height, columns] of [
  [390, 844, 1],
  [768, 1024, 2],
  [1440, 900, 3],
]) {
  test(
    'Scenario Lab layout and metadata at ' + width + 'px',
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/self-test');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Khám phá CallShield',
      );
      const grid = page.getByRole('region', {
        name: 'Các tình huống trải nghiệm',
      });
      await expect(
        grid.getByRole('link', { name: 'Khám phá tình huống' }),
      ).toHaveCount(8);
      expect(
        await grid.evaluate(
          (element) =>
            getComputedStyle(element).gridTemplateColumns.split(' ').length,
        ),
      ).toBe(columns);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
      for (const card of await grid.getByRole('region').all()) {
        await expect(
          card.getByText('Điểm đáng chú ý', { exact: true }),
        ).toBeVisible();
        await expect(
          card.getByText('Âm thanh tổng hợp', { exact: true }),
        ).toBeVisible();
        await expect(
          card.getByText('Mô phỏng giao diện', { exact: true }),
        ).toHaveCount(0);
        await expect(
          card.getByRole('link', { name: 'Khám phá tình huống' }),
        ).toBeVisible();
      }
      await expect(
        page.getByText('Xử lý qua AI thật', { exact: false }),
      ).toHaveCount(0);
    },
  );
}

test('Scenario Lab filters, persistent guide and scenario introductions', async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/self-test');
  const guide = page.getByRole('complementary', { name: 'Gợi ý từ Khiên' });
  await expect(guide.getByText('Hướng dẫn', { exact: true })).toBeVisible();
  await expect(
    guide.getByText(/Bắt đầu với một tình huống rủi ro/),
  ).toBeVisible();
  await expect(guide.getByRole('button')).toHaveCount(0);
  await page.getByRole('button', { name: /Hiểu ngữ cảnh/ }).click();
  await expect(
    page.getByRole('link', { name: 'Khám phá tình huống' }),
  ).toHaveCount(2);
  const filters = page.getByRole('group', {
    name: 'Lọc theo khả năng hỗ trợ',
  });
  await filters.getByRole('button', { name: /Tất cả/ }).click();
  const links = await page
    .getByRole('link', { name: 'Khám phá tình huống' })
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href')!),
    );
  for (const href of links)
    expect((await request.get(href)).status()).toBe(200);
  expect((await request.get('/self-test/not-a-scenario')).status()).toBe(404);
  await page
    .getByRole('region', { name: 'Giả danh công an', exact: true })
    .getByRole('link', { name: 'Khám phá tình huống' })
    .click();
  await expect(page).toHaveURL(/self-test\/police-impersonation$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Xác nhận trước khi chạy',
  );
});

test('Scenario Disclosure requires consent and reflows on mobile and desktop', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/self-test/otp-negation');
  const launch = page.getByRole('button', {
    name: 'Bắt đầu chạy tình huống',
    exact: true,
  });
  await expect(launch).toBeDisabled();
  await page.getByRole('checkbox').check();
  await expect(launch).toBeEnabled();
  await page.getByRole('checkbox').uncheck();
  await expect(launch).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    1440,
  );
});

test('launch creates one run, navigates with its ID and restores the Workspace boundary after refresh', async ({
  page,
}) => {
  await page.goto('/self-test/police-impersonation');
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let posts = 0;
  await page.route('**/self-test/police-impersonation', async (route) => {
    if (
      route.request().method() === 'POST' &&
      route.request().headers()['next-action']
    ) {
      posts++;
      await gate;
    }
    await route.continue();
  });
  await page.getByRole('checkbox').check();
  const button = page.getByRole('button', { name: 'Bắt đầu chạy tình huống' });
  await button.evaluate((element) => {
    (element as HTMLButtonElement).click();
    (element as HTMLButtonElement).click();
  });
  await expect(
    page.getByRole('button', { name: 'Đang chuẩn bị cuộc gọi…' }),
  ).toBeDisabled();
  await expect.poll(() => posts).toBe(1);
  release();
  await expect(page).toHaveURL(
    /\/self-test\/police-impersonation\?run=[a-f0-9-]+$/,
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Không gian trải nghiệm',
  );
  const url = page.url();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Không gian trải nghiệm',
  );
  await expect(
    page.getByText('Chưa bắt đầu phân tích', { exact: true }).first(),
  ).toBeVisible();
  expect(posts).toBe(1);
  const run = new URL(url).searchParams.get('run');
  await page.goto('/self-test/otp-negation?run=' + run);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Không thể mở cuộc gọi',
  );
  await page.goto('/self-test/police-impersonation?run=missing');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Không thể mở cuộc gọi',
  );
});

test('launch transport failure stays on disclosure and can be retried', async ({
  page,
}) => {
  await page.goto('/self-test/police-impersonation');
  let failed = false;
  await page.route('**/self-test/police-impersonation', async (route) => {
    if (
      !failed &&
      route.request().method() === 'POST' &&
      route.request().headers()['next-action']
    ) {
      failed = true;
      await route.abort('failed');
      return;
    }
    await route.continue();
  });
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Bắt đầu chạy tình huống' }).click();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Không thể chuẩn bị cuộc gọi. Vui lòng thử lại.' }),
  ).toHaveText('Không thể chuẩn bị cuộc gọi. Vui lòng thử lại.');
  await expect(page).toHaveURL(/\/self-test\/police-impersonation$/);
  await page.getByRole('button', { name: 'Thử kết nối lại' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Không gian trải nghiệm',
  );
});

for (const width of [390, 768, 1280, 1440]) {
  test(
    'Workspace adapts at ' +
      width +
      'px with one state and accessible controls',
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/self-test/police-impersonation');
      await page.getByRole('checkbox').check();
      await page
        .getByRole('button', { name: 'Bắt đầu chạy tình huống', exact: true })
        .click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Không gian trải nghiệm',
      );
      await expect(
        page
          .locator('.ws-playback')
          .getByText('Mô phỏng giao diện', { exact: true }),
      ).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      const columns = (
        await page
          .locator('.ws-layout')
          .evaluate((el) => getComputedStyle(el).gridTemplateColumns)
      ).split(' ');
      expect(columns.length).toBe(width >= 1280 ? 3 : width >= 768 ? 2 : 1);
      if (width >= 1280) {
        expect(parseFloat(columns[0])).toBeGreaterThanOrEqual(360);
        expect(parseFloat(columns[2])).toBeGreaterThanOrEqual(300);
        await expect(page.locator('.ws-ai-content')).toBeVisible();
      } else if (width >= 768) {
        await expect(page.locator('.ws-ai-content')).not.toBeVisible();
        await page
          .getByRole('button', { name: 'AI đang xử lý', exact: true })
          .click();
        await expect(page.locator('.ws-ai-content')).toBeVisible();
      } else {
        await expect(page.getByRole('tablist')).toBeVisible();
        await page
          .getByRole('tab', { name: 'Bằng chứng', exact: true })
          .focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('.ws-evidence-pane')).toBeVisible();
        await expect(page.locator('.ws-phone-frame')).not.toBeVisible();
        await page
          .getByRole('tab', { name: 'AI đang xử lý', exact: true })
          .click();
        await expect(page.locator('.ws-ai-content')).toBeVisible();
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page
        .getByRole('button', { name: 'Bước tiếp', exact: true })
        .click();
      await expect(
        page.getByRole('button', { name: 'Tiếp tục', exact: true }),
      ).toBeEnabled();
      if (width < 768)
        await page.getByRole('tab', { name: 'Cuộc gọi', exact: true }).click();
      await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Tạm dừng', exact: true }),
      ).toBeEnabled();
      expect(
        await page
          .locator('.ws-waveform')
          .evaluate((el) => el.getAnimations({ subtree: true }).length),
      ).toBe(0);
      await page
        .getByRole('button', { name: 'Dừng bảo vệ', exact: true })
        .click();
      await expect(
        page
          .locator('.ws-phone-screen')
          .getByText('Đã dừng phân tích', { exact: true }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Chạy lại', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Phát tình huống', exact: true }),
      ).toBeEnabled();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    },
  );
}

for (const width of [390, 1440]) {
  test(
    'warning actions, linked evidence and partial report at ' + width + 'px',
    async ({ page, browser, request }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/self-test/police-impersonation');
      await page.getByRole('checkbox').check();
      await page
        .getByRole('button', { name: 'Bắt đầu chạy tình huống', exact: true })
        .click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Không gian trải nghiệm',
      );
      const step = page.getByRole('button', { name: 'Bước tiếp', exact: true });
      for (let index = 0; index < 27; index++) await step.click();
      const report = page
        .locator('.ws-phone-screen')
        .getByRole('region', { name: 'Chi tiết cảnh báo', exact: true });
      await expect(report).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      const controls = page.locator('.ws-phone-screen .ws-warning-controls');
      await expect(controls.getByRole('button')).toHaveCount(2);
      await expect(
        controls.getByRole('button', {
          name: 'Tiếp tục với bảo vệ',
          exact: true,
        }),
      ).toHaveCount(0);
      await page
        .getByRole('button', { name: 'Quay lại cuộc gọi', exact: true })
        .click();
      await expect(report).toHaveCount(0);
      await expect(step).toBeFocused();
      await page
        .locator('.ws-phone-headsup')
        .getByRole('button', { name: 'Xem chi tiết cảnh báo', exact: true })
        .click();
      await expect(report.locator('.ws-warning-quote')).toHaveCount(0);
      const screenBounds = await page.locator('.ws-phone-screen').boundingBox();
      const reportBounds = await report.boundingBox();
      expect(reportBounds!.x).toBeGreaterThanOrEqual(screenBounds!.x);
      expect(reportBounds!.x + reportBounds!.width).toBeLessThanOrEqual(
        screenBounds!.x + screenBounds!.width,
      );
      if (width === 390)
        await page
          .getByRole('tab', { name: 'AI đang xử lý', exact: true })
          .click();
      const analysis = page.locator('.ws-agent-report');
      await analysis.locator(':scope > summary').click();
      const quote = analysis.locator('.ws-warning-quote').first();
      const quoteText = await quote.locator('q').textContent();
      await quote.locator('summary').click();
      await expect(quote.locator('.ws-phone-utterance')).toContainText(
        quoteText!,
      );
      await expect(
        analysis.getByText(
          'Không sử dụng số điện thoại hoặc đường dẫn do người gọi cung cấp để xác minh.',
          { exact: true },
        ),
      ).toBeVisible();
      if (width === 390)
        await page.getByRole('tab', { name: 'Cuộc gọi', exact: true }).click();
      await page
        .locator('.ws-phone-screen')
        .getByRole('button', { name: 'Kết thúc và xác minh', exact: true })
        .click();
      await expect(page).toHaveURL(/\/self-test\/police-impersonation\?run=/);
      const summary = page
        .locator('.ws-phone-screen')
        .getByRole('region', { name: 'Báo cáo cuộc gọi', exact: true });
      await expect(summary).toBeVisible();
      await expect(
        summary.getByText('Báo cáo một phần', { exact: true }),
      ).toBeVisible();
      await page
        .getByRole('link', { name: 'Xem chi tiết kỹ thuật', exact: true })
        .click();
      await expect(page).toHaveURL(
        /\/self-test\/police-impersonation\/result\?run=/,
      );
      await page
        .getByRole('button', { name: 'Bằng chứng kỹ thuật', exact: true })
        .click();
      expect(
        await page
          .locator('.result-capabilities li[data-status="partial"]')
          .count(),
      ).toBeGreaterThan(0);
      await expect(
        page.getByRole('link', {
          name: 'Thử tình huống đối chứng',
          exact: true,
        }),
      ).toHaveAttribute('href', '/self-test/otp-negation');
      await expect(
        page.getByRole('link', {
          name: 'Tạo cuộc gọi trực tiếp',
          exact: true,
        }),
      ).toHaveAttribute('href', '/live/create');
      await page
        .getByRole('button', { name: 'Xem chi tiết kỹ thuật', exact: true })
        .click();
      await expect(
        page.getByText('ui_simulation', { exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      const url = page.url();
      await page.reload();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Bạn vừa kiểm tra các khả năng',
      );
      const isolated = await browser.newPage();
      await isolated.goto(url);
      await expect(isolated.getByRole('heading', { level: 1 })).toHaveText(
        'Chưa có kết quả để hiển thị',
      );
      await isolated.close();
      expect(
        (await request.get('/self-test/not-a-scenario/result')).status(),
      ).toBe(404);
      await page.getByRole('button', { name: 'Chạy lại', exact: true }).click();
      await expect(page).toHaveURL(/\/self-test\/police-impersonation\?run=/);
      await expect(
        page.getByRole('button', { name: 'Phát tình huống', exact: true }),
      ).toBeEnabled();
      await expect(page.locator('.ws-utterance')).toHaveCount(0);
    },
  );
}
