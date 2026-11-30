import { test, expect, type Page } from '@playwright/test';
import { vi } from '../../src/i18n/vi';

async function invitation(page: Page) {
  await page.goto('/live/create');
  await page
    .getByRole('button', { name: vi.liveCreate.create, exact: true })
    .click();
  const link = page.getByRole('textbox', { name: vi.liveCreate.link });
  await expect(link).toBeVisible();
  return link.inputValue();
}
for (const width of [390, 1440]) {
  test(
    'second-device validation and explicit join at ' + width + 'px',
    async ({ page, browser }, testInfo) => {
      const url = await invitation(page);
      const context = await browser.newContext({
        viewport: { width, height: 900 },
      });
      await context.addInitScript(() => {
        const state = window as typeof window & { liveMediaRequests: number };
        state.liveMediaRequests = 0;
        if (navigator.mediaDevices)
          navigator.mediaDevices.getUserMedia = async () => {
            state.liveMediaRequests++;
            throw new Error(
              'Microphone access must not occur in invitation validation',
            );
          };
      });
      const guest = await context.newPage();
      let release!: () => void;
      const validationGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let held = false;
      await guest.route('**/live/join/**', async (route) => {
        if (!held && route.request().method() === 'POST') {
          held = true;
          await validationGate;
        }
        await route.continue();
      });
      await guest.goto(url);
      await expect(guest.locator('main').getByRole('status')).toContainText(
        vi.liveJoin.loadingTitle,
      );
      release();
      await expect(guest.getByRole('heading', { level: 1 })).toHaveText(
        vi.liveJoin.title,
      );
      await expect(
        guest.getByText(vi.liveJoin.role, { exact: true }),
      ).toBeVisible();
      await expect(guest.getByText(vi.liveJoin.consent)).toBeVisible();
      await expect(
        page.getByText(vi.liveCreate.waiting, { exact: true }),
      ).toBeVisible();
      expect(
        await guest.evaluate(
          () =>
            (window as typeof window & { liveMediaRequests: number })
              .liveMediaRequests,
        ),
      ).toBe(0);
      expect(
        await guest.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await guest.screenshot({
        path: testInfo.outputPath('second-device-invite.png'),
        fullPage: true,
      });
      const check = guest.getByRole('button', {
        name: vi.liveJoin.check,
        exact: true,
      });
      await check.focus();
      await guest.keyboard.press('Enter');
      await expect(guest.getByText(vi.liveJoin.preparation)).toBeVisible();
      await expect(
        guest.getByText(vi.liveJoin.participantCounts[2], { exact: true }),
      ).toBeVisible();
      await expect(guest.getByText(vi.deviceCheck.instruction)).toBeVisible();
      await expect(
        guest.getByRole('meter', { name: vi.deviceCheck.level }),
      ).toHaveAttribute('aria-valuenow', '0');
      await expect(
        page.getByText(vi.liveCreate.guest, { exact: true }),
      ).toBeVisible();
      expect(
        await guest.evaluate(
          () =>
            (window as typeof window & { liveMediaRequests: number })
              .liveMediaRequests,
        ),
      ).toBe(0);
      await guest.reload();
      await expect(guest.getByText(vi.liveJoin.preparation)).toBeVisible();
      const third = await browser.newPage({
        viewport: { width: 390, height: 900 },
      });
      await third.goto(url);
      await expect(third.getByRole('heading', { level: 1 })).toHaveText(
        vi.liveJoin.errors.invite_redeemed.title,
      );
      await expect(
        third.getByRole('link', {
          name: vi.liveJoin.errors.invite_redeemed.action,
        }),
      ).toHaveAttribute('href', '/live#live-join-code');
      await guest
        .getByRole('button', { name: vi.liveJoin.leave, exact: true })
        .click();
      await expect(guest).toHaveURL(/[/]live$/);
      await expect(
        page.getByText(vi.liveCreate.left, { exact: true }),
      ).toBeVisible();
      await third.close();
      await context.close();
    },
  );
}

test('simultaneous second-device claims keep exactly two slots and show capacity recovery', async ({
  page,
  browser,
}) => {
  const url = await invitation(page);
  const first = await browser.newPage();
  const second = await browser.newPage();
  await Promise.all([first.goto(url), second.goto(url)]);
  const firstCheck = first.getByRole('button', {
    name: vi.liveJoin.check,
    exact: true,
  });
  const secondCheck = second.getByRole('button', {
    name: vi.liveJoin.check,
    exact: true,
  });
  await expect(firstCheck).toBeVisible();
  await expect(secondCheck).toBeVisible();
  await Promise.all([firstCheck.click(), secondCheck.click()]);
  await expect
    .poll(
      async () =>
        (await first.getByText(vi.liveJoin.preparation).count()) +
        (await second.getByText(vi.liveJoin.preparation).count()),
    )
    .toBe(1);
  const full = (await first.getByText(vi.liveJoin.preparation).count())
    ? second
    : first;
  await expect(full.getByRole('heading', { level: 1 })).toHaveText(
    vi.liveJoin.errors.room_full.title,
  );
  await expect(
    full.getByRole('link', { name: vi.liveJoin.errors.room_full.action }),
  ).toHaveAttribute('href', '/live/create');
  await first.close();
  await second.close();
});

test('invalid and cancelled invitations offer a working recovery route at 390px', async ({
  page,
  browser,
}) => {
  const url = await invitation(page);
  const guest = await browser.newPage({
    viewport: { width: 390, height: 900 },
  });
  await guest.goto(new URL('/live/join/not-an-invitation', url).href);
  await expect(guest.getByRole('heading', { level: 1 })).toHaveText(
    vi.liveJoin.errors.invalid_invite.title,
  );
  await guest
    .getByRole('link', { name: vi.liveJoin.errors.invalid_invite.action })
    .click();
  await expect(
    guest.getByRole('textbox', { name: vi.liveCreate.enterCode }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: vi.liveCreate.cancel, exact: true })
    .click();
  await guest.goto(url);
  await expect(guest.getByRole('heading', { level: 1 })).toHaveText(
    vi.liveJoin.errors.session_cancelled.title,
  );
  await guest
    .getByRole('link', { name: vi.liveJoin.errors.session_cancelled.action })
    .click();
  await expect(
    guest.getByRole('button', { name: vi.liveCreate.create, exact: true }),
  ).toBeVisible();
  await guest.close();
});

test('offline validation recovers and unsupported browsers can copy the invite manually', async ({
  page,
  browser,
}) => {
  const url = await invitation(page);
  const context = await browser.newContext({
    viewport: { width: 390, height: 900 },
  });
  const guest = await context.newPage();
  await guest.goto(url);
  await expect(
    guest.getByText(vi.liveJoin.inviteReady, { exact: true }),
  ).toBeVisible();
  await context.setOffline(true);
  await expect(guest.getByRole('heading', { level: 1 })).toHaveText(
    vi.liveJoin.errors.offline.title,
  );
  await guest
    .getByRole('button', { name: vi.liveJoin.errors.offline.action })
    .click();
  await context.setOffline(false);
  await expect(
    guest.getByText(vi.liveJoin.inviteReady, { exact: true }),
  ).toBeVisible();
  await context.close();
  const unsupported = await browser.newContext({
    viewport: { width: 390, height: 900 },
  });
  await unsupported.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: undefined,
    });
  });
  const fallback = await unsupported.newPage();
  await fallback.goto(url);
  await expect(fallback.getByRole('heading', { level: 1 })).toHaveText(
    vi.liveJoin.errors.unsupported_environment.title,
  );
  await expect(
    fallback.getByRole('textbox', { name: vi.liveJoin.linkLabel }),
  ).toHaveValue(url);
  expect(
    await fallback.evaluate(() => document.documentElement.scrollWidth),
  ).toBe(390);
  await unsupported.close();
});
