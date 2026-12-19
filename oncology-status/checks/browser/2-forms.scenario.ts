// Scenarios 4, 5, 6, 10, 12, 15 and 16: the four side-panel forms, what each refuses, what each
// saves in the backend, and what the page then reads. Each makes its own made-up patient (and,
// for "a record", a made-up clinician whose person is also a made-up patient) and voids them
// after. The browser's clock is fixed at Friday 18 Dec 2026 10:00 (10:05 for scenario 4's second
// diagnosis).
import {
  ECOG_WORDS,
  GRADE_WORDS,
  STATUS_WORDS,
  addPlan,
  adminName,
  anyAction,
  backend,
  c,
  cancel,
  ciel,
  clockAt,
  completed,
  courseLine,
  cycleNumber,
  cycleRows,
  diagnosisCard,
  ecogCard,
  enrol,
  expect,
  expectActions,
  expectAttrs,
  expectDate,
  expectNotRefused,
  expectRefused,
  field,
  logIn,
  loosely,
  madeUpClinician,
  madeUpPatient,
  newRecord,
  nextLine,
  noProvider,
  obsList,
  observations,
  offered,
  onc,
  open,
  openForm,
  pick,
  planLine,
  ready,
  recordedBy,
  replaces,
  rowsOf,
  save,
  savedEnrolment,
  savedPerson,
  savedRecords,
  scenario7,
  scenario8,
  statesOf,
  statusCard,
  test,
  today,
  typeDate,
  typeInto,
  voidMadeUp,
  type Patient,
} from './support.ts';
import type { Locator, Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

const cervix = ciel(116023);
const burkitt = ciel(146825);

/** The forms that save an encounter name the logged-in user and do not say they have no provider. */
async function expectRecordedByAdmin(f: Locator): Promise<void> {
  await expect(recordedBy(f)).toContainText(adminName);
  await expect(noProvider(f)).toHaveCount(0);
}

test('4. Set diagnosis', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p);
  await open(page, p);
  await ready(page);
  const k = c();
  const note = 'Made-up: IIB on examination';

  let f = await openForm(page, 'diagnosis');
  await expectRecordedByAdmin(f);
  await pick(field(f, 'diagnosis'), cervix, 'Malignant neoplasm of cervix uteri');
  await typeDate(field(f, 'diagnosed'), '2026-09-02');
  await pick(field(f, 'stage'), 'II', /^(Stage )?II$/);
  await typeInto(field(f, 'note'), note);
  await save(page, f);

  const first = await newRecord(api, p, [], '2026-12-18T10:00');
  expect(observations(first), 'exactly these observations').toEqual(
    obsList([k.diagnosis, cervix], [k.diagnosisDate, '2026-09-02'], [k.stage, k.stageII], [k.note, note]),
  );
  await expectAttrs(diagnosisCard(page), { diagnosis: cervix, diagnosed: '2026-09-02', stage: 'II' }, 'diagnosis');
  await expect(diagnosisCard(page)).toContainText(loosely('Malignant neoplasm of cervix uteri'));
  await expect(diagnosisCard(page)).toContainText(loosely('Stage II'));
  await expect(diagnosisCard(page)).toContainText(loosely('diagnosed 2 Sep 2026'));
  await expect(diagnosisCard(page)).toContainText(note);

  // A date of diagnosis in the future is refused; a second diagnosis, with no stage, replaces the first.
  f = await openForm(page, 'diagnosis');
  await pick(field(f, 'diagnosis'), burkitt, "Burkitt's lymphoma");
  await typeDate(field(f, 'diagnosed'), '2026-12-19');
  await expectRefused(f, 'diagnosed', 'future');
  await typeDate(field(f, 'diagnosed'), '2026-12-01');
  await expectNotRefused(f, 'diagnosed');
  await clockAt(page, today, '10:05');
  await save(page, f);

  const second = await newRecord(api, p, [first], '2026-12-18T10:05');
  expect(observations(second), 'the diagnosis and its date, no stage, no note').toEqual(obsList([k.diagnosis, burkitt], [k.diagnosisDate, '2026-12-01']));
  await expectAttrs(diagnosisCard(page), { diagnosis: burkitt, diagnosed: '2026-12-01', stage: '' }, 'diagnosis');
  await expect(diagnosisCard(page)).toContainText(loosely('Stage not recorded'));
  await expect(diagnosisCard(page)).not.toContainText('Malignant neoplasm of cervix uteri');
});

