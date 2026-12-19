// Scenarios 1 and 3 to 10, and scenario 2 on "All activity" and the empty patient tab: the made-up
// list. The browser's clock is fixed at Saturday 19 Dec 2026, 10:30:00 on the clinic's clock before
// the login, so the made-up list is as the spec's table gives it. The backend is needed only for
// the login; these scenarios make nothing in it.
import {
  chooseAction,
  chooseUser,
  clearButton,
  clinic,
  count,
  detail,
  detailClose,
  detailField,
  empty,
  expect,
  expectBand,
  expectCount,
  expectIds,
  expectNoFilter,
  filterError,
  list,
  load,
  logIn,
  next,
  open,
  openChart,
  openEvent,
  openTab,
  options,
  pageSizeSetting,
  patientBox,
  previous,
  row,
  rows,
  setDate,
  settled,
  tab,
  test,
  typePatient,
  withSettings,
} from './support.ts';

const E = (...ns: number[]): string[] => ns.map((n) => `MOCK-E${String(n).padStart(2, '0')}`);
const range = (a: number, b: number): string[] => E(...Array.from({ length: b - a + 1 }, (_, i) => a + i));
const all = range(1, 18);

test('1. The entry is there: the app menu opens the page on All activity', async ({ page }) => {
  await page.clock.setFixedTime(clinic(load));
  await logIn(page);
  const link = page.getByRole('link', { name: 'Audit trail', exact: true }).or(page.getByRole('menuitem', { name: 'Audit trail', exact: true }));
  if (!(await link.first().isVisible())) await page.getByRole('button', { name: /app menu/i }).first().click();
  await expect(link.first()).toBeVisible();
  await link.first().click();
  await expect(page).toHaveURL(/\/openmrs\/spa\/audit-trail\/?$/);
  await settled(page);
  await expect(tab(page, 'all')).toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, 'patient')).not.toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-audit]')).toHaveAttribute('data-tab', 'all');
});

test('2. The band on All activity, with the side panel open, with no match, and on the patient tab', async ({ page }) => {
  await open(page);
  await expectBand(page);
  await openEvent(page, 'MOCK-E10');
  await expectBand(page);
  await typePatient(page, 'Wanjiru');
  await expect(empty(page)).toBeVisible();
  await expectBand(page);
  await openTab(page, 'patient');
  await expect(patientBox(page)).toHaveAttribute('data-state', 'search');
  await expectBand(page);
  // The band in a failed read, and with a patient's record, is checked in 2-patient-record.scenario.ts.
});

test('3. The starting list: MOCK-E01 to E18, every row tagged mocked', async ({ page }) => {
  await open(page);
  await expectCount(page, 1, 18, 18);
  await expectIds(page, all);
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
  for (const id of all) {
    const r = row(page, id);
    await expect(r, id).toHaveAttribute('data-source', 'mocked');
    await expect(r, id).toContainText(/mocked/i);
  }
  // What the rows carry, from the spec's table at load 19 Dec 2026 10:30:00.
  const at: Record<string, string> = {
    'MOCK-E01': '2026-12-19T10:25:00',
    'MOCK-E02': '2026-12-19T10:18:00',
    'MOCK-E03': '2026-12-19T10:18:00',
    'MOCK-E04': '2026-12-19T09:50:00',
    'MOCK-E05': '2026-12-19T09:32:00',
    'MOCK-E06': '2026-12-19T09:25:00',
    'MOCK-E07': '2026-12-19T09:00:00',
    'MOCK-E08': '2026-12-19T08:58:00',
    'MOCK-E09': '2026-12-19T08:30:00',
    'MOCK-E10': '2026-12-19T08:20:00',
    'MOCK-E11': '2026-12-19T07:30:00',
    'MOCK-E12': '2026-12-19T05:30:00',
    'MOCK-E13': '2026-12-18T09:30:00',
    'MOCK-E14': '2026-12-18T08:30:00',
    'MOCK-E15': '2026-12-18T07:30:00',
    'MOCK-E16': '2026-12-17T10:30:00',
    'MOCK-E17': '2026-12-16T10:30:00',
    'MOCK-E18': '2026-12-11T10:30:00',
  };
  for (const [id, t] of Object.entries(at)) await expect(row(page, id), id).toHaveAttribute('data-at', t);
  const actions: Record<string, string> = {
    'MOCK-E01': 'loggedIn',
    'MOCK-E04': 'changed',
    'MOCK-E05': 'loginFailed',
    'MOCK-E09': 'created',
    'MOCK-E10': 'voided',
  };
  for (const [id, a] of Object.entries(actions)) await expect(row(page, id), id).toHaveAttribute('data-action', a);
  const kinds: Record<string, string> = { 'MOCK-E01': '', 'MOCK-E02': 'observation', 'MOCK-E03': 'encounter', 'MOCK-E08': 'patient', 'MOCK-E09': 'order' };
  for (const [id, k] of Object.entries(kinds)) await expect(row(page, id), id).toHaveAttribute('data-record-kind', k);
  await expect(row(page, 'MOCK-E01')).toHaveAttribute('data-record', '');
  await expect(row(page, 'MOCK-E01')).toHaveAttribute('data-patient', '');
  await expect(row(page, 'MOCK-E10')).toHaveAttribute('data-folded-observations', '3');
  await expect(row(page, 'MOCK-E10')).toHaveAttribute('data-folded-orders', '0');
  await expect(row(page, 'MOCK-E12')).toHaveAttribute('data-folded-observations', '0');

  // Item 4's words on a few rows.
  const e04 = row(page, 'MOCK-E04');
  await expect(e04).toContainText('19 Dec 2026, 09:50:00');
  await expect(e04).toContainText('Clinician Mock C');
  await expect(e04).toContainText('clinician.mock.c');
  await expect(e04).toContainText('Changed');
  await expect(e04).toContainText('Observation');
  await expect(e04).toContainText('Temperature (°C): 37.9, was 38.9');
  await expect(e04).toContainText('Tumaini Mockpatient');
  await expect(e04).toContainText('MOCK-2002');
  const e10 = row(page, 'MOCK-E10');
  await expect(e10).toContainText('with 3 observations');
  await expect(e10).not.toContainText(/\border/);
  const e01 = row(page, 'MOCK-E01');
  await expect(e01).toContainText('Logged in');
  await expect(e01).toContainText('at Inpatient Ward');
  await expect(e01).toContainText('—');
  await expect(row(page, 'MOCK-E05')).toContainText('Login failed');
  await expect(row(page, 'MOCK-E08')).toContainText('Patient record');
  await expect(row(page, 'MOCK-E09')).toContainText('Order');
  await expect(row(page, 'MOCK-E09')).toContainText('ORD-MOCK-11 Amoxicillin 500 mg');
  await expect(row(page, 'MOCK-E12')).toContainText('Voided');
});

