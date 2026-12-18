// Scenarios 11 and 17: the fluid lines, the fluid day, another day. The entries are saved through
// the backend as the module saves them; the grid is read. The day starts at 07:00 (the test site's
// `fluidDayStartsAt`, the default).
import type { Page } from '@playwright/test';
import { at, backend, cc, expect, logIn, madeUpPatient, open, saveThroughBackend, startThroughBackend, stamp, test, worked, type Patient } from './support.ts';

let p: Patient;
test.beforeEach(async ({ page }) => {
  await logIn(page);
  const api = await backend();
  p = await madeUpPatient(api);
  await startThroughBackend(api, p, at('07:10'));
  await saveThroughBackend(api, p, at('08:20'), { fluidInIntravenous: 125, fluidInOther: 50, urineOutput: 25, fluidOutOther: 50 });
  await saveThroughBackend(api, p, at('09:30'), { fluidInIntravenous: 125, urineOutput: 30 });
  await saveThroughBackend(api, p, at('06:50', 1), { fluidInIntravenous: 100 });
  await saveThroughBackend(api, p, at('07:10', 1), { fluidInIntravenous: 50, urineOutput: 20 });
  await open(page, p, at('07:30', 1)); // the next morning: the second fluid day
});

/** Rows 18 to 21 (in, out, balance, running) in the column holding `time`. */
async function expectLines(page: Page, time: number, lines: [string, string, string, string]): Promise<void> {
  for (const [i, value] of lines.entries()) {
    await expect(worked(page, 18 + i, time), `row ${String(18 + i)} at ${stamp(time)}`).toHaveAttribute('data-value', value);
  }
}

const day = (page: Page) => cc(page).locator('[data-critical-care-day]');

test('11. The fluid lines', async ({ page }) => {
  // The second day: the entry at 07:10 starts its running balance at its own balance.
  await expect(day(page)).toHaveAttribute('data-start', stamp(at('07:00', 1)));
  await expectLines(page, at('07:10', 1), ['50', '20', '+30', '+30']);

  await cc(page).locator('[data-critical-care-day-earlier]').click();
  await expect(day(page)).toHaveAttribute('data-start', stamp(at('07:00')));
  await expectLines(page, at('08:20'), ['175', '75', '+100', '+100']);
  await expectLines(page, at('09:30'), ['125', '30', '+95', '+195']);
  // 06:50 the next morning counts in the first day; an hour with only an "in" still counts.
  await expectLines(page, at('06:50', 1), ['100', '0', '+100', '+295']);
  // A column with no fluid entry shows nothing in rows 17 to 21.
  for (const row of [17, 18, 19, 20, 21]) await expect(worked(page, row, at('10:00')), `row ${String(row)} at 10:00`).toHaveCount(0);
});

test('17. Another day', async ({ page }) => {
  await expect(cc(page).locator('[data-critical-care-day-later]'), '"Later day" is off on the current day').toBeDisabled();
  await cc(page).locator('[data-critical-care-day-earlier]').click();
  await expect(day(page)).toHaveAttribute('data-start', stamp(at('07:00')));
  // Its own running balance, from that day's first entry.
  await expect(worked(page, 21, at('08:20'))).toHaveAttribute('data-value', '+100');
  await expect(cc(page).locator('[data-critical-care-day-later]')).toBeEnabled();
  await cc(page).locator('[data-critical-care-day-later]').click();
  await expect(day(page)).toHaveAttribute('data-start', stamp(at('07:00', 1)));
  await expect(worked(page, 21, at('07:10', 1))).toHaveAttribute('data-value', '+30');
});
