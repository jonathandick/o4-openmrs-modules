// Scenarios 1, 2, 3, 7, 8, 9, 11, 13, 14 and 17: the entry, and what the page shows from
// enrolments and records made through the REST API before it is opened. Each makes its own made-up
// patient (and, for "a record", a made-up clinician whose person is also a made-up patient) and
// voids them after. The browser's clock is fixed at Friday 18 Dec 2026 10:00.
import {
  ECOG_WORDS,
  addDeferred,
  addGiven,
  addPlan,
  addVitals,
  anyAction,
  anyCard,
  backend,
  chartEntry,
  ciel,
  clockAt,
  completed,
  courseLine,
  cycleRows,
  diagnosisCard,
  ecogCard,
  enrol,
  expect,
  expectActions,
  expectAttrs,
  logIn,
  loosely,
  madeUpClinician,
  madeUpPatient,
  markDead,
  nextLine,
  notEnrolled,
  onc,
  open,
  planLine,
  ready,
  rowsOf,
  savedEnrolment,
  scenario7,
  scenario8,
  settled,
  siteUrl,
  statesOf,
  statusCard,
  test,
  voidEnrolment,
  voidMadeUp,
} from './support.ts';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

/** The page says the patient is not in the programme, and shows and offers nothing else (E1). */
async function expectNotEnrolled(page: Page): Promise<void> {
  await settled(page);
  await expect(onc(page)).toHaveAttribute('data-state', 'not-enrolled');
  await expect(notEnrolled(page)).toBeVisible();
  await expect(notEnrolled(page)).toContainText(loosely('not in the oncology programme'));
  await expect(anyCard(page), 'no card').toHaveCount(0);
  await expect(anyAction(page), 'no action').toHaveCount(0);
}

test('1. The entry is there', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await clockAt(page);
  await page.goto(`${siteUrl}patient/${p.uuid}/chart`);
  await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
  await chartEntry(page).click();
  await expect(page).toHaveURL(new RegExp(`/patient/${p.uuid}/chart/oncology-status/?$`));
  await settled(page);
});

test('2. Not in the programme', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  await expectNotEnrolled(page);

  // Enrolled, the page is the page; the enrolment voided, it says so again.
  const e = await enrol(api, p);
  await page.reload();
  await ready(page);
  await expect(notEnrolled(page)).toHaveCount(0);
  await voidEnrolment(api, e);
  await page.reload();
  await expectNotEnrolled(page);
});

test('3. Nothing recorded yet', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p, { state: null });
  await open(page, p);
  await ready(page);

  await expectAttrs(statusCard(page), { status: 'notRecorded', since: '', 'worked-out': '', days: '', recorded: 'none', enrolled: '2026-10-01' }, 'status');
  await expect(statusCard(page)).toContainText(loosely('Status not recorded'));
  await expect(statusCard(page)).toContainText(loosely('Oncology programme, enrolled 1 Oct 2026'));
  await expectAttrs(diagnosisCard(page), { diagnosis: '', diagnosed: '', stage: '' }, 'diagnosis');
  await expect(diagnosisCard(page)).toContainText(loosely('Diagnosis not recorded'));
  await expect(planLine(page), 'no plan').toHaveCount(0);
  await expect(courseLine(page), 'no course').toHaveCount(0);
  await expect(nextLine(page), 'no next cycle').toHaveCount(0);
  await expect(cycleRows(page), 'no cycle').toHaveCount(0);
  await expect(onc(page)).toContainText(loosely('No treatment plan'));
  await expectAttrs(ecogCard(page), { grade: '', date: '' }, 'performance');
  await expect(ecogCard(page)).toContainText(loosely('Performance status not recorded'));
  await expect(completed(page)).toHaveCount(0);
  await expectActions(page, ['status', 'diagnosis', 'plan']);
});

