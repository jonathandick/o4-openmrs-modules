// Scenarios 4 to 8, 10, 11 and 13: recording a dose in the side panel as given, given late, not
// given or held, the times refused, and as-needed and no-set-times orders. Each makes its own
// made-up patient, reads the backend afterwards where the scenario says what is saved, and voids
// it after. The browser's clock is fixed at 18 Dec 2026 11:20.
import {
  ORDERS,
  adminName,
  adminProvider,
  backend,
  c,
  chooseReason,
  ciel,
  clinic,
  dose,
  doses,
  expect,
  expectDose,
  expectSummary,
  expectTimeAccepted,
  expectTimeRefused,
  field,
  fieldError,
  given,
  givenBy,
  detailsOf,
  location,
  logIn,
  madeUpPatient,
  newRecord,
  noProvider,
  observations,
  offered,
  open,
  openDose,
  openNew,
  others,
  pick,
  ready,
  recordNew,
  row,
  save,
  saveButton,
  savedRecords,
  settings,
  t,
  test,
  today,
  typeInto,
  valueOf,
  voidMadeUp,
  withOrders,
} from './support.ts';
import type { Locator } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));

/** The outcome's list of reasons, when the field shows its values without being opened (a list box is not opened). */
async function expectReasons(form: Locator, ids: string[]): Promise<void> {
  const values = await offered(field(form, 'reason'));
  if (values.length > 0) expect(values, "the outcome's own list").toEqual([...ids].sort());
}
test.afterEach(async () => voidMadeUp());

test('4. Given on time', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p);
  await open(page, p);
  await ready(page);
  const form = await openDose(page, o.A, t(today, '12:00'));
  await expect(form).toContainText(ORDERS.A.drug);
  await expect(form).toContainText(ORDERS.A.frequency);
  await expect(form).toContainText(/Due\s*12:00/);
  await expect(givenBy(form)).toContainText(adminName);
  await expect(noProvider(form)).toHaveCount(0);

  await pick(field(form, 'outcome'), 'given');
  expect(await valueOf(field(form, 'time')), 'the time given starts as now').toBe('11:20');
  expect(await valueOf(field(form, 'date')), 'on today').toMatch(/^(2026-12-18|18\/12\/2026|12\/18\/2026)$/);
  await typeInto(field(form, 'time'), '11:15');
  await save(page, form);

  const e = await newRecord(api, p, 1, o.A);
  expect(clinic(e.encounterDatetime), 'dated 18 Dec 2026 11:15').toBe(t(today, '11:15'));
  expect(e.encounterProviders.map((x) => [x.provider.uuid, x.encounterRole.uuid]), "the admin's provider, under encounterRoleUuid").toEqual([
    [(await adminProvider(api)).uuid, settings().encounterRoleUuid],
  ]);
  expect(e.location?.uuid, "the session's location").toBe((await location(api)).uuid);
  expect(e.visit, 'no visit').toBeFalsy();
  expect(e.form, 'no form').toBeFalsy();
  expect(observations(e), 'exactly these observations').toEqual([
    ['scheduled', t(today, '12:00')],
    ['status', ciel(1267)],
  ]);
  expect(c().given, 'the spec’s CIEL id for given').toBe(ciel(1267));

  const d = dose(page, o.A, t(today, '12:00'));
  await expectDose(page, o.A, t(today, '12:00'), 'givenOnTime');
  await expect(d).toHaveAttribute('data-at', t(today, '11:15'));
  await expect(d).toHaveAttribute('data-records', '1');
  await expect(d).toContainText(/✓\s*11:15/);
  await expect(d).not.toContainText('Late');
  await expect.poll(() => detailsOf(page, d), { message: 'its details name who recorded it' }).toContain(adminName);
  await expectSummary(page, { missed: 4, upcoming: 2, givenOnTime: 1 });
});

