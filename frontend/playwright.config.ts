import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './.cache/playwright/results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [
        ['list'],
        ['html', { open: 'never', outputFolder: '.cache/playwright/report' }],
      ]
    : [['list']],
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    {
      name: 'production-gateway',
      testMatch: [
        'production.spec.ts',
        'live-join.spec.ts',
        'live-device-check.spec.ts',
      ],
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:3100',
        launchOptions: {
          args: [
            '--use-fake-device-for-media-stream',
            '--use-fake-ui-for-media-stream',
          ],
        },
      },
    },
    {
      name: 'development-enabled',
      testMatch: ['development.spec.ts', 'live-create.spec.ts'],
      use: { ...devices['Desktop Chrome'], baseURL: 'http://127.0.0.1:3101' },
    },
  ],
  webServer: [
    {
      command: 'corepack pnpm start --hostname 127.0.0.1 --port 3100',
      url: 'http://127.0.0.1:3100',
      reuseExistingServer: false,
      timeout: 120000,
    },
    {
      command: 'corepack pnpm dev --hostname 127.0.0.1 --port 3101',
      url: 'http://127.0.0.1:3101',
      reuseExistingServer: false,
      timeout: 120000,
      env: {
        NEXT_PUBLIC_ENABLE_SELF_TEST: 'true',
        NEXT_PUBLIC_ENABLE_LIVE_TEST: 'true',
        NEXT_PUBLIC_ENABLE_DEMO_STAGE: 'true',
      },
    },
  ],
});
