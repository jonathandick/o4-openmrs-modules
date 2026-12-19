// Scenarios 9 to 15 and 24: the side panels of the theatre list (into theatre, out of theatre,
// postpone, cancel, view, rebook), what each change shows at once, and the mock kept across a
// reload and reset. Each test has a fresh browser context, the clock fixed at Monday 21 Dec 2026,
// 10:30 on the clinic's clock. Nothing is made in the backend.
import {
  ANAES,
  PROC,
  REASON,
  SURGEON,
  TODAY,
  actionIn,
  anyFieldError,
  backendWrites,
  closeButton,
  endsAt,
  expect,
  expectAccepted,
  expectActions,
  expectAttrs,
  expectDay,
  expectIds,
  expectRefused,
  expectSeedRow,
  field,
  fieldError,
  fillBooking,
  inputOf,
  loosely,
  openList,
  openPanel,
  panel,
  pick,
  resetButton,
  row,
  save,
  saveButton,
  section,
  settled,
  showDay,
  test,
  theUser,
  tick,
  typeInto,
  valueOf,
  viewField,
} from './support.ts';
import type { Locator, Page } from '@playwright/test';

/** Scenario 9: TB-03 into theatre at 10:30 with all three ticked. */
async function intoTheatreTB03(page: Page): Promise<void> {
  const p = await openPanel(page, 'TB-03', 'intoTheatre');
  for (const c of ['identity', 'siteMarked', 'anaesthesiaCheck']) await tick(field(p, c));
  await save(page, p);
}

/** The three sign-in checkboxes. */
const checks = (p: Locator): Locator[] => ['identity', 'siteMarked', 'anaesthesiaCheck'].map((c) => field(p, c));

test('9. Into theatre: starts as now, none ticked; Save off with one or two, on with three; TB-03 In theatre since 10:30; View shows the sign-in and the user', async ({ page }) => {
  await openList(page);
  const writes = backendWrites(page);
  const p = await openPanel(page, 'TB-03', 'intoTheatre');
  await expect(p).toContainText(loosely('Rehema Mockpatient'));
  await expect(await inputOf(field(p, 'inAt'))).toHaveAttribute('type', 'datetime-local');
  expect(await valueOf(field(p, 'inAt'))).toBe('2026-12-21T10:30');
  for (const c of checks(p)) await expect(await inputOf(c)).not.toBeChecked();
  for (const c of checks(p)) await expect(await inputOf(c)).toHaveAttribute('type', 'checkbox');
  await expect(p).toContainText(loosely('Patient has confirmed identity, site, procedure and consent'));
  await expect(p).toContainText(loosely('Site marked, or not applicable'));
  await expect(p).toContainText(loosely('Anaesthesia safety check done'));
  await expect(saveButton(p)).toBeDisabled();
  await expect(p).toContainText(loosely('Tick all three to continue.'));
  const [a, b, c] = checks(p) as [Locator, Locator, Locator];
  await tick(a);
  await expect(saveButton(p), 'one ticked').toBeDisabled();
  await tick(b);
  await expect(saveButton(p), 'two ticked').toBeDisabled();
  await tick(a, false);
  await tick(c);
  await expect(saveButton(p), 'two ticked, another pair').toBeDisabled();
  await tick(a);
  await expect(saveButton(p), 'all three').toBeEnabled();
  await save(page, p);
  await expectAttrs(row(page, 'TB-03'), { status: 'inTheatre', 'in-at': '2026-12-21T10:30', flag: '', 'flag-minutes': '' }, 'TB-03');
  await expect(row(page, 'TB-03')).toContainText(loosely('In theatre'));
  await expect(row(page, 'TB-03')).toContainText(loosely('since 10:30'));
  await expectActions(row(page, 'TB-03'), ['outOfTheatre', 'view'], 'TB-03');
  await expectAttrs(section(page, 'T1'), { cases: '4', 'booked-minutes': '360' }, 'Theatre 1');
  const v = await openPanel(page, 'TB-03', 'view');
  await expect(viewField(v, 'signIn')).toBeVisible();
  for (const w of ['Patient has confirmed identity, site, procedure and consent', 'Site marked, or not applicable', 'Anaesthesia safety check done']) {
    await expect(viewField(v, 'signIn')).toContainText(loosely(w));
  }
  await expect(viewField(v, 'in')).toContainText('10:30');
  await expect(viewField(v, 'in')).toContainText(await theUser());
  await expect(viewField(v, 'out')).toHaveCount(0);
  expect(writes(), 'nothing saved to the backend (rule 4)').toEqual([]);
});

