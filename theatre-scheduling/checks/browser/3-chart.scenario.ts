// Scenarios 1 (the chart entry), 2 (the chart's band), 16 to 23: the "Theatre bookings" page of a
// made-up patient's chart, its booking form (B1 to B7 as the form shows them), and a booking made
// there on the theatre list. Each test makes its own made-up patient through the REST API and
// voids it after; the module saves nothing to the patient. Fresh browser context, the clock fixed
// at Monday 21 Dec 2026, 10:30 on the clinic's clock.
import {
  ANAES,
  PROC,
  REASON,
  SURGEON,
  actionIn,
  anyFieldError,
  appMenuLink,
  backendWrites,
  bookButton,
  chartEntry,
  conflicts,
  emptyLine,
  endsAt,
  expect,
  expectAccepted,
  expectActions,
  expectAttrs,
  expectBand,
  expectConflicts,
  expectDay,
  expectIds,
  expectRefused,
  field,
  fieldError,
  fillBooking,
  fixClock,
  inputOf,
  listPath,
  logIn,
  loosely,
  madeUpPatient,
  openBook,
  openChart,
  openPanel,
  patientTable,
  pick,
  row,
  s17,
  save,
  saveButton,
  section,
  sections,
  settled,
  showDay,
  siteUrl,
  test,
  ts,
  typeInto,
  valueOf,
  voidMadeUp,
  withSettings,
  type BookingValues,
  type Patient,
} from './support.ts';
import type { Locator, Page } from '@playwright/test';

test.afterEach(async () => voidMadeUp());

/** Opens "Book theatre", fills it, books, and gives the new booking's id. */
async function book(page: Page, v: BookingValues, id: string): Promise<void> {
  const p = await openBook(page);
  await fillBooking(p, v);
  await expectAccepted(p);
  await save(page, p);
  await expect(row(page, id), `${id} on the chart page`).toHaveCount(1);
}

/** Scenario 17's accepted booking (Theatre 1, 22 Dec, 10:30 to 11:30): TB-13. */
const book17 = (page: Page): Promise<void> => book(page, s17('10:30'), 'TB-13');

/** A form filled with everything but what is being tried, so that only that is refused. */
const base: BookingValues = { procedure: PROC.hernia, surgeon: SURGEON.A, anaesthesia: ANAES.spinal };

test('1. The chart entry: "Theatre bookings" in the left menu opens the module’s chart page', async ({ page }) => {
  const p = await madeUpPatient();
  await fixClock(page);
  await logIn(page);
  await page.goto(`${siteUrl}patient/${p.uuid}/chart`);
  await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
  await chartEntry(page).click();
  await expect(page).toHaveURL(new RegExp(`/patient/${p.uuid}/chart/theatre-bookings/?$`));
  await settled(page, 'chart');
});

test('2. The mocked band on the chart page, empty, with the booking form open, and with a booking', async ({ page }) => {
  const p = await madeUpPatient();
  await openChart(page, p);
  await expectBand(page, 'chart');
  const f = await openBook(page);
  await expectBand(page, 'chart');
  await fillBooking(f, s17('10:30'));
  await save(page, f);
  await expectBand(page, 'chart');
  const v = await openPanel(page, 'TB-13', 'postpone');
  await expectBand(page, 'chart');
  await expect(v).toBeVisible();
});