test('5. Given late', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p);
  await open(page, p);
  await ready(page);
  const form = await openDose(page, o.A, t(today, '06:00'));
  await given(form, '07:30');
  await save(page, form);

  const e = await newRecord(api, p, 1, o.A);
  expect(clinic(e.encounterDatetime)).toBe(t(today, '07:30'));
  const d = dose(page, o.A, t(today, '06:00'));
  await expectDose(page, o.A, t(today, '06:00'), 'givenLate');
  await expect(d).toHaveAttribute('data-at', t(today, '07:30'));
  await expect(d).toContainText(/✓\s*Late\s*07:30/);
  await expectSummary(page, { missed: 3, due: 1, upcoming: 2, givenLate: 1 });
});

test('6. Not given', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p);
  await open(page, p);
  await ready(page);
  const form = await openDose(page, o.B, t(today, '08:00'));
  await pick(field(form, 'outcome'), 'notGiven');
  await expect(field(form, 'time'), 'no time for Not given').toHaveCount(0);
  await expectReasons(form, settings().notGivenReasons);
  await chooseReason(form, ciel(1754), 'Medications unavailable');
  await save(page, form);

  const e = await newRecord(api, p, 1, o.B);
  expect(clinic(e.encounterDatetime), 'dated now, 18 Dec 2026 11:20 (D5)').toBe(t(today, '11:20'));
  expect(observations(e), 'the status, the scheduled time and the reason; no note').toEqual([
    ['reason', ciel(1754)],
    ['scheduled', t(today, '08:00')],
    ['status', ciel(1118)],
  ]);

  const d = dose(page, o.B, t(today, '08:00'));
  await expectDose(page, o.B, t(today, '08:00'), 'notGiven');
  await expect(d).toHaveAttribute('data-reason', ciel(1754));
  await expect(d).toContainText(/✕\s*Not given/);
  await expectSummary(page, { missed: 3, due: 1, upcoming: 2, notGiven: 1 });
});

test('7. Held, with a note for Other', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p);
  await open(page, p);
  await ready(page);
  const form = await openDose(page, o.C, t(today, '08:00'));
  await pick(field(form, 'outcome'), 'held');
  await expectReasons(form, settings().heldReasons);
  await chooseReason(form, ciel(5622), 'Other');
  await expect(saveButton(form), 'Save is off with no note').toBeDisabled();
  await expect(fieldError(form, 'note'), 'the note is named').toBeVisible();
  await expect(fieldError(form, 'note')).toHaveAttribute('data-reason', 'required');

  await typeInto(field(form, 'note'), 'Made-up: pulse 48 before the dose');
  await expect(fieldError(form, 'note')).toHaveCount(0);
  await save(page, form);

  const e = await newRecord(api, p, 1, o.C);
  expect(observations(e)).toEqual([
    ['note', 'Made-up: pulse 48 before the dose'],
    ['reason', ciel(5622)],
    ['scheduled', t(today, '08:00')],
    ['status', ciel(167154)],
  ]);
  await expectDose(page, o.C, t(today, '08:00'), 'held');
  await expect(dose(page, o.C, t(today, '08:00'))).toContainText('Held');
  await expect(dose(page, o.C, t(today, '08:00'))).toHaveAttribute('data-reason', ciel(5622));
  await expectSummary(page, { missed: 3, due: 1, upcoming: 2, held: 1 });
});

test.describe('8. Times refused as typed', () => {
  test("A's 12:00 dose: too early, in the future, required", async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    const o = await withOrders(api, p);
    await open(page, p);
    await ready(page);
    const form = await openDose(page, o.A, t(today, '12:00'));
    await pick(field(form, 'outcome'), 'given');

    await typeInto(field(form, 'time'), '10:59');
    await expectTimeRefused(form, 'tooEarly');
    await typeInto(field(form, 'time'), '11:00');
    await expectTimeAccepted(form);
    await typeInto(field(form, 'time'), '11:21');
    await expectTimeRefused(form, 'future');
    await typeInto(field(form, 'time'), '');
    await expectTimeRefused(form, 'required');
    expect(await savedRecords(api, p), 'nothing saved').toHaveLength(0);
  });

  test('as-needed D started 18 Dec 09:00: before its start', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    const o = await withOrders(api, p, { D: { ...ORDERS.D, start: t(today, '09:00') } });
    await open(page, p);
    await ready(page);
    const form = await openNew(page, o.D);
    await pick(field(form, 'outcome'), 'given');

    await typeInto(field(form, 'time'), '08:59');
    await expectTimeRefused(form, 'beforeStart');
    await typeInto(field(form, 'time'), '09:00');
    await expectTimeAccepted(form);
    expect(await savedRecords(api, p), 'nothing saved').toHaveLength(0);
  });
});

