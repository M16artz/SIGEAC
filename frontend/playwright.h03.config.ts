import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '../tests/e2e',
  testMatch: 'h03-mobile-navigation.spec.ts',
  workers: 1,
  timeout: 60000,
  reporter: 'list',
  outputDir: '../tests/acceptance/results/playwright-artifacts/h03',
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env['SEC_BROWSER_CHANNEL'] ?? 'msedge',
    baseURL: process.env['SEC_WEB_BASE_URL'] ?? 'http://127.0.0.1:14209',
    headless: true,
    trace: 'retain-on-failure'
  },
  webServer: {
    command: 'npm start -- --host 127.0.0.1 --port 14209',
    url: 'http://127.0.0.1:14209',
    reuseExistingServer: !process.env['CI'],
    timeout: 120000
  }
});