test('16. The chart page, empty, and the form: patient, Elective, 60; six fields required; Book off', async ({ page }) => {
  const p = await madeUpPatient();
  await openChart(page, p);
  await expect(emptyLine(ts(page))).toContainText(loosely('No theatre booking for this patient.'));
  await expect(patientTable(page, 'open')).toHaveCount(0);
  await expect(patientTable(page, 'closed')).toHaveCount(0);
  await expect(bookButton(page)).toContainText(loosely('Book theatre'));
  const f = await openBook(page);
  await expect(f).toContainText(p.name);
  await expect(f).toContainText(p.identifier);
  await expect(field(f, 'priority').locator('input[value="elective"]')).toBeChecked();
  await expect(field(f, 'priority').locator('input[value="emergency"]')).not.toBeChecked();
  expect(await valueOf(field(f, 'duration'))).toBe('60');
  for (const name of ['procedure', 'date', 'theatre', 'start', 'surgeon', 'anaesthesia']) await expectRefused(f, name, 'required');
  for (const name of ['priority', 'duration', 'note']) await expect(fieldError(f, name), `${name} not refused`).toHaveCount(0);
  await expect(saveButton(f)).toBeDisabled();
  await expect(await inputOf(field(f, 'date'))).toHaveAttribute('type', 'date');
  await expect(await inputOf(field(f, 'start'))).toHaveAttribute('type', 'time');
  const options = (l: Locator) => l.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter((v) => v !== ''));
  expect(await options(field(f, 'theatre')), 'theatres').toEqual(['T1', 'T2', 'MT']);
  expect(await options(field(f, 'surgeon')), 'the mocked surgeons').toEqual([SURGEON.A, SURGEON.B, SURGEON.C]);
  expect(await options(field(f, 'anaesthesia')), 'anaesthesiaTypes').toEqual([161909, 160326, 161912, 161914, 164244].map((n) => String(n).padEnd(36, 'A')));
  expect((await options(field(f, 'procedure'))).length, 'procedures: the eleven of the setting').toBe(11);
});

test('17. A theatre overlap: 08:30 refused with TB-10 then TB-11, Book off; 10:30 accepted; TB-13 under "Booked or in theatre"', async ({ page }) => {
  const p = await madeUpPatient();
  await openChart(page, p);
  const writes = backendWrites(page);
  const f = await openBook(page);
  await fillBooking(f, s17('08:30'));
  await expect(endsAt(f)).toHaveAttribute('data-end', '2026-12-22T09:30');
  await expect(endsAt(f)).toContainText(loosely('Ends at 09:30.'));
  await expectConflicts(f, [
    ['theatreOverlap', 'TB-10'],
    ['theatreOverlap', 'TB-11'],
  ]);
  await expect(conflicts(f).nth(0)).toContainText('TB-10');
  await expect(conflicts(f).nth(0)).toContainText('08:00');
  await expect(conflicts(f).nth(0)).toContainText(loosely('Extraction of cataract'));
  await expect(conflicts(f).nth(1)).toContainText('TB-11');
  await expect(conflicts(f).nth(1)).toContainText('09:00');
  await expect(conflicts(f).nth(1)).toContainText(loosely('Repair of inguinal hernia'));
  await expect(saveButton(f)).toBeDisabled();
  await typeInto(field(f, 'start'), '10:30');
  await expectAccepted(f);
  await save(page, f);
  await expectIds(patientTable(page, 'open'), ['TB-13'], 'Booked or in theatre');
  await expect(patientTable(page, 'open')).toContainText(loosely('Booked or in theatre'));
  await expect(patientTable(page, 'closed')).toHaveCount(0);
  await expect(emptyLine(ts(page))).toHaveCount(0);
  await expectAttrs(
    row(page, 'TB-13'),
    { status: 'booked', date: '2026-12-22', theatre: 'T1', start: '10:30', end: '11:30', duration: '60', priority: 'elective', 'patient-key': p.uuid, flag: '', 'rebooked-from': '' },
    'TB-13',
  );
  for (const w of ['Theatre 1', 'Repair of inguinal hernia', 'TB-13', 'Surgeon Mock A', 'Booked']) await expect(row(page, 'TB-13')).toContainText(loosely(w));
  await expectActions(row(page, 'TB-13'), ['postpone', 'cancel', 'view'], 'TB-13');
  expect(writes(), 'nothing saved to the backend (rule 4)').toEqual([]);
});