test('4. By user: the users offered, and Clinician Mock C', async ({ page }) => {
  await open(page);
  const offered = await options(page, 'user');
  expect(offered[0]?.value, 'the first option is all users').toBe('');
  expect(offered[0]?.text).toBe('All users');
  const names = ['Admin Mock D', 'Clerk Mock A', 'Clinician Mock C', 'Nurse Mock B'];
  expect(offered.length, 'four users and "All users"').toBe(5);
  for (const [i, name] of names.entries()) expect(offered[i + 1]?.text.startsWith(name), `option ${String(i + 1)} is ${name}: ${offered[i + 1]?.text ?? ''}`).toBe(true);
  const id = await chooseUser(page, 'Clinician Mock C');
  await expectIds(page, E(4, 6, 9, 10, 15, 16));
  for (const r of await rows(page).all()) await expect(r).toHaveAttribute('data-user', id);
  await expectCount(page, 1, 6, 6);
});

test('5. By patient', async ({ page }) => {
  await open(page);
  await typePatient(page, 'tumaini');
  await expectIds(page, E(4, 6, 9, 10));
  await typePatient(page, 'MOCK-2003');
  await expectIds(page, E(8, 14, 15));
  await typePatient(page, '  ');
  await expectIds(page, all);
  await typePatient(page, 'Wanjiru');
  await expect(empty(page)).toBeVisible();
  await expect(empty(page)).toHaveText(/No event matches these filters\./);
  await expect(list(page)).toHaveCount(0);
});

test('6. By action', async ({ page }) => {
  await open(page);
  const values = (await options(page, 'action')).map((o) => o.value);
  expect(values).toEqual(['', 'created', 'changed', 'voided', 'loggedIn', 'loginFailed']);
  await chooseAction(page, 'voided');
  await expectIds(page, E(10, 12, 14));
  await chooseAction(page, 'loggedIn');
  await expectIds(page, E(1, 7, 13, 16, 18));
  await chooseAction(page, 'loginFailed');
  await expectIds(page, E(5));
});

test('7. By date, and To before From refused', async ({ page }) => {
  await open(page);
  await setDate(page, 'from', '2026-12-19');
  await setDate(page, 'to', '2026-12-19');
  await expectIds(page, range(1, 12));
  await setDate(page, 'from', '2026-12-18');
  await setDate(page, 'to', '2026-12-18');
  await expectIds(page, E(13, 14, 15));
  await setDate(page, 'to', '');
  await expectIds(page, range(1, 15));
  await setDate(page, 'from', '');
  await setDate(page, 'to', '2026-12-18');
  await expectIds(page, range(13, 18));
  await expect(filterError(page)).toHaveCount(0);

  await setDate(page, 'from', '2026-12-19');
  await expect(filterError(page)).toBeVisible();
  await expect(filterError(page)).toHaveAttribute('data-reason', 'toBeforeFrom');
  await expect(filterError(page)).toHaveText(/['‘’]To['‘’] is before ['‘’]From['‘’]; dates not applied/);
  await expectIds(page, all);
  await typePatient(page, 'tumaini');
  await expectIds(page, E(4, 6, 9, 10));

  // Put right: the dates are applied again and the refusal is gone.
  await setDate(page, 'to', '2026-12-19');
  await expect(filterError(page)).toHaveCount(0);
  await expectIds(page, E(4, 6, 9, 10));
});

