// Scenarios 1, 2, 3, 9, 12, 14, 15 and 16: the entry, and what the page shows from orders and
// records made through the REST API before it is opened. Each makes its own made-up patient and
// voids it after. The browser's clock is fixed at 18 Dec 2026 11:20 unless a scenario says otherwise.
import {
  ORDERS,
  addOrder,
  addRecord,
  backend,
  chartEntry,
  ciel,
  clockAt,
  dayLine,
  dose,
  doses,
  empty,
  expect,
  expectDose,
  expectSummary,
  grid,
  isButton,
  logIn,
  madeUpPatient,
  mar,
  nextDay,
  open,
  others,
  previousDay,
  ready,
  recordNew,
  row,
  rows,
  settled,
  siteUrl,
  summary,
  t,
  test,
  today,
  voidMadeUp,
  withOrders,
  yesterday,
} from './support.ts';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

/** The rows' order ids, top to bottom. */
const rowOrders = (page: Page): Promise<string[]> => rows(page).evaluateAll((rs) => rs.map((r) => r.getAttribute('data-order') ?? ''));

test('1. The entry is there', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await clockAt(page);
  await page.goto(`${siteUrl}patient/${p.uuid}/chart`);
  await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
  await chartEntry(page).click();
  await expect(page).toHaveURL(new RegExp(`/patient/${p.uuid}/chart/medication-administration/?$`));
  await ready(page);
  await expect(dayLine(page), 'the page opens on today').toHaveAttribute('data-day', today);
  await expect(dayLine(page)).toHaveAttribute('data-today', 'true');
});

test('2. No orders', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const none = async () => {
    await ready(page);
    await expect(empty(page)).toBeVisible();
    await expect(empty(page)).toContainText('No inpatient medication orders on Friday 18 Dec 2026');
    await expect(grid(page)).toHaveCount(0);
    await expect(summary(page)).toHaveCount(0);
  };
  await open(page, p);
  await none();

  await addOrder(api, p, { drug: 'Acetaminophen 325 mg', dose: 325, route: 'oral', frequency: 'Once daily', outpatient: true });
  await open(page, p);
  await none();
});

test('3. The day’s doses', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p);
  await open(page, p);
  await ready(page);

  await expect(dayLine(page)).toHaveAttribute('data-day', today);
  await expect(dayLine(page)).toHaveAttribute('data-today', 'true');
  await expect(dayLine(page)).toContainText('Friday 18 Dec 2026');
  await expect(dayLine(page)).toContainText('Today');
  await expect(previousDay(page)).toBeVisible();
  await expect(nextDay(page), 'no next day on today').toHaveCount(0);
  await expect(empty(page)).toHaveCount(0);

  expect(await rowOrders(page), 'Amlodipine, Amoxicillin, Atenolol').toEqual([o.B, o.A, o.C]);
  for (const [k, w] of [['A', '60'], ['B', '120'], ['C', '60']] as const) {
    await expect(row(page, o[k])).toHaveAttribute('data-kind', 'scheduled');
    await expect(row(page, o[k])).toHaveAttribute('data-window', w);
    await expect(row(page, o[k])).toHaveAttribute('data-start', t(yesterday, '07:00'));
    await expect(row(page, o[k])).toHaveAttribute('data-end', '');
    await expect(row(page, o[k])).toContainText(ORDERS[k].drug);
    await expect(row(page, o[k])).toContainText(ORDERS[k].frequency);
  }
  await expect(row(page, o.A)).toContainText(/Started 17 Dec 2026,? 07:00/);

  await expect(doses(page, o.A)).toHaveCount(4);
  await expectDose(page, o.A, t(today, '00:00'), 'missed');
  await expectDose(page, o.A, t(today, '06:00'), 'missed');
  await expectDose(page, o.A, t(today, '12:00'), 'due');
  await expectDose(page, o.A, t(today, '18:00'), 'upcoming');
  await expect(doses(page, o.B)).toHaveCount(1);
  await expectDose(page, o.B, t(today, '08:00'), 'missed');
  await expect(doses(page, o.C)).toHaveCount(2);
  await expectDose(page, o.C, t(today, '08:00'), 'missed');
  await expectDose(page, o.C, t(today, '20:00'), 'upcoming');

  await expect(dose(page, o.A, t(today, '12:00'))).toContainText('Due');
  await expect(dose(page, o.A, t(today, '12:00'))).toContainText('12:00');
  await expect(dose(page, o.B, t(today, '08:00'))).toContainText('Missed');
  await expect(dose(page, o.A, t(today, '18:00'))).toContainText('18:00');
  expect(await isButton(dose(page, o.A, t(today, '12:00'))), 'a due dose is a button').toBe(true);
  expect(await isButton(dose(page, o.B, t(today, '08:00'))), 'a missed dose is a button').toBe(true);
  expect(await isButton(dose(page, o.A, t(today, '18:00'))), 'a dose not yet due is not a button').toBe(false);
  for (const d of await doses(page, o.A).all()) {
    await expect(d).toHaveAttribute('data-records', '0');
    await expect(d).toHaveAttribute('data-at', '');
    await expect(d).toHaveAttribute('data-reason', '');
  }

  await expectSummary(page, { missed: 4, due: 1, upcoming: 2 });
  await expect(summary(page)).toContainText(/Missed\s*4/);
  await expect(summary(page)).toContainText(/Due now\s*1/);
  await expect(summary(page)).toContainText(/Not yet due\s*2/);
});