test('18. Days and hours: Saturday elective refused closedDay and outsideHours, as an emergency accepted; Minor theatre edges; an emergency ending the next day', async ({ page }) => {
  const p = await madeUpPatient();
  await openChart(page, p);
  const f = await openBook(page);
  await fillBooking(f, { ...base, priority: 'elective', date: '2026-12-26', theatre: 'T1', start: '16:30', duration: '60' });
  await expectRefused(f, 'date', 'closedDay');
  await expectRefused(f, 'start', 'outsideHours');
  await pick(field(f, 'priority'), 'emergency');
  await expectAccepted(f);
  await fillBooking(f, { priority: 'elective', date: '2026-12-22', theatre: 'MT', duration: '30' });
  const mt: [string, boolean][] = [
    ['12:30', true],
    ['12:45', false],
    ['07:55', false],
    ['08:00', true],
  ];
  for (const [start, ok] of mt) {
    await typeInto(field(f, 'start'), start);
    if (ok) await expectAccepted(f);
    else await expectRefused(f, 'start', 'outsideHours');
  }
  await typeInto(field(f, 'start'), '12:30');
  await expect(endsAt(f)).toContainText(loosely('Ends at 13:00.'));
  await fillBooking(f, { priority: 'emergency', date: '2026-12-22', theatre: 'T2', start: '23:30', duration: '60' });
  await expect(endsAt(f)).toHaveAttribute('data-end', '2026-12-23T00:30');
  await expect(endsAt(f)).toContainText(loosely('Ends at 00:30 the next day.'));
  await expectAccepted(f);
});

test('18. Days and hours: with electiveDays [1,2,3,4,5,6], Saturday is not refused closedDay, and 26 Dec shows the theatres open', async ({ page }) => {
  const served = await withSettings(page, { electiveDays: [1, 2, 3, 4, 5, 6] });
  const p = await madeUpPatient();
  await openChart(page, p);
  const f = await openBook(page);
  await fillBooking(f, { ...base, priority: 'elective', date: '2026-12-26', theatre: 'T1', start: '16:30', duration: '60' });
  await expectRefused(f, 'start', 'outsideHours');
  await expect(fieldError(f, 'date'), `no closedDay (a served settings file held the module's: ${String(served())})`).toHaveCount(0);
  await typeInto(field(f, 'start'), '10:00');
  await expectAccepted(f);
  await page.goto(`${siteUrl}${listPath}`);
  await settled(page, 'list');
  await showDay(page, '2026-12-26');
  for (const t of ['T1', 'T2', 'MT']) {
    await expectAttrs(section(page, t), { closed: 'false', percent: '0' }, `${t} on Saturday`);
    await expect(section(page, t)).not.toContainText(/Closed for elective lists/);
  }
});

test('19. Not in the past: an emergency at 10:29 refused past; at 10:30 accepted (Theatre 2 free: TB-07 postponed)', async ({ page }) => {
  const p = await madeUpPatient();
  await openChart(page, p);
  const f = await openBook(page);
  await fillBooking(f, { ...base, priority: 'emergency', date: '2026-12-21', theatre: 'T2', start: '10:29', duration: '60' });
  await expectRefused(f, 'start', 'past');
  await typeInto(field(f, 'start'), '10:30');
  await expectAccepted(f);
});

test('20. Expected minutes: 14 and 721 refused outOfRange; 15 and 720 accepted ("Ends at 12:00."); "60.5" and "abc" refused; empty required', async ({ page }) => {
  const p = await madeUpPatient();
  await openChart(page, p);
  const f = await openBook(page);
  await fillBooking(f, { ...base, priority: 'emergency', date: '2026-12-22', theatre: 'T2', start: '00:00' });
  const cases: [string, string | null][] = [
    ['14', 'outOfRange'],
    ['721', 'outOfRange'],
    ['15', null],
    ['720', null],
    ['60.5', 'outOfRange'],
    ['abc', 'outOfRange'],
    ['', 'required'],
  ];
  for (const [d, reason] of cases) {
    await typeInto(field(f, 'duration'), d);
    if (reason) await expectRefused(f, 'duration', reason);
    else await expectAccepted(f);
    if (d === '720') {
      await expect(endsAt(f)).toHaveAttribute('data-end', '2026-12-22T12:00');
      await expect(endsAt(f)).toContainText(loosely('Ends at 12:00.'));
    }
  }
});