/** Sets a plan through the page: name, intent, cycles and length; the start date left as it starts, today. */
async function setPlan(page: Page, name: string, intent: 'curative' | 'palliative', cycles: string, length: string): Promise<Locator> {
  const f = await openForm(page, 'plan');
  await typeInto(field(f, 'name'), name);
  await pick(field(f, 'intent'), intent, intent === 'curative' ? 'Curative' : 'Palliative');
  await typeInto(field(f, 'cycles'), cycles);
  await typeInto(field(f, 'length'), length);
  return f;
}

/** The page with a plan set today and no cycle given (scenarios 5 and 12). */
async function expectFreshPlan(page: Page, x: { name: string; intent: string; cycles: string; length: string }): Promise<void> {
  await expectAttrs(planLine(page), { ...x, day: today }, 'plan');
  await expectAttrs(courseLine(page), { given: '0', planned: x.cycles, last: '', complete: 'false' }, 'course');
  await expectAttrs(nextLine(page), { number: '1', due: '', 'due-state': '', 'days-late': '', deferred: '' }, 'next cycle');
  await expect(onc(page)).toContainText(loosely('No cycle given yet'));
  await expect(onc(page)).toContainText(loosely('Cycle 1 not yet given'));
  await expect(cycleRows(page), 'no cycle listed').toHaveCount(0);
  await expect(onc(page).locator('[data-onc-action="cycle"]'), 'Record a cycle offered').toHaveCount(1);
}

test('5. Set plan; cycle 1 not yet given', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p);
  await open(page, p);
  await ready(page);
  const k = c();

  const f = await openForm(page, 'plan');
  await expectRecordedByAdmin(f);
  await expect(replaces(f), 'no plan to replace').toHaveCount(0);
  await expectDate(field(f, 'date'), today);
  await typeInto(field(f, 'name'), 'Made-up plan A');
  await pick(field(f, 'intent'), 'curative', 'Curative');
  for (const n of ['0', '31']) {
    await typeInto(field(f, 'cycles'), n);
    await expectRefused(f, 'cycles', 'range');
  }
  await typeInto(field(f, 'cycles'), '6');
  await expectNotRefused(f, 'cycles');
  for (const n of ['6', '91']) {
    await typeInto(field(f, 'length'), n);
    await expectRefused(f, 'length', 'range');
  }
  await typeInto(field(f, 'length'), '21');
  await expectNotRefused(f, 'length');
  await save(page, f);

  const e = await newRecord(api, p, [], '2026-12-18T10:00');
  expect(observations(e), 'exactly these observations').toEqual(
    obsList([k.planName, 'Made-up plan A'], [k.intent, k.curative], [k.plannedCycles, 6], [k.cycleLength, 21]),
  );
  await expectFreshPlan(page, { name: 'Made-up plan A', intent: 'curative', cycles: '6', length: '21' });
  await expect(planLine(page)).toContainText(loosely('Made-up plan A'));
  await expect(planLine(page)).toContainText(/Curative/);
  await expect(planLine(page)).toContainText(loosely('6 cycles, every 21 days'));
  await expect(planLine(page)).toContainText(loosely('from 18 Dec 2026'));
});

test('6. Record a cycle given', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p);
  await open(page, p);
  await ready(page);
  const k = c();

  // Scenario 5's plan, set through the page.
  await save(page, await setPlan(page, 'Made-up plan A', 'curative', '6', '21'));
  const before = await savedRecords(api, p);

  const f = await openForm(page, 'cycle');
  await expectRecordedByAdmin(f);
  await expect(cycleNumber(f)).toContainText('1');
  await expect(f).toContainText(loosely('Cycle 1 of 6'));
  await pick(field(f, 'outcome'), 'given', 'Given');
  await expectDate(field(f, 'date'), today);
  expect(await offered(field(f, 'ecog'), GRADE_WORDS), 'ECOG offered as grades 0 to 4').toEqual(['0', '1', '2', '3', '4']);
  await pick(field(f, 'ecog'), '1', GRADE_WORDS['1']);
  await save(page, f);

  const e = await newRecord(api, p, before, '2026-12-18T10:00');
  expect(observations(e), 'exactly these observations').toEqual(obsList([k.cycleGiven, k.yes], [k.ecog, 1]));
  await expectAttrs(courseLine(page), { given: '1', planned: '6', last: today, complete: 'false' }, 'course');
  await expect(onc(page)).toContainText(loosely('Cycle 1 of 6'));
  await expect(onc(page)).toContainText(loosely('last cycle 18 Dec 2026'));
  await expectAttrs(nextLine(page), { number: '2', due: '2027-01-08', 'due-state': 'notYetDue', 'days-late': '', deferred: '' }, 'next cycle');
  await expect(nextLine(page)).toContainText(loosely('Cycle 2 due Friday 8 Jan 2027'));
  const rows = await rowsOf(page);
  expect(rows).toEqual([{ number: '1', day: today, outcome: 'given', reason: '', newDate: '', ecog: '1', by: adminName }]);
  await expectAttrs(ecogCard(page), { grade: '1', date: today }, 'performance');
  await expect(ecogCard(page)).toContainText(loosely('ECOG 1'));
  await expect(ecogCard(page)).toContainText(loosely(ECOG_WORDS[1]!));
});

