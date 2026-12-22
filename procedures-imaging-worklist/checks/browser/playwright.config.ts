// The module's browser scenarios, on a site built with this module, against the Docker test
// backend of the O4 foundation (never a public demo server). The backend is needed only for the
// login: every order is mocked inside the module. See ../README.md for how to run.
import './under-check-module.ts';
import { defineConfig, devices } from '@playwright/test';
import { timezoneId } from './support.ts';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.scenario.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0, // A flaky check is a failing check.
  forbidOnly: true,
  timeout: 3 * 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  outputDir: process.env['PIW_RESULTS'] ?? 'test-results',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    timezoneId,
    locale: 'en-GB',
    trace: 'off',
    // These checks log in themselves, as a person does, so they start with no session (check:module would give one).
    storageState: { cookies: [], origins: [] },
    actionTimeout: 15_000,
    navigationTimeout: 60_000,
    serviceWorkers: 'block',
  },
});