test('10. As needed', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p, { D: ORDERS.D });
  await open(page, p);
  await ready(page);

  await expect(row(page, o.D)).toHaveAttribute('data-kind', 'asNeeded');
  await expect(row(page, o.D)).toHaveAttribute('data-window', '');
  await expect(row(page, o.D)).toContainText('As needed: pain');
  await expect(doses(page, o.D), 'no due dose').toHaveCount(0);
  await expect(recordNew(page, o.D)).toBeVisible();

  const form = await openNew(page, o.D);
  await expect(form).toContainText('As needed');
  expect(await offered(field(form, 'outcome')), 'only Given').toEqual(['given']);
  await given(form, '09:40');
  await save(page, form);

  const e = await newRecord(api, p, 1, o.D);
  expect(clinic(e.encounterDatetime)).toBe(t(today, '09:40'));
  expect(observations(e), 'the status, and no scheduled time').toEqual([['status', ciel(1267)]]);

  await expect(others(page, o.D)).toHaveCount(1);
  const other = others(page, o.D).first();
  await expect(other).toHaveAttribute('data-at', t(today, '09:40'));
  await expect(other).toHaveAttribute('data-status', 'given');
  await expect(other).toContainText(/✓\s*09:40/);
  expect(await other.evaluate((x) => x.closest('td[data-hour]')?.getAttribute('data-hour') ?? null), 'in column 09').toBe('09');
  await expect(doses(page, o.D), 'nothing of D is ever missed').toHaveCount(0);
  await expectSummary(page, { missed: 4, due: 1, upcoming: 2, otherGiven: 1 });
  await expect(recordNew(page, o.D), 'still offered: no limit per day').toBeVisible();
});

test('11. No set times', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p, { H: ORDERS.H });
  await open(page, p);
  await ready(page);

  await expect(row(page, o.H)).toHaveAttribute('data-kind', 'noSetTimes');
  await expect(row(page, o.H)).toHaveAttribute('data-window', '');
  await expect(row(page, o.H)).toContainText('No set times');
  await expect(row(page, o.H)).toContainText('325 mg by mouth at night');
  await expect(doses(page, o.H), 'no due dose').toHaveCount(0);
  await expect(recordNew(page, o.H)).toBeVisible();

  const form = await openNew(page, o.H);
  await expect(form).toContainText('No set times');
  expect(await offered(field(form, 'outcome')), 'only Given').toEqual(['given']);
});

test('13. Every hour', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const o = await withOrders(api, p, { J: ORDERS.J });
  await open(page, p);
  await ready(page);

  await expect(row(page, o.J)).toHaveAttribute('data-window', '30');
  await expect(doses(page, o.J), '07:00 to 23:00').toHaveCount(17);
  await expectDose(page, o.J, t(today, '10:00'), 'missed');
  await expectDose(page, o.J, t(today, '11:00'), 'due');
  await expectDose(page, o.J, t(today, '12:00'), 'upcoming');

  let form = await openDose(page, o.J, t(today, '10:00'));
  await given(form, '11:10');
  await save(page, form);
  await expectDose(page, o.J, t(today, '10:00'), 'givenLate');
  await expect(dose(page, o.J, t(today, '10:00'))).toContainText(/✓\s*Late\s*11:10/);

  form = await openDose(page, o.J, t(today, '11:00'));
  await given(form, '11:20');
  await save(page, form);
  await expectDose(page, o.J, t(today, '11:00'), 'givenOnTime');
  await expect(dose(page, o.J, t(today, '11:00'))).toContainText(/✓\s*11:20/);

  const saved = await savedRecords(api, p);
  expect(saved.map((e) => [clinic(e.encounterDatetime), new Map(observations(e)).get('scheduled')])).toEqual([
    [t(today, '11:10'), t(today, '10:00')],
    [t(today, '11:20'), t(today, '11:00')],
  ]);
});