test('9. An order that starts or ends within the day', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p, { E: ORDERS.E, F: ORDERS.F, G: ORDERS.G });
  await open(page, p);
  await ready(page);

  expect(await rowOrders(page), 'Advil, Allegra, Amlodipine, Amoxicillin, Atenolol; Azithromycin not on the page').toEqual([o.E, o.F, o.B, o.A, o.C]);
  await expect(row(page, o.G)).toHaveCount(0);

  await expect(row(page, o.E)).toHaveAttribute('data-start', t(today, '09:00'));
  await expect(doses(page, o.E)).toHaveCount(2);
  await expectDose(page, o.E, t(today, '12:00'), 'due');
  await expectDose(page, o.E, t(today, '18:00'), 'upcoming');

  await expect(row(page, o.F)).toHaveAttribute('data-end', t(today, '12:00'));
  await expect(row(page, o.F)).toContainText(/Until 18 Dec 2026,? 12:00/);
  await expect(doses(page, o.F)).toHaveCount(2);
  await expectDose(page, o.F, t(today, '00:00'), 'missed');
  await expectDose(page, o.F, t(today, '06:00'), 'missed');
});

test('12. The previous day', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p);
  await addRecord(api, p, { order: o.A, at: t(yesterday, '18:20'), scheduled: t(yesterday, '18:00'), status: 'given' });
  await open(page, p);
  await ready(page);

  await previousDay(page).click();
  await ready(page);
  await expect(dayLine(page)).toHaveAttribute('data-day', yesterday);
  await expect(dayLine(page)).toHaveAttribute('data-today', 'false');
  await expect(dayLine(page)).toContainText('Thursday 17 Dec 2026');
  await expect(dayLine(page)).not.toContainText('Today');

  await expect(doses(page, o.A)).toHaveCount(2);
  await expectDose(page, o.A, t(yesterday, '12:00'), 'missed');
  await expectDose(page, o.A, t(yesterday, '18:00'), 'givenOnTime');
  await expect(dose(page, o.A, t(yesterday, '18:00'))).toHaveAttribute('data-at', t(yesterday, '18:20'));
  await expect(dose(page, o.A, t(yesterday, '18:00'))).toContainText(/✓\s*18:20/);
  expect(await isButton(dose(page, o.A, t(yesterday, '12:00'))), 'a missed dose of a past day is a button').toBe(true);
  await expect(doses(page, o.B), 'no dose before 07:00').toHaveCount(1);
  await expectDose(page, o.B, t(yesterday, '08:00'), 'missed');
  await expect(doses(page, o.C)).toHaveCount(2);
  await expectDose(page, o.C, t(yesterday, '08:00'), 'missed');
  await expectDose(page, o.C, t(yesterday, '20:00'), 'missed');
  await expectSummary(page, { missed: 4, givenOnTime: 1 });

  await expect(nextDay(page)).toBeVisible();
  await nextDay(page).click();
  await ready(page);
  await expect(dayLine(page)).toHaveAttribute('data-day', today);
  await expect(dayLine(page)).toHaveAttribute('data-today', 'true');
  await expect(nextDay(page), 'not offered on today').toHaveCount(0);
});