test('10. Into theatre: times refused (R3); Save off while refused', async ({ page }) => {
  await openList(page);
  const p = await openPanel(page, 'TB-03', 'intoTheatre');
  for (const c of checks(p)) await tick(c);
  const cases: [string, string | null][] = [
    ['2026-12-20T23:59', 'beforeDay'],
    ['2026-12-21T00:00', null],
    ['2026-12-21T10:31', 'future'],
    ['2026-12-21T10:30', null],
  ];
  for (const [t, reason] of cases) {
    await typeInto(field(p, 'inAt'), t);
    if (reason) await expectRefused(p, 'inAt', reason);
    else {
      await expect(fieldError(p, 'inAt'), `${t} accepted`).toHaveCount(0);
      await expect(saveButton(p), `${t}: Save on`).toBeEnabled();
    }
  }
});

test('11. Out of theatre: 09:24 refused beforeIn, 09:25 accepted, 10:31 refused future; Done "in 09:25 · out 10:30", no flag, still 4 cases', async ({ page }) => {
  await openList(page);
  const p = await openPanel(page, 'TB-02', 'outOfTheatre');
  await expect(await inputOf(field(p, 'outAt'))).toHaveAttribute('type', 'datetime-local');
  expect(await valueOf(field(p, 'outAt')), 'starts as now').toBe('2026-12-21T10:30');
  await expect(saveButton(p), 'the note is optional').toBeEnabled();
  await typeInto(field(p, 'outAt'), '2026-12-21T09:24');
  await expectRefused(p, 'outAt', 'beforeIn');
  await typeInto(field(p, 'outAt'), '2026-12-21T09:25');
  await expect(fieldError(p, 'outAt')).toHaveCount(0);
  await expect(saveButton(p)).toBeEnabled();
  await typeInto(field(p, 'outAt'), '2026-12-21T10:31');
  await expectRefused(p, 'outAt', 'future');
  await typeInto(field(p, 'outAt'), '2026-12-21T10:30');
  await typeInto(field(p, 'note'), 'Perforated duodenal ulcer, oversewn.');
  await save(page, p);
  await expectAttrs(row(page, 'TB-02'), { status: 'done', 'in-at': '2026-12-21T09:25', 'out-at': '2026-12-21T10:30', flag: '', 'flag-minutes': '' }, 'TB-02');
  await expect(row(page, 'TB-02')).toContainText(/in\s*09:25[\s\S]*out\s*10:30/);
  await expect(row(page, 'TB-02')).not.toContainText(/over by/);
  await expectActions(row(page, 'TB-02'), ['view'], 'TB-02');
  await expectAttrs(section(page, 'T1'), { cases: '4', 'booked-minutes': '360', percent: '67' }, 'Theatre 1');
  const v = await openPanel(page, 'TB-02', 'view');
  await expect(viewField(v, 'out')).toContainText('10:30');
  await expect(viewField(v, 'out')).toContainText(await theUser());
  await expect(v).toContainText('Perforated duodenal ulcer, oversewn.');
});