test('8. Together, and cleared', async ({ page }) => {
  await open(page);
  await expect(clearButton(page), 'no Clear filters while no filter is set').toHaveCount(0);
  await chooseUser(page, 'Nurse Mock B');
  await chooseAction(page, 'voided');
  await expectIds(page, E(14));
  await typePatient(page, 'zuri');
  await setDate(page, 'from', '2026-12-18');
  await setDate(page, 'to', '2026-12-18');
  await expectIds(page, E(14));
  await expect(clearButton(page)).toBeVisible();
  await clearButton(page).click();
  await expectIds(page, all);
  await expectNoFilter(page, 'all');
});

test('9. Pages, with pageSize 10 in the site\'s settings', async ({ page }) => {
  const served = await withSettings(page, { pageSize: 10 });
  await open(page);
  await expect(count(page), `pageSize 10 reached the page (a served settings file held the module's: ${String(served())})`).toHaveAttribute('data-last', '10');
  await expectCount(page, 1, 10, 18);
  await expectIds(page, range(1, 10));
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeEnabled();
  await next(page).click();
  await expectCount(page, 11, 18, 18);
  await expectIds(page, range(11, 18));
  await expect(next(page)).toBeDisabled();
  await expect(previous(page)).toBeEnabled();
  await chooseAction(page, 'loggedIn');
  await expectCount(page, 1, 5, 5);
  await expectIds(page, E(1, 7, 13, 16, 18));
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeDisabled();
});

test('9. Pages, at the site\'s own pageSize (the test set-up\'s 25)', async ({ page }) => {
  const size = pageSizeSetting();
  test.skip(size < 18, `the site is built with pageSize ${String(size)}; this half needs a page of 18 or more`);
  await open(page);
  await expectCount(page, 1, 18, 18);
});

test('10. One mocked event in the side panel, a login, and the panel closed', async ({ page }) => {
  await open(page);
  await openEvent(page, 'MOCK-E10');
  await expect(detailField(page, 'when')).toContainText('Saturday');
  await expect(detailField(page, 'when')).toContainText('19 Dec 2026');
  await expect(detailField(page, 'when')).toContainText('08:20:00');
  await expect(detailField(page, 'who')).toContainText('Clinician Mock C (clinician.mock.c)');
  await expect(detailField(page, 'action')).toContainText('Voided');
  await expect(detailField(page, 'record')).toContainText('Encounter: Consultation, 19 Dec 2026 08:05');
  await expect(detailField(page, 'patient')).toContainText('Tumaini Mockpatient');
  await expect(detailField(page, 'patient')).toContainText('MOCK-2002');
  await expect(detailField(page, 'reason')).toContainText('Entered for the wrong patient');
  await expect(detailField(page, 'folded')).toContainText('3 observations');
  await expect(detailField(page, 'folded')).not.toContainText(/\border/);
  await expect(detailField(page, 'source')).toContainText(/mocked/i);
  await expect(detailField(page, 'source')).toContainText('Made up inside the module; not read from the backend.');
  for (const f of ['value', 'whatChanged', 'where'] as const) await expect(detailField(page, f), `no ${f} field`).toHaveCount(0);
  await expect(openChart(page), 'no "Open the patient\'s chart" for a mocked event').toHaveCount(0);

  await openEvent(page, 'MOCK-E05');
  await expect(detailField(page, 'action')).toContainText('Login failed');
  await expect(detailField(page, 'who')).toContainText('Clerk Mock A (clerk.mock.a)');
  await expect(detailField(page, 'where')).toContainText('Outpatient Clinic');
  for (const f of ['record', 'patient', 'value', 'whatChanged', 'reason', 'folded'] as const) await expect(detailField(page, f), `no ${f} field`).toHaveCount(0);
  await expect(openChart(page)).toHaveCount(0);

  // The change of an observation, mocked: its old and new value.
  await openEvent(page, 'MOCK-E04');
  await expect(detailField(page, 'value')).toContainText(/38\.9\s*→\s*37\.9/);

  // Changing a filter closes it.
  await chooseAction(page, 'voided');
  await expect(detail(page)).toBeHidden();
  // So do Close, the page and the tab.
  await openEvent(page, 'MOCK-E12');
  await detailClose(page).click();
  await expect(detail(page)).toBeHidden();
  await chooseAction(page, '');
  await openEvent(page, 'MOCK-E03');
  await openTab(page, 'patient');
  await expect(detail(page)).toBeHidden();
  await openTab(page, 'all');
  await expect(detail(page)).toBeHidden();
});

test('10. Changing the page closes the panel (pageSize 10)', async ({ page }) => {
  await withSettings(page, { pageSize: 10 });
  await open(page);
  await expectCount(page, 1, 10, 18);
  await openEvent(page, 'MOCK-E02');
  await next(page).click();
  await expect(detail(page)).toBeHidden();
});