test('7. Mid-course', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const by = await madeUpClinician(api);
  await enrol(api, p);
  await scenario7(api, p, by);
  await open(page, p);
  await ready(page);

  await expectAttrs(planLine(page), { name: 'Made-up plan A', intent: 'curative', cycles: '6', length: '21', day: '2026-10-01' }, 'plan');
  await expect(planLine(page)).toContainText(loosely('Made-up plan A'));
  await expect(planLine(page)).toContainText(loosely('6 cycles, every 21 days'));
  await expectAttrs(courseLine(page), { given: '4', planned: '6', last: '2026-12-10', complete: 'false' }, 'course');
  await expect(onc(page)).toContainText(loosely('Cycle 4 of 6'));
  await expect(onc(page)).toContainText(loosely('last cycle 10 Dec 2026'));
  await expectAttrs(nextLine(page), { number: '5', due: '2026-12-31', 'due-state': 'notYetDue', 'days-late': '', deferred: '' }, 'next cycle');
  await expect(nextLine(page)).toContainText(loosely('Cycle 5 due Thursday 31 Dec 2026'));
  await expect(nextLine(page)).toContainText(loosely('in 13 days'));

  // The table: the five records in order, numbered 1, 2, 3, –, 4, each by the clinician's name alone.
  const row = (number: string, day: string, outcome: string, x: Partial<Record<'reason' | 'newDate' | 'ecog', string>> = {}) => ({
    number,
    day,
    outcome,
    reason: x.reason ?? '',
    newDate: x.newDate ?? '',
    ecog: x.ecog ?? '',
    by: by.name,
  });
  expect(await rowsOf(page)).toEqual([
    row('1', '2026-10-01', 'given'),
    row('2', '2026-10-22', 'given'),
    row('3', '2026-11-12', 'given'),
    row('', '2026-12-03', 'deferred', { reason: ciel(133069), newDate: '2026-12-10' }),
    row('4', '2026-12-10', 'given', { ecog: '1' }),
  ]);
  for (let i = 0; i < 5; i += 1) {
    await expect(cycleRows(page).nth(i)).toContainText(by.name);
    await expect(cycleRows(page).nth(i), 'the name alone, not starting with an identifier').not.toContainText(by.identifier);
  }

  // The performance card: grade 2 at Vitals on 15 Dec, after grade 1 with the cycle of 10 Dec.
  await expectAttrs(ecogCard(page), { grade: '2', date: '2026-12-15' }, 'performance');
  await expect(ecogCard(page)).toContainText(loosely('ECOG 2'));
  await expect(ecogCard(page)).toContainText(loosely('15 Dec 2026'));
  await expect(ecogCard(page)).toContainText(loosely('3 days ago'));
  await expect(ecogCard(page)).toContainText(loosely(ECOG_WORDS[2]!));

  await expectAttrs(statusCard(page), { status: 'onTreatment', since: '2026-10-01', 'worked-out': '', days: '', recorded: 'onTreatment' }, 'status');
  await expect(statusCard(page)).toContainText(loosely('On treatment'));
  await expect(statusCard(page)).toContainText(loosely('since 1 Oct 2026'));
  await expectActions(page, ['status', 'diagnosis', 'plan', 'cycle']);
  await expect(onc(page), 'the sentence under the cards').toContainText(
    loosely('A cycle is due on its due date and overdue more than 3 days after it.'),
  );
});

test.describe('8. Due and overdue', () => {
  test('the last given on 23 Nov: cycle 4 due 14 Dec, overdue, 4 days', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    const by = await madeUpClinician(api);
    await enrol(api, p);
    await scenario8(api, p, by);
    await open(page, p);
    await ready(page);
    await expectAttrs(courseLine(page), { given: '3', planned: '6', last: '2026-11-23', complete: 'false' }, 'course');
    await expectAttrs(nextLine(page), { number: '4', due: '2026-12-14', 'due-state': 'overdue', 'days-late': '4', deferred: '' }, 'next cycle');
    await expect(nextLine(page)).toContainText(loosely('Cycle 4 due Monday 14 Dec 2026'));
    await expect(nextLine(page)).toContainText(/Overdue/);
    await expect(nextLine(page)).toContainText(loosely('4 days'));
    await expect(statusCard(page), 'not lost to follow-up').toHaveAttribute('data-status', 'onTreatment');
  });
  test('the last given on 24 Nov: cycle 4 due 15 Dec, due', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    const by = await madeUpClinician(api);
    await enrol(api, p);
    await scenario8(api, p, by, '2026-11-24');
    await open(page, p);
    await ready(page);
    await expectAttrs(nextLine(page), { number: '4', due: '2026-12-15', 'due-state': 'due', 'days-late': '', deferred: '' }, 'next cycle');
    await expect(nextLine(page)).toContainText(loosely('Cycle 4 due Tuesday 15 Dec 2026'));
    await expect(nextLine(page)).toContainText(/\bDue\b/);
    await expect(nextLine(page)).not.toContainText(/Overdue/);
  });
});

test('9. A deferral sets the due date', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const by = await madeUpClinician(api);
  await enrol(api, p);
  await scenario8(api, p, by);
  await addDeferred(api, p, by, '2026-12-15', ciel(1754), '2026-12-21');
  await open(page, p);
  await ready(page);
  await expectAttrs(nextLine(page), { number: '4', due: '2026-12-21', 'due-state': 'notYetDue', 'days-late': '', deferred: '2026-12-15' }, 'next cycle');
  await expect(nextLine(page)).toContainText(loosely('Cycle 4 due Monday 21 Dec 2026'));
  await expect(onc(page)).toContainText(loosely('Deferred on 15 Dec 2026: Medications unavailable'));
  const rows = await rowsOf(page);
  expect(rows.map((r) => r.number)).toEqual(['1', '2', '3', '']);
  expect(rows[3]).toMatchObject({ day: '2026-12-15', outcome: 'deferred', reason: ciel(1754), newDate: '2026-12-21' });
});