test('12. Postpone, and "Other": no reason Save off; "Other" without a note refused; with a note saved; TB-06 Postponed, Rebook and View; Theatre 2 1 case, 0 %', async ({ page }) => {
  await openList(page);
  const p = await openPanel(page, 'TB-06', 'postpone');
  await expect(saveButton(p), 'no reason').toBeDisabled();
  const reasons = await field(p, 'reason').locator('input[type="radio"]').evaluateAll((is) => is.map((i) => (i as HTMLInputElement).value));
  expect(reasons, "the site's stopReasons").toEqual([REASON.didNotAttend, REASON.declined, REASON.notFit, '165386'.padEnd(36, 'A'), REASON.supplies, 'THEATRE-TIME-RAN-OUT', REASON.other]);
  await pick(field(p, 'reason'), REASON.other);
  await expectRefused(p, 'note', 'required');
  await typeInto(field(p, 'note'), '   ');
  await expectRefused(p, 'note', 'required');
  await typeInto(field(p, 'note'), 'Made-up: surgeon called to an emergency.');
  await expect(fieldError(p, 'note')).toHaveCount(0);
  await save(page, p);
  await expectAttrs(row(page, 'TB-06'), { status: 'postponed', reason: REASON.other, 'stopped-at': '2026-12-21T10:30', flag: '', 'flag-minutes': '', 'rebooked-as': '' }, 'TB-06');
  await expect(row(page, 'TB-06')).toContainText(loosely('Postponed'));
  await expect(row(page, 'TB-06')).toContainText(loosely('Other'));
  await expect(row(page, 'TB-06')).not.toContainText(/late by/);
  await expectActions(row(page, 'TB-06'), ['rebook', 'view'], 'TB-06');
  await expectAttrs(section(page, 'T2'), { cases: '1', 'booked-minutes': '0', percent: '0' }, 'Theatre 2');
});

test('13. Cancel: TB-09 with "Patient declined" and no note; Cancelled, View only; Minor theatre 0 cases, 0 %', async ({ page }) => {
  await openList(page);
  const p = await openPanel(page, 'TB-09', 'cancel');
  await expect(saveButton(p)).toContainText(loosely('Cancel booking'));
  await expect(closeButton(p)).toContainText(loosely('Close'));
  await expect(saveButton(p), 'no reason').toBeDisabled();
  await pick(field(p, 'reason'), REASON.declined);
  await expect(anyFieldError(p)).toHaveCount(0);
  await save(page, p);
  await expectAttrs(row(page, 'TB-09'), { status: 'cancelled', reason: REASON.declined, 'stopped-at': '2026-12-21T10:30' }, 'TB-09');
  await expect(row(page, 'TB-09')).toContainText(loosely('Cancelled'));
  await expect(row(page, 'TB-09')).toContainText(loosely('Patient declined'));
  await expectActions(row(page, 'TB-09'), ['view'], 'TB-09');
  await expectAttrs(section(page, 'MT'), { cases: '0', 'booked-minutes': '0', percent: '0' }, 'Minor theatre');
});

test('14. View on TB-07: everything item 10 shows of a postponed booking, and a Rebook button', async ({ page }) => {
  await openList(page);
  const v = await openPanel(page, 'TB-07', 'view');
  for (const f of ['patient', 'procedure', 'slot', 'team', 'booked', 'status', 'reason']) await expect(viewField(v, f), f).toBeVisible();
  for (const f of ['signIn', 'in', 'out', 'rebooked']) await expect(viewField(v, f), `no ${f}`).toHaveCount(0);
  const words = [
    'Faraji Mockpatient',
    'MOCK-2007',
    'Debridement of skin wound',
    'Theatre 2',
    'Mon 21 Dec 2026',
    '60 min',
    'Surgeon Mock C',
    '16 Dec 2026',
    'Clinician Mock A',
    'Postponed',
    '21 Dec 2026',
    '08:40',
    'Nurse Mock C',
    'Supplies not available',
    'No sterile major set until 14:00.',
  ];
  for (const w of words) await expect(v, w).toContainText(loosely(w));
  await expect(v).toContainText(/elective/i);
  await expect(v).toContainText(/general/i);
  await expect(viewField(v, 'slot')).toContainText(/10:00\s*[–-]\s*11:00/);
  await expect(viewField(v, 'booked')).toContainText('12:00');
  await expect(actionIn(v, 'rebook'), 'a Rebook button in the panel').toBeVisible();
  await expect(saveButton(v), 'read only: nothing to save').toHaveCount(0);
});

