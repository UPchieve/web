// @ts-check
import { defineConfig, devices } from '@playwright/test'

import { subwayPort, highLinePort } from './tests/e2e/utils/ports'

const highLineUrl = `http://localhost:${highLinePort}`

const localProjects = [
  {
    name: 'setup subway',
    testMatch: /global\.setup\.ts/,
    teardown: 'teardown subway',
  },
  {
    name: 'teardown subway',
    testMatch: /global\.teardown\.ts/,
  },
  {
    name: 'firefox',
    dependencies: ['setup subway'],
    use: { ...devices['Desktop Firefox'] },
  },

  {
    name: 'webkit',
    dependencies: ['setup subway'],
    use: { ...devices['Desktop Safari'] },
  },

  /* Test against mobile viewports. */
  {
    name: 'Mobile Chrome',
    dependencies: ['setup subway'],
    use: { ...devices['Pixel 5'], channel: 'chromium' },
  },
  {
    name: 'Mobile Safari',
    dependencies: ['setup subway'],
    use: { ...devices['iPhone 12'] },
  },

  /* Test against branded browsers. */
  {
    name: 'Google Chrome',
    dependencies: ['setup subway'],
    use: { ...devices['Desktop Chrome'], channel: 'chrome' },
  },
]
const ciProjects = [
  {
    name: 'Google Chrome',
    use: { ...devices['Desktop Chrome'], channel: 'chromium' },
  },
  {
    name: 'Mobile Chrome',
    use: { ...devices['Pixel 5'], channel: 'chromium' },
  },
]

const localServers = [
  {
    command: `cd ${process.env.SUBWAY_REPO_PATH} && pnpm run e2e:destroy && pnpm run e2e:create && pnpm run e2e:backend`,
    name: 'SUBWAY',
    url: `http://localhost:${subwayPort}/healthz`,
    reuseExistingServer: false,
    // The first run after pulling subway also builds graffiti's image.
    timeout: 180000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      NODE_ENV: 'test_e2e',
      SUBWAY_POSTHOG_LOCAL_FLAGS: 'zwibserve,nths-chapter-renewal',
      NODE_OPTIONS: `--require "${require.resolve('./tests/e2e/utils/fake-nths-sheets.mjs')}"`,
    },
    gracefulShutdown: {
      signal: 'SIGTERM', // Sends a Ctrl+C signal to your server
      timeout: 20000, // Wait before doing a hard kill
    },
  },
  {
    command: `pnpm run build --mode test_e2e &&  pnpm run preview --mode test_e2e --port ${highLinePort}`,
    name: 'HIGH-LINE SERVE',
    url: highLineUrl,
    reuseExistingServer: false,
    stdout: 'pipe',
    stderr: 'pipe',
    timeout: 60000,
    env: {
      NODE_ENV: 'test_e2e',
    },
    gracefulShutdown: {
      signal: 'SIGTERM', // Sends a Ctrl+C signal to your server
      timeout: 500, // Wait before doing a hard kill
    },
  },
]

const ciServers = [
  {
    // The CI job builds dist/ in the background; the fallback covers an older job template that does not.
    command: `(test -d dist || pnpm run build --mode test_e2e) && pnpm run preview --mode test_e2e --port ${highLinePort} > high-line.log 2>&1`,
    name: 'HIGH-LINE SERVE',
    url: highLineUrl,
    reuseExistingServer: false,
    stdout: 'pipe',
    stderr: 'pipe',
    timeout: 60000,
    env: {
      NODE_ENV: 'test_e2e',
    },
    gracefulShutdown: {
      signal: 'SIGTERM', // Sends a Ctrl+C signal to your server
      timeout: 10000, // Wait before doing a hard kill
    },
  },
]

/**
 * @see https://playwright.dev/docs/test-configuration
 */
module.exports = defineConfig({
  testDir: './tests/e2e',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only. (TODO: Disabled for now) */
  retries: process.env.CI ? 1 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'html',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: highLineUrl,
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },

  ignoreSnapshots: !process.env.INCLUDE_SNAPSHOT_TESTS,

  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.05,
    },
  },
  webServer: process.env.CI ? ciServers : localServers,

  /* Configure projects for major browsers */
  projects: process.env.CI ? ciProjects : localProjects,
})
