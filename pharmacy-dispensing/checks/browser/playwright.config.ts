// The module's browser scenarios, on a site built with this module and its site settings, against the
// Docker test backend of the O4 foundation (never a public demo server). See ../README.md for how to
// run.
import './under-check-module.ts';
import { defineConfig, devices } from '@playwright/test';
import { timezoneId } from './support.ts';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.scenario.ts',
  fullyParallel: false,
  workers: 1, // The Dispensing page lists every prescription of the period on the backend: one scenario at a time.
  retries: 0, // A flaky check is a failing check.
  forbidOnly: true,
  timeout: 5 * 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  outputDir: process.env['PD_RESULTS'] ?? 'test-results',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1600, height: 900 },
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
