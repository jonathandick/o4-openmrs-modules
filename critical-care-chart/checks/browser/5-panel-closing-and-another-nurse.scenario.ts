// Scenarios 14, 16 and 19: the side panel keeps an entry (rules P1 to P9 of the Labour Care Guide's
// amendment 2), closed after discharge (rule A2), another nurse.
import {
  adminPassword,
  adminUser,
  at,
  backend,
  cc,
  chartEncounters,
  chartPage,
  discardWarning,
  discharge,
  expect,
  expectSamePage,
  field,
  fill,
  keepEditing,
  logIn,
  madeUpNurse,
  madeUpPatient,
  markPage,
  open,
  openEntry,
  panel,
  personName,
  record,
  saveThroughBackend,
  savedValues,
  startThroughBackend,
  test,
  timezoneId,
  values,
} from './support.ts';

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

test('14. The side panel keeps an entry', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await startThroughBackend(api, p, at('07:10'));
  await open(page, p, at('09:00'));
  await markPage(page);
  const form = await openEntry(page);
  await fill(form, 'heartRate', '84');

  await chartPage(page, 'Vitals & Biometrics');
  await expect(panel(page)).toBeVisible();
  await expect(field(panel(page), 'heartRate')).toHaveValue('84');

  await panel(page).locator('[data-critical-care-cancel]').click();
  await expect(discardWarning(page)).toBeVisible();
  await keepEditing(page).click();
  await expect(discardWarning(page)).toBeHidden();
  await expect(field(panel(page), 'heartRate')).toHaveValue('84');

  await panel(page).locator('[data-critical-care-save]').click();
  await expect(panel(page)).toBeHidden({ timeout: 30_000 });
  expect(await savedValues(api, p)).toEqual([['heartRate', 84]]);

  await chartPage(page, 'Critical care chart');
  await expect(values(page, 1, at('09:00'))).toHaveAttribute('data-critical-care-value', '84');
  await expectSamePage(page);
});

test('16. Closed after discharge', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await startThroughBackend(api, p, at('07:10'));
  await saveThroughBackend(api, p, at('08:10'), { heartRate: 88, urineOutput: 40 });
  await discharge(api, p, at('15:10'));
  await open(page, p, at('15:30'));
  const closed = cc(page).locator('[data-critical-care-closed]');
  await expect(closed).toHaveAttribute('data-reason', 'discharged');
  await expect(closed).toContainText(/discharged/i);
  await expect(closed).toContainText('15:10');
  await expect(cc(page).locator('[data-critical-care-record]')).toHaveCount(0);
  await expect(values(page, 1, at('08:10'))).toHaveAttribute('data-critical-care-value', '88');
  await expect(values(page, 15, at('08:10'))).toHaveAttribute('data-critical-care-value', '40');

  // A form open at the moment of discharge saves nothing and says the chart is closed.
  const q = await madeUpPatient(api);
  await startThroughBackend(api, q, at('07:10'));
  await open(page, q, at('15:00'));
  const form = await openEntry(page);
  await fill(form, 'heartRate', '80');
  await discharge(api, q, at('14:55'));
  await form.locator('[data-critical-care-save]').click();
  await expect(form.locator('[data-critical-care-save-closed]')).toBeVisible({ timeout: 30_000 });
  await expect(form.locator('[data-critical-care-save-closed]')).not.toBeEmpty();
  expect(await chartEncounters(api, q), 'only the start').toHaveLength(1);
});

test('19. Another nurse', async ({ page, browser }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await startThroughBackend(api, p, at('07:10'));
  await open(page, p, at('09:10'));
  await record(page, at('09:00'), { heartRate: '77' });
  const admin = await personName(adminUser, adminPassword);
  const nurse = await madeUpNurse(api);

  const context = await browser.newContext({ timezoneId, locale: 'en-GB', viewport: { width: 1440, height: 900 } });
  const second = await context.newPage();
  await logIn(second, nurse.username, nurse.password);
  await open(second, p, at('09:20'));
  await expect(values(second, 1, at('09:00'))).toHaveAttribute('data-critical-care-value', '77');
  const lastEntry = (pg: typeof page) => cc(pg).locator('[data-critical-care-header-item="lastEntry"]');
  await expect(lastEntry(second)).toContainText(admin.split(' ').pop() ?? admin);

  await record(second, at('09:20'), { heartRate: '79' });
  await expect(lastEntry(second)).toContainText(nurse.name.split(' ').pop() ?? nurse.name);
  await context.close();

  await open(page, p, at('09:30'));
  // Both readings are in the 09:00 column (rule T1); the later one is read by its time.
  await expect(values(page, 1, at('09:20')).and(page.locator('[data-time$="T09:20"]'))).toHaveAttribute('data-critical-care-value', '79');
  await expect(lastEntry(page)).toContainText(nurse.name.split(' ').pop() ?? nurse.name);
});
