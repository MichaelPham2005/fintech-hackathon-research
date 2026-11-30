import { test, expect } from '@playwright/test';

test('enabled flags expose the available mode routes', async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  for (const [label, href] of [
    ['Khám phá tình huống', '/self-test'],
    ['Thử trên hai thiết bị', '/live'],
    ['Xem demo tự động', '/demo-stage'],
  ]) {
    await expect(
      page.getByRole('link', { name: label, exact: true }),
    ).toHaveAttribute('href', href);
    expect((await request.get(href)).status()).toBe(200);
  }
  await page
    .getByRole('link', { name: 'Khám phá tình huống', exact: true })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Khám phá CallShield',
  );
  await expect(
    page.getByText('Xử lý qua AI thật', { exact: false }),
  ).toHaveCount(0);
});

test('mobile menu closes on navigation and traps keyboard focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Mở điều hướng' }).click();
  const dialog = page.getByRole('dialog', { name: 'Điều hướng' });
  await expect(dialog).toBeVisible();
  for (let index = 0; index < 8; index++) {
    await page.keyboard.press('Tab');
    expect(
      await dialog.evaluate((element) =>
        element.contains(document.activeElement),
      ),
    ).toBe(true);
  }
  await dialog
    .getByRole('link', { name: 'Quyền riêng tư', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(page).toHaveURL(/#quyen-rieng-tu$/);
});

test('gallery controls meet target sizes and support keyboard interaction', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dev/components');
  await expect(
    page.getByText('Mô phỏng giao diện', { exact: true }),
  ).toHaveCount(0);
  const controls = page.locator('main button:visible');
  for (const control of await controls.all()) {
    const box = await control.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole('tab', { name: 'Tổng quan' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(
    page.getByRole('tab', { name: 'Chi tiết', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Hướng dẫn mẫu' }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByText('Phần này có thể mở hoặc đóng bằng bàn phím.'),
  ).toBeVisible();
  const sheetTrigger = page.getByRole('button', { name: 'Mở bảng mẫu' });
  await sheetTrigger.click();
  await expect(
    page.getByRole('dialog', { name: 'Bảng thông tin mẫu' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheetTrigger).toBeFocused();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test('tooltip opens from keyboard focus and dismisses with Escape', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dev/components');
  const trigger = page.getByRole('button', {
    name: 'Thông tin mẫu',
    exact: true,
  });
  // Test keyboard entry independently of Sheet scroll restoration: Radix
  // deliberately dismisses an open tooltip when its scroll container moves.
  await expect(trigger).toBeInViewport();
  await page.getByRole('button', { name: 'Nút phụ', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(trigger).toBeFocused();
  await expect(page.getByRole('tooltip')).toHaveText('Nội dung trợ giúp mẫu');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('theme keeps normal CTA text readable at WCAG AA contrast', async ({
  page,
}) => {
  await page.goto('/dev/components');
  const contrast = await page
    .getByRole('button', { name: 'Nút chính', exact: true })
    .evaluate((button) => {
      const luminance = (color: string) => {
        const rgb = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
        if (!rgb) throw new Error('Expected an opaque RGB theme color');
        const linear = rgb.slice(1).map((value) => {
          const channel = Number(value) / 255;
          return channel <= 0.04045
            ? channel / 12.92
            : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
      };
      const style = getComputedStyle(button);
      const foreground = luminance(style.color);
      const background = luminance(style.backgroundColor);
      return (
        (Math.max(foreground, background) + 0.05) /
        (Math.min(foreground, background) + 0.05)
      );
    });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
});