test('21. The same patient twice: an emergency TB-13 saved; Minor theatre 11:30 refused patientOverlap with TB-13; 12:00 accepted', async ({ page }) => {
  const p = await madeUpPatient();
  await openChart(page, p);
  await book(page, { ...base, priority: 'emergency', date: '2026-12-21', theatre: 'T2', start: '11:00', duration: '60' }, 'TB-13');
  const f = await openBook(page);
  await fillBooking(f, { ...base, priority: 'elective', date: '2026-12-21', theatre: 'MT', start: '11:30', duration: '30' });
  await expectConflicts(f, [['patientOverlap', 'TB-13']]);
  await expect(conflicts(f).first()).toContainText('TB-13');
  await expect(saveButton(f)).toBeDisabled();
  await typeInto(field(f, 'start'), '12:00');
  await expectAccepted(f);
  await expect(anyFieldError(f)).toHaveCount(0);
});

test('22. From the chart to the list: TB-13 in Theatre 1 on 22 Dec at 10:30 to 11:30 with the chart patient; Theatre 1 then 3 cases', async ({ page }) => {
  const p: Patient = await madeUpPatient();
  await openChart(page, p);
  await book17(page);
  await (await appMenuLink(page)).click();
  await expect(page).toHaveURL(new RegExp(`/openmrs/spa/${listPath}/?$`));
  await settled(page, 'list');
  await expectDay(page, '2026-12-21');
  await showDay(page, '2026-12-22');
  await expectIds(section(page, 'T1'), ['TB-10', 'TB-11', 'TB-13'], 'Theatre 1 on 22 Dec');
  await expectAttrs(row(page, 'TB-13'), { theatre: 'T1', start: '10:30', end: '11:30', status: 'booked', 'patient-key': p.uuid }, 'TB-13');
  await expect(row(page, 'TB-13')).toContainText(p.name);
  await expect(row(page, 'TB-13')).toContainText(p.identifier);
  await expectAttrs(section(page, 'T1'), { cases: '3' }, 'Theatre 1 on 22 Dec');
  await expect(sections(page)).toHaveCount(3);
});

test('23. The patient’s bookings in order (L2): TB-13, TB-14 postponed, rebooked as TB-15', async ({ page }) => {
  const p = await madeUpPatient();
  await openChart(page, p);
  await book(page, { ...base, priority: 'elective', date: '2026-12-23', theatre: 'T1', start: '08:00', duration: '60' }, 'TB-13');
  await book(page, { ...base, priority: 'elective', date: '2026-12-22', theatre: 'T2', start: '11:00', duration: '60' }, 'TB-14');
  await expectIds(patientTable(page, 'open'), ['TB-14', 'TB-13'], 'both open, 22 Dec first');
  const pp = await openPanel(page, 'TB-14', 'postpone');
  await pick(field(pp, 'reason'), REASON.notFit);
  await save(page, pp);
  await expectIds(patientTable(page, 'open'), ['TB-13'], 'Booked or in theatre');
  await expectIds(patientTable(page, 'closed'), ['TB-14'], 'Done, postponed or cancelled');
  await expect(patientTable(page, 'closed')).toContainText(loosely('Done, postponed or cancelled'));
  await expectAttrs(row(page, 'TB-14'), { status: 'postponed', reason: REASON.notFit }, 'TB-14');
  await expectActions(row(page, 'TB-14'), ['rebook', 'view'], 'TB-14');
  const rb = await openPanel(page, 'TB-14', 'rebook');
  await fillBooking(rb, { date: '2026-12-24', theatre: 'T2', start: '08:00' });
  await expectAccepted(rb);
  await save(page, rb);
  await expectIds(patientTable(page, 'open'), ['TB-13', 'TB-15'], 'Booked or in theatre');
  await expectIds(patientTable(page, 'closed'), ['TB-14'], 'Done, postponed or cancelled');
  await expectAttrs(row(page, 'TB-14'), { 'rebooked-as': 'TB-15' }, 'TB-14');
  await expect(row(page, 'TB-14')).toContainText(loosely('rebooked as TB-15'));
  await expectActions(row(page, 'TB-14'), ['view'], 'TB-14');
  await expectAttrs(row(page, 'TB-15'), { 'rebooked-from': 'TB-14', date: '2026-12-24', theatre: 'T2', start: '08:00' }, 'TB-15');
  await expect(row(page, 'TB-15')).toContainText(loosely('rebooked from TB-14'));
  await expect(actionIn(row(page, 'TB-13'), 'intoTheatre'), 'not today: no Into theatre').toHaveCount(0);
});