test('15. Rebook TB-07: the form filled from it, day, theatre and start empty; TB-13 on 22 Dec "rebooked from TB-07"; TB-07 "rebooked as TB-13", View only', async ({ page }) => {
  await openList(page);
  const p = await openPanel(page, 'TB-07', 'rebook');
  await expect(p).toContainText(loosely('Faraji Mockpatient'));
  expect(await valueOf(field(p, 'procedure'))).toBe(PROC.debridement);
  await expect(field(p, 'priority').locator('input[value="elective"]')).toBeChecked();
  expect(await valueOf(field(p, 'duration'))).toBe('60');
  expect(await valueOf(field(p, 'surgeon'))).toBe(SURGEON.C);
  expect(await valueOf(field(p, 'anaesthesia'))).toBe(ANAES.general);
  for (const f of ['date', 'theatre', 'start']) {
    expect(await valueOf(field(p, f)), `${f} empty`).toBe('');
    await expectRefused(p, f, 'required');
  }
  await fillBooking(p, { date: '2026-12-22', theatre: 'T2', start: '10:00' });
  await expect(endsAt(p)).toHaveAttribute('data-end', '2026-12-22T11:00');
  await expect(endsAt(p)).toContainText(loosely('Ends at 11:00.'));
  await expectAccepted(p);
  await save(page, p);
  await expectAttrs(row(page, 'TB-07'), { status: 'postponed', 'rebooked-as': 'TB-13' }, 'TB-07');
  await expect(row(page, 'TB-07')).toContainText(loosely('rebooked as TB-13'));
  await expectActions(row(page, 'TB-07'), ['view'], 'TB-07');
  await showDay(page, '2026-12-22');
  await expectIds(section(page, 'T2'), ['TB-13'], 'Theatre 2 on 22 Dec');
  await expectAttrs(
    row(page, 'TB-13'),
    { status: 'booked', 'rebooked-from': 'TB-07', 'rebooked-as': '', date: '2026-12-22', theatre: 'T2', start: '10:00', end: '11:00', duration: '60', priority: 'elective', 'patient-key': 'MOCK-2007' },
    'TB-13',
  );
  await expect(row(page, 'TB-13')).toContainText(loosely('rebooked from TB-07'));
  await expect(row(page, 'TB-13')).toContainText(loosely('Faraji Mockpatient'));
  const v = await openPanel(page, 'TB-13', 'view');
  await expect(viewField(v, 'rebooked')).toContainText(loosely('Rebooked from TB-07'));
});

test('24. Kept, and reset: after scenario 9, a reload keeps TB-03 In theatre; "Reset mocked list" puts the starting list back and closes the panel', async ({ page }) => {
  await openList(page);
  await intoTheatreTB03(page);
  await expectAttrs(row(page, 'TB-03'), { status: 'inTheatre' }, 'TB-03 before the reload');
  await page.reload();
  await settled(page, 'list');
  await expectDay(page, TODAY);
  await expectAttrs(row(page, 'TB-03'), { status: 'inTheatre', 'in-at': '2026-12-21T10:30' }, 'TB-03 after the reload');
  await openPanel(page, 'TB-01', 'view');
  await resetButton(page).click();
  await expect(panel(page), 'the panel closed').toHaveCount(0);
  await expect(page.locator('[role="dialog"], [role="alertdialog"]').filter({ visible: true })).toHaveCount(0);
  await expectAttrs(row(page, 'TB-03'), { status: 'booked', 'in-at': '' }, 'TB-03 after the reset');
  await expectIds(section(page, 'T1'), ['TB-01', 'TB-02', 'TB-03', 'TB-04'], 'Theatre 1');
  await expectIds(section(page, 'T2'), ['TB-05', 'TB-06', 'TB-07', 'TB-08'], 'Theatre 2');
  await expectIds(section(page, 'MT'), ['TB-09'], 'Minor theatre');
  for (const id of ['TB-01', 'TB-02', 'TB-03', 'TB-04', 'TB-05', 'TB-06', 'TB-07', 'TB-08', 'TB-09']) await expectSeedRow(page, id);
  await page.reload();
  await settled(page, 'list');
  await expectAttrs(row(page, 'TB-03'), { status: 'booked' }, 'TB-03 after the reset and a reload');
});