test('10. Recording a cycle: answers refused', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const by = await madeUpClinician(api);
  await enrol(api, p);
  await scenario8(api, p, by);
  await open(page, p);
  await ready(page);
  const k = c();
  const note = 'Made-up: patient travelling';
  const before = await savedRecords(api, p);

  let f = await openForm(page, 'cycle');
  await expect(cycleNumber(f)).toContainText('4');
  await pick(field(f, 'outcome'), 'deferred', 'Deferred');
  await expectDate(field(f, 'date'), today);
  await pick(field(f, 'reason'), k.otherReason, 'Other');
  await typeDate(field(f, 'newDate'), '2026-12-15');
  await expectRefused(f, 'newDate', 'notAfter');
  await expectRefused(f, 'note', 'required');

  await typeDate(field(f, 'newDate'), '2026-12-22');
  await expectNotRefused(f, 'newDate');
  await typeInto(field(f, 'note'), note);
  await expectNotRefused(f, 'note');
  await save(page, f);

  const e = await newRecord(api, p, before, '2026-12-18T10:00');
  expect(observations(e), 'exactly these observations').toEqual(
    obsList([k.cycleGiven, k.no], [k.deferralReason, k.otherReason], [k.newDate, '2026-12-22'], [k.note, note]),
  );
  await expectAttrs(nextLine(page), { number: '4', due: '2026-12-22', 'due-state': 'notYetDue', 'days-late': '', deferred: today }, 'next cycle');
  await expect(nextLine(page)).toContainText(loosely('Cycle 4 due Tuesday 22 Dec 2026'));

  // The date: in the future, before the plan, and (Given) not after the last cycle.
  f = await openForm(page, 'cycle');
  await pick(field(f, 'outcome'), 'given', 'Given');
  await typeDate(field(f, 'date'), '2026-12-19');
  await expectRefused(f, 'date', 'future');
  await typeDate(field(f, 'date'), '2026-09-30');
  await expectRefused(f, 'date', 'beforePlan');
  await typeDate(field(f, 'date'), '2026-11-23');
  await expectRefused(f, 'date', 'beforeLast');
  await cancel(page, f);
  expect(await savedRecords(api, p), 'nothing more saved').toHaveLength(before.length + 1);
});

test('12. A new plan restarts the count', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const by = await madeUpClinician(api);
  await enrol(api, p);
  await scenario7(api, p, by);
  await open(page, p);
  await ready(page);
  const k = c();
  const before = await savedRecords(api, p);

  const f = await setPlan(page, 'Made-up plan B', 'palliative', '4', '28');
  await expect(replaces(f)).toBeVisible();
  await expect(replaces(f)).toContainText('Made-up plan A');
  await expect(replaces(f)).toContainText(loosely('4 of 6 cycles given'));
  await typeDate(field(f, 'date'), '2026-09-30');
  await expectRefused(f, 'date', 'beforeCurrent');
  await typeDate(field(f, 'date'), today);
  await expectNotRefused(f, 'date');
  await save(page, f);

  const e = await newRecord(api, p, before, '2026-12-18T10:00');
  expect(observations(e), 'exactly these observations').toEqual(
    obsList([k.planName, 'Made-up plan B'], [k.intent, k.palliative], [k.plannedCycles, 4], [k.cycleLength, 28]),
  );
  await expectFreshPlan(page, { name: 'Made-up plan B', intent: 'palliative', cycles: '4', length: '28' });
});

/** A patient On treatment from 1 Oct with a plan record of 10 Dec and no cycle given: the next cycle shown, Record a cycle offered. */
async function onTreatmentWithPlan(page: Page): Promise<{ p: Patient; e: string }> {
  const api = await backend();
  const p = await madeUpPatient(api);
  const by = await madeUpClinician(api);
  const e = await enrol(api, p);
  await addPlan(api, p, by, '2026-12-10');
  await open(page, p);
  await ready(page);
  await expect(nextLine(page)).toHaveCount(1);
  await expectActions(page, ['status', 'diagnosis', 'plan', 'cycle']);
  return { p, e };
}