test.describe('14. Once a day’s window', () => {
  for (const [time, state] of [
    ['09:30', 'due'],
    ['10:00', 'due'],
    ['10:01', 'missed'],
  ] as const) {
    test(`at ${time} B’s 08:00 is ${state}`, async ({ page }) => {
      const api = await backend();
      const p = await madeUpPatient(api);
      const o = await withOrders(api, p);
      await open(page, p, { time });
      await ready(page);
      await expectDose(page, o.B, t(today, '08:00'), state);
    });
  }

  test('the page works the states out again within a minute, without reading the backend again (screen item 9)', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    const o = await withOrders(api, p);
    await open(page, p, { time: '10:00' });
    await ready(page);
    await expectDose(page, o.B, t(today, '08:00'), 'due');

    const reads: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'GET' && /\/ws\/rest\/v1\/(order|encounter)(\?|$)/.test(r.url())) reads.push(r.url());
    });
    await clockAt(page, today, '10:01');
    await expect(dose(page, o.B, t(today, '08:00'))).toHaveAttribute('data-dose-state', 'missed', { timeout: 75_000 });
    // At 10:01: A's 00:00 and 06:00, B's and C's 08:00 missed; A's 12:00 and 18:00 and C's 20:00 not yet due.
    await expectSummary(page, { missed: 4, upcoming: 3 });
    expect(reads, 'no read of orders or records').toEqual([]);
  });
});

test('15. Two records for one dose', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p);
  await addRecord(api, p, { order: o.A, at: t(today, '06:10'), scheduled: t(today, '06:00'), status: 'given' });
  await addRecord(api, p, { order: o.A, at: t(today, '06:30'), scheduled: t(today, '06:00'), status: 'notGiven', reason: ciel(127750) });
  await open(page, p);
  await ready(page);

  const d = dose(page, o.A, t(today, '06:00'));
  await expectDose(page, o.A, t(today, '06:00'), 'notGiven');
  await expect(d).toHaveAttribute('data-records', '2');
  await expect(d).toHaveAttribute('data-at', t(today, '06:30'));
  await expect(d).toHaveAttribute('data-reason', ciel(127750));
  await expect(d).toContainText(/✕\s*Not given/);
  await expect(d).toContainText('2 records');
  expect(await isButton(d), 'not offered for recording').toBe(false);
  await expect(others(page, o.A), 'the other record is not shown otherwise').toHaveCount(0);
  await expectSummary(page, { missed: 3, due: 1, upcoming: 2, notGiven: 1 });
});

test('16. A record with an unknown status', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p);
  // CIEL 1065 "Yes": accepted by the backend, none of the three answers.
  await addRecord(api, p, { order: o.A, at: t(today, '06:15'), scheduled: t(today, '06:00'), status: { concept: ciel(1065) } });
  await open(page, p);
  await ready(page);

  const d = dose(page, o.A, t(today, '06:00'));
  await expectDose(page, o.A, t(today, '06:00'), 'missed');
  await expect(d, 'the record is not counted').toHaveAttribute('data-records', '0');
  expect(await isButton(d), 'offered for recording').toBe(true);
  await expect(others(page, o.A), 'nor shown').toHaveCount(0);
  await expectSummary(page, { missed: 4, due: 1, upcoming: 2 });
  await expect(recordNew(page, o.A)).toHaveCount(0);
  await settled(page);
  await expect(mar(page)).toHaveAttribute('data-state', 'ready');
});
