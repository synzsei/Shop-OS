import { defineConfig, devices } from '@playwright/test'
import { appUrlFor } from './tests/support/database'

const port = 3100
const baseURL = `http://localhost:${port}`

export default defineConfig({
  testDir: 'tests/browser',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  // What most Stores will use: a small Android phone running Chrome.
  projects: [{ name: 'phone', use: devices['Galaxy S9+'] }],
  webServer: {
    command: `node --import tsx tests/browser/reset-database.ts && next build && next start -p ${port}`,
    url: `${baseURL}/sign-up`,
    timeout: 180_000,
    env: {
      DATABASE_URL: appUrlFor('shop_os_browser_test'),
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: 'a-secret-used-only-by-the-tests-0123456789',
    },
  },
})