test('15. Change status', async ({ page }) => {
  const api = await backend();
  const { e } = await onTreatmentWithPlan(page);

  let f = await openForm(page, 'status');
  await expect(f, 'repeats the recorded status').toContainText(/On treatment/);
  await expect(f, 'and its date').toContainText(loosely('1 Oct 2026'));
  expect(await offered(field(f, 'status'), STATUS_WORDS), 'the four statuses that are not the recorded one').toEqual(['died', 'followUp', 'lostToFollowUp', 'palliativeCare']);
  await pick(field(f, 'status'), 'followUp', 'In follow-up');
  await expectDate(field(f, 'date'), today);
  await save(page, f);

  expect(statesOf(await savedEnrolment(api, e)), 'On treatment ended today, In follow-up from today').toEqual([
    ['onTreatment', '2026-10-01', today],
    ['followUp', today, null],
  ]);
  expect((await savedEnrolment(api, e)).dateCompleted, 'the enrolment stays open').toBeNull();
  await expectAttrs(statusCard(page), { status: 'followUp', since: today, 'worked-out': '', recorded: 'followUp' }, 'status');
  await expect(statusCard(page)).toContainText(loosely('In follow-up'));
  await expect(statusCard(page)).toContainText(loosely('since 18 Dec 2026'));
  await expect(planLine(page), 'the plan is still shown').toHaveCount(1);
  await expect(nextLine(page), 'the next cycle is not shown (T8)').toHaveCount(0);
  await expectActions(page, ['status', 'diagnosis', 'plan']);

  f = await openForm(page, 'status');
  expect(await offered(field(f, 'status'), STATUS_WORDS), 'In follow-up not offered').toEqual(['died', 'lostToFollowUp', 'onTreatment', 'palliativeCare']);
  await pick(field(f, 'status'), 'palliativeCare', 'Palliative care');
  await typeDate(field(f, 'date'), '2026-11-30');
  await expectRefused(f, 'date', 'beforeCurrent');
  await typeDate(field(f, 'date'), '2026-12-19');
  await expectRefused(f, 'date', 'future');
  await cancel(page, f);
  expect(statesOf(await savedEnrolment(api, e)), 'nothing more saved').toHaveLength(2);
});

test('16. Died', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const by = await madeUpClinician(api);
  const e = await enrol(api, p);
  await scenario7(api, p, by);
  await open(page, p);
  await ready(page);

  const f = await openForm(page, 'status');
  await pick(field(f, 'status'), 'died', 'Died');
  await expect(f, 'the date labelled for Died').toContainText(loosely('Date of death'));
  await expect(f, 'says Died does not mark the patient deceased').toContainText(loosely("does not mark the patient deceased"));
  await expect(f).toContainText(loosely('Mark patient deceased'));
  await typeDate(field(f, 'date'), '2026-12-14');
  await expectNotRefused(f, 'date');
  await save(page, f);

  const saved = await savedEnrolment(api, e);
  expect(saved.dateCompleted?.slice(0, 10), 'the enrolment completed on 14 Dec').toBe('2026-12-14');
  const states = statesOf(saved);
  expect(states[states.length - 1]?.slice(0, 2), 'Died from 14 Dec').toEqual(['died', '2026-12-14']);
  expect((await savedPerson(api, p)).dead, 'the person is not marked dead').toBe(false);

  await expectAttrs(completed(page), { date: '2026-12-14' }, 'completed');
  await expect(completed(page)).toContainText(loosely('Oncology programme completed on 14 Dec 2026'));
  await expectAttrs(statusCard(page), { status: 'died', since: '2026-12-14', 'worked-out': '', recorded: 'died' }, 'status');
  await expect(statusCard(page)).toContainText(/Died/);
  await expect(statusCard(page)).toContainText(loosely('14 Dec 2026'));
  // The cards otherwise unchanged: scenario 7's plan, course, table and performance status.
  await expectAttrs(planLine(page), { name: 'Made-up plan A', intent: 'curative', cycles: '6', length: '21', day: '2026-10-01' }, 'plan');
  await expectAttrs(courseLine(page), { given: '4', planned: '6', last: '2026-12-10', complete: 'false' }, 'course');
  await expect(cycleRows(page)).toHaveCount(5);
  await expectAttrs(ecogCard(page), { grade: '2', date: '2026-12-15' }, 'performance');
  await expect(nextLine(page), 'no next cycle (T8)').toHaveCount(0);
  await expect(anyAction(page), 'no action (F1)').toHaveCount(0);
});