test('11. All cycles given', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const by = await madeUpClinician(api);
  await enrol(api, p);
  await addPlan(api, p, by, '2026-10-01', { cycles: 3 });
  for (const d of ['2026-10-01', '2026-10-22', '2026-11-12']) await addGiven(api, p, by, d);
  await open(page, p);
  await ready(page);
  await expectAttrs(courseLine(page), { given: '3', planned: '3', last: '2026-11-12', complete: 'true' }, 'course');
  await expect(onc(page)).toContainText(loosely('Cycle 3 of 3'));
  await expect(onc(page)).toContainText(loosely('All 3 cycles given'));
  await expect(nextLine(page), 'no next cycle and no due date').toHaveCount(0);
  await expectActions(page, ['status', 'diagnosis', 'plan']);
});

test('13. Lost to follow-up by L1', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const by = await madeUpClinician(api);
  const e = await enrol(api, p);
  await addPlan(api, p, by, '2026-10-01');
  await addGiven(api, p, by, '2026-10-01');
  await addGiven(api, p, by, '2026-10-15');
  await open(page, p);
  await ready(page);
  await expectAttrs(statusCard(page), { status: 'lostToFollowUp', 'worked-out': 'L1', days: '43', recorded: 'onTreatment', enrolled: '2026-10-01' }, 'status');
  await expect(statusCard(page)).toContainText(loosely('Lost to follow-up'));
  await expect(statusCard(page)).toContainText(loosely('Worked out, not recorded'));
  await expect(statusCard(page)).toContainText(loosely('Cycle 3 was due 5 Nov 2026, 43 days ago'));
  await expect(statusCard(page)).toContainText(loosely('Recorded: On treatment since 1 Oct 2026'));
  await expectAttrs(nextLine(page), { number: '3', due: '2026-11-05', 'due-state': 'overdue', 'days-late': '43', deferred: '' }, 'next cycle');
  await expect(nextLine(page)).toContainText(/Overdue/);
  await expect(nextLine(page)).toContainText(loosely('43 days'));
  expect(statesOf(await savedEnrolment(api, e)), 'no new programme state saved').toEqual([['onTreatment', '2026-10-01', null]]);
});

test.describe('14. Lost to follow-up by L2', () => {
  test('the last contact 20 Jun (181 days): lost, worked out', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    const by = await madeUpClinician(api);
    const e = await enrol(api, p, { enrolled: '2026-01-01', state: 'followUp', from: '2026-06-01' });
    await addVitals(api, p, by, '2026-06-20T10:00');
    await open(page, p);
    await ready(page);
    await expectAttrs(statusCard(page), { status: 'lostToFollowUp', 'worked-out': 'L2', days: '181', recorded: 'followUp', enrolled: '2026-01-01' }, 'status');
    await expect(statusCard(page)).toContainText(loosely('Worked out, not recorded'));
    await expect(statusCard(page)).toContainText(loosely('No visit since 20 Jun 2026, 181 days ago'));
    await expect(statusCard(page)).toContainText(loosely('Recorded: In follow-up since 1 Jun 2026'));
    expect(statesOf(await savedEnrolment(api, e)), 'no new programme state saved').toEqual([['followUp', '2026-06-01', null]]);
  });
  test('the last contact 21 Jun (180 days): In follow-up', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    const by = await madeUpClinician(api);
    await enrol(api, p, { enrolled: '2026-01-01', state: 'followUp', from: '2026-06-01' });
    await addVitals(api, p, by, '2026-06-21T10:00');
    await open(page, p);
    await ready(page);
    await expectAttrs(statusCard(page), { status: 'followUp', since: '2026-06-01', 'worked-out': '', days: '', recorded: 'followUp' }, 'status');
    await expect(statusCard(page)).toContainText(loosely('In follow-up'));
    await expect(statusCard(page)).toContainText(loosely('since 1 Jun 2026'));
    await expect(statusCard(page)).not.toContainText(loosely('Worked out'));
  });
});

test('17. The person marked dead elsewhere', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const by = await madeUpClinician(api);
  await enrol(api, p);
  // A plan with no cycle given, so that Record a cycle would be offered but for the death.
  await addPlan(api, p, by, '2026-12-10');
  await markDead(api, p, '2026-12-12');
  await open(page, p);
  await ready(page);
  await expectAttrs(statusCard(page), { status: 'died', since: '2026-12-12', 'worked-out': '', recorded: 'onTreatment' }, 'status');
  await expect(statusCard(page)).toContainText(/Died/);
  await expect(statusCard(page)).toContainText(loosely('12 Dec 2026'));
  await expect(completed(page), 'the enrolment is not completed').toHaveCount(0);
  await expect(nextLine(page), 'no next cycle while Died is shown (T8)').toHaveCount(0);
  await expectActions(page, ['status']);
});
