import { test, expect } from '@playwright/test';
import { vi } from '../../src/i18n/vi';

for (const width of [390, 768, 1440]) {
  test(
    'Live creation reflows and shares invitations at ' + width + 'px',
    async ({ page, browser }, testInfo) => {
      const copy = vi.liveCreate;
      await page.addInitScript(() => {
        const state = window as typeof window & { liveMediaRequests: number };
        state.liveMediaRequests = 0;
        if (navigator.mediaDevices)
          navigator.mediaDevices.getUserMedia = async () => {
            state.liveMediaRequests++;
            throw new Error('Media access is outside the create-session flow');
          };
      });
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/live');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        copy.title,
      );
      await expect(
        page.getByText('Mô phỏng giao diện', { exact: true }),
      ).toHaveCount(0);
      await expect(page.getByText(copy.consent, { exact: true })).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath('live-entry.png'),
        fullPage: true,
      });
      await page.getByRole('link', { name: copy.create, exact: true }).click();
      const create = page.getByRole('button', {
        name: copy.create,
        exact: true,
      });
      await create.focus();
      await page.keyboard.press('Enter');
      const input = page.getByRole('textbox', { name: copy.link });
      await expect(input).toBeVisible();
      const url = await input.inputValue();
      expect(new URL(url).origin).toBe(new URL(page.url()).origin);
      const code = new URL(url).pathname.split('/').at(-1)!;
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
      await expect(page.getByRole('img', { name: copy.qr })).toBeVisible();
      await expect(page.getByText(copy.waiting, { exact: true })).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath('live-created.png'),
        fullPage: true,
      });
      const second = await browser.newPage();
      await second.goto(url);
      await expect(
        second.getByRole('heading', { name: vi.liveJoin.title }),
      ).toBeVisible();
      await expect(second.getByText(code, { exact: true })).toBeVisible();
      await second.goto(new URL('/live', url).href);
      await second
        .getByRole('textbox', { name: copy.enterCode })
        .fill(code.toLowerCase());
      await second
        .getByRole('button', { name: copy.inspect, exact: true })
        .click();
      await expect(
        second.getByRole('heading', { name: vi.liveJoin.title }),
      ).toBeVisible();
      await page.reload();
      await expect(input).toHaveValue(url);
      await page.getByRole('button', { name: copy.renew }).click();
      await expect(input).not.toHaveValue(url);
      await expect(
        page.getByRole('status').filter({ hasText: copy.renewed }),
      ).toBeVisible();
      await second.goto(url);
      await expect(second.locator('main').getByRole('alert')).toContainText(
        vi.liveJoin.errors.invalid_invite.description,
      );
      const newUrl = await input.inputValue();
      await page.getByRole('button', { name: copy.deviceCheck }).click();
      await expect(page.getByText(vi.deviceCheck.instruction)).toBeVisible();
      expect(
        await page.evaluate(
          () =>
            (window as typeof window & { liveMediaRequests: number })
              .liveMediaRequests,
        ),
      ).toBe(0);
      await expect(
        page.getByRole('meter', { name: vi.deviceCheck.level }),
      ).toHaveAttribute('aria-valuenow', '0');
      await expect(
        page.getByRole('button', { name: vi.deviceCheck.continue }),
      ).toBeDisabled();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      for (const control of await page
        .locator('main button:visible, main input:visible')
        .all()) {
        expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(
          44,
        );
      }
      await page
        .getByRole('button', { name: copy.cancel, exact: true })
        .click();
      await expect(input).not.toBeVisible();
      await expect(
        page.getByRole('status').filter({ hasText: copy.cancelled }),
      ).toBeVisible();
      await second.goto(newUrl);
      await expect(second.locator('main').getByRole('alert')).toContainText(
        vi.liveJoin.errors.session_cancelled.description,
      );
      await second.close();
    },
  );
}

test('Live copy feedback works with the current origin and offline creation can recover', async ({
  page,
  context,
}) => {
  const copy = vi.liveCreate;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/live/create');
  await context.setOffline(true);
  await expect(page.locator('main').getByRole('alert')).toHaveText(
    copy.errors.offline,
  );
  await page.getByRole('button', { name: copy.create, exact: true }).click();
  await expect(page.getByRole('textbox', { name: copy.link })).toHaveCount(0);
  await context.setOffline(false);
  await page.getByRole('button', { name: copy.create, exact: true }).click();
  const input = page.getByRole('textbox', { name: copy.link });
  await expect(input).toBeVisible();
  const url = await input.inputValue();
  await page.getByRole('button', { name: copy.copy, exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: copy.copied }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
});
