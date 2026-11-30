import { test, expect, type Page } from '@playwright/test';
import { vi } from '../../src/i18n/vi';

async function instrument(page: Page) {
  await page.addInitScript(() => {
    const state = window as typeof window & {
      inputRequests: number;
      inputConstraints: MediaStreamConstraints[];
      inputTracks: MediaStreamTrack[];
      audioContextsCreated: number;
      audioContextsClosed: number;
    };
    state.inputRequests = 0;
    state.inputConstraints = [];
    state.inputTracks = [];
    state.audioContextsCreated = 0;
    state.audioContextsClosed = 0;
    const devices = navigator.mediaDevices;
    const nativeGetUserMedia = devices.getUserMedia.bind(devices);
    devices.getUserMedia = async (...args) => {
      state.inputRequests++;
      state.inputConstraints.push(args[0]!);
      const stream = await nativeGetUserMedia(...args);
      state.inputTracks.push(...stream.getAudioTracks());
      return stream;
    };
    const NativeAudioContext = window.AudioContext;
    window.AudioContext = class extends NativeAudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        state.audioContextsCreated++;
      }
      override close() {
        state.audioContextsClosed++;
        return super.close();
      }
    };
  });
}
async function create(page: Page) {
  await page.goto('/live/create');
  await page
    .getByRole('button', { name: vi.liveCreate.create, exact: true })
    .click();
  const invite = page.getByRole('textbox', { name: vi.liveCreate.link });
  await expect(invite).toBeVisible();
  const url = await invite.inputValue();
  await page
    .getByRole('button', { name: vi.liveCreate.deviceCheck, exact: true })
    .click();
  return url;
}
async function complete(page: Page, outputFirst = false) {
  const step = page.getByRole('region', { name: vi.deviceCheck.title });
  const output = async () => {
    await step
      .getByRole('button', { name: vi.deviceCheck.playOutput, exact: true })
      .click();
    await step
      .getByRole('button', { name: vi.deviceCheck.heard, exact: true })
      .click();
  };
  if (outputFirst) await output();
  await step
    .getByRole('button', { name: vi.deviceCheck.allowMicrophone, exact: true })
    .click();
  await expect
    .poll(async () =>
      Number(await step.getByRole('meter').getAttribute('aria-valuenow')),
    )
    .toBeGreaterThan(0);
  const activeCapture = await page.evaluate(() => {
    const state = window as typeof window & {
      inputRequests: number;
      inputConstraints: MediaStreamConstraints[];
      inputTracks: MediaStreamTrack[];
    };
    return {
      requests: state.inputRequests,
      constraints: state.inputConstraints,
      tracks: state.inputTracks.map((track) => track.readyState),
    };
  });
  expect(activeCapture.requests).toBeGreaterThan(0);
  expect(activeCapture.constraints[0]).toEqual({ audio: true, video: false });
  expect(activeCapture.tracks).toContain('live');
  if (!outputFirst) await output();
  const continuation = step.getByRole('button', {
    name: vi.deviceCheck.continue,
  });
  await expect(continuation).toBeEnabled();
  await continuation.click();
  await expect(
    page.getByRole('heading', { name: vi.deviceCheck.lobbyTitle, exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('meter')).toHaveCount(0);
  const cleanup = await page.evaluate(() => {
    const state = window as typeof window & {
      inputRequests: number;
      inputConstraints: MediaStreamConstraints[];
      inputTracks: MediaStreamTrack[];
      audioContextsCreated: number;
      audioContextsClosed: number;
    };
    return {
      requests: state.inputRequests,
      constraints: state.inputConstraints,
      tracks: state.inputTracks.map((track) => track.readyState),
      contextsClosed: state.audioContextsCreated === state.audioContextsClosed,
    };
  });
  expect(cleanup.requests).toBeGreaterThan(0);
  expect(cleanup.tracks.length).toBeGreaterThan(0);
  expect(cleanup.tracks.every((track) => track === 'ended')).toBe(true);
  expect(cleanup.contextsClosed).toBe(true);
}

test('both desktop participants use and release the browser microphone during checks', async ({
  page,
  browser,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await instrument(page);
  await page.context().grantPermissions(['microphone']);
  const url = await create(page);
  const guest = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  await instrument(guest);
  await guest.context().grantPermissions(['microphone']);
  await guest.goto(url);
  await guest
    .getByRole('button', { name: vi.liveJoin.check, exact: true })
    .click();
  await expect(guest.getByText(vi.deviceCheck.instruction)).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as typeof window & { inputRequests: number }).inputRequests,
    ),
  ).toBe(0);
  expect(
    await guest.evaluate(
      () => (window as typeof window & { inputRequests: number }).inputRequests,
    ),
  ).toBe(0);
  await page
    .getByRole('region', { name: vi.deviceCheck.title })
    .screenshot({ path: testInfo.outputPath('device-check-desktop.png') });
  await complete(page, true);
  await expect(
    page.getByText(vi.deviceCheck.lobbyWaiting, { exact: true }),
  ).toBeVisible();
  await complete(guest);
  await expect(
    page.getByText(vi.deviceCheck.lobbyBothReady, { exact: true }),
  ).toBeVisible();
  await expect(
    guest.getByText(vi.deviceCheck.lobbyBothReady, { exact: true }),
  ).toBeVisible();
  await guest.close();
});

test('devicechange invalidates desktop checks and returning to the session stops the test', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await instrument(page);
  await page.context().grantPermissions(['microphone']);
  await create(page);
  const step = page.getByRole('region', { name: vi.deviceCheck.title });
  expect(
    await page.evaluate(
      () => (window as typeof window & { inputRequests: number }).inputRequests,
    ),
  ).toBe(0);
  await step
    .getByRole('button', { name: vi.deviceCheck.allowMicrophone })
    .click();
  await expect
    .poll(async () =>
      Number(await step.getByRole('meter').getAttribute('aria-valuenow')),
    )
    .toBeGreaterThan(0);
  await step.getByRole('button', { name: vi.deviceCheck.playOutput }).click();
  await step.getByRole('button', { name: vi.deviceCheck.notHeard }).click();
  await expect(step.getByText(vi.deviceCheck.outputErrorHelp)).toBeVisible();
  await expect(
    step.getByRole('button', { name: vi.deviceCheck.continue }),
  ).toBeDisabled();
  await page.evaluate(() =>
    navigator.mediaDevices.dispatchEvent(new Event('devicechange')),
  );
  await expect(step.getByText(vi.deviceCheck.deviceChanged)).toBeVisible();
  await expect(step.getByRole('meter')).toHaveAttribute('aria-valuenow', '0');
  expect(
    await page.evaluate(() => {
      const state = window as typeof window & {
        inputTracks: MediaStreamTrack[];
      };
      return state.inputTracks.every((track) => track.readyState === 'ended');
    }),
  ).toBe(true);
  await expect(
    step.getByRole('button', { name: vi.deviceCheck.allowMicrophone }),
  ).toBeVisible();
  await step.getByRole('button', { name: vi.deviceCheck.return }).click();
  await expect(page.getByRole('meter')).toHaveCount(0);
});
