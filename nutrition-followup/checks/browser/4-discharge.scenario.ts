// Scenarios 15 to 18: the cured criteria in the Discharge panel, discharging cured, the other
// outcomes and the discharge date, and readmission. Each makes its own made-up child; records are
// added through the backend first, and the backend is read afterwards.
import {
  addAdmission,
  addDischarge,
  addStandardHistory,
  addVisit,
  admitButton,
  backend,
  ciel,
  curedRule,
  dischargeButton,
  earlierEpisodes,
  expect,
  expectWords,
  field,
  fieldError,
  fillAdmit,
  flags,
  k4,
  logIn,
  madeUpChild,
  onlySaved,
  open,
  openAdmit,
  openDischarge,
  optionOf,
  pick,
  recordVisitButton,
  save,
  saveButton,
  saved,
  savedDay,
  shown,
  statusLine,
  test,
  today,
  typeDate,
  visitRows,
  type Oedema,
  type Outcome,
  type Patient,
} from './support.ts';
import type { APIRequestContext } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));

const others: Outcome[] = ['defaulted', 'transferred', 'nonResponder', 'died'];

test.describe('15. The cured criteria', () => {
  /** Admitted 4 Sep 2026 at 110 mm; visits on 4 Dec and 11 Dec 2026 at these MUACs and oedemas. */
  async function child(api: APIRequestContext, a: [number, Oedema], b: [number, Oedema]): Promise<Patient> {
    const p = await madeUpChild(api);
    await addAdmission(api, p, { date: '2026-09-04', weight: 8.0, muacMm: 110 });
    await addVisit(api, p, { date: '2026-12-04', weight: 9.0, muacMm: a[0], oedema: a[1] });
    await addVisit(api, p, { date: '2026-12-11', weight: 9.2, muacMm: b[0], oedema: b[1] });
    return p;
  }

  test('124 and 126 mm: not met; "Cured" not offered, naming 124 mm and its date', async ({ page }) => {
    const p = await child(await backend(), [124, 'none'], [126, 'none']);
    await open(page, p);
    await expect(statusLine(page)).toHaveAttribute('data-cured-met', 'false');
    const form = await openDischarge(page);
    await expect(curedRule(form)).toHaveAttribute('data-met', 'false');
    await expectWords(curedRule(form), 'data-dates', ['2026-12-04', '2026-12-11']);
    await expect(curedRule(form)).toContainText('124 mm');
    await expect(curedRule(form)).toContainText('4 Dec');
    await expect(optionOf(field(form, 'outcome'), 'cured')).toBeDisabled();
    for (const o of others) await expect(optionOf(field(form, 'outcome'), o), `${o} is offered`).toBeEnabled();
  });

  test('125 and 125 mm, no oedema: met; "Cured" offered', async ({ page }) => {
    const p = await child(await backend(), [125, 'none'], [125, 'none']);
    await open(page, p);
    await expect(statusLine(page)).toHaveAttribute('data-cured-met', 'true');
    const form = await openDischarge(page);
    await expect(curedRule(form)).toHaveAttribute('data-met', 'true');
    await expectWords(curedRule(form), 'data-dates', ['2026-12-04', '2026-12-11']);
    await expect(optionOf(field(form, 'outcome'), 'cured')).toBeEnabled();
  });

  test('126 and 128 mm with oedema + at the latest: not met', async ({ page }) => {
    const p = await child(await backend(), [126, 'none'], [128, 'plus1']);
    await open(page, p);
    const form = await openDischarge(page);
    await expect(curedRule(form)).toHaveAttribute('data-met', 'false');
    await expect(optionOf(field(form, 'outcome'), 'cured')).toBeDisabled();
  });

  test('admitted at 110 mm with one visit at 130 mm: not met', async ({ page }) => {
    const api = await backend();
    const p = await madeUpChild(api);
    await addAdmission(api, p, { date: '2026-12-04', weight: 7.1, muacMm: 110 });
    await addVisit(api, p, { date: '2026-12-11', weight: 7.4, muacMm: 130 });
    await open(page, p);
    const form = await openDischarge(page);
    await expect(curedRule(form)).toHaveAttribute('data-met', 'false');
    await expectWords(curedRule(form), 'data-dates', ['2026-12-04', '2026-12-11']);
    await expect(optionOf(field(form, 'outcome'), 'cured')).toBeDisabled();
  });
});

test('16. Discharging cured', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  await addAdmission(api, p, { date: '2026-09-04', weight: 8.0, height: 84.0, muacMm: 109, sachets: 23 });
  await addVisit(api, p, { date: '2026-12-11', weight: 10.4, muacMm: 126, sachets: 30 });
  const lastVisit = await addVisit(api, p, { date: today, time: '08:00', weight: 10.6, muacMm: 128, sachets: 30 });
  await open(page, p);
  const form = await openDischarge(page);
  await expect(curedRule(form)).toHaveAttribute('data-met', 'true');
  await pick(field(form, 'outcome'), 'cured');
  await save(page, form);

  expect(await onlySaved(api, p, 'discharge'), 'exactly the outcome, cured').toEqual([['outcome', ciel(159791)]]);
  const discharge = (await saved(api, p, 'discharge'))[0]!;
  const visit = (await saved(api, p, 'followUp')).find((v) => v.uuid === lastVisit.uuid)!;
  expect(Date.parse(discharge.encounterDatetime), 'the discharge sorts after the 08:00 visit').toBeGreaterThan(Date.parse(visit.encounterDatetime));

  const s = statusLine(page);
  await expect(s).toHaveAttribute('data-status', 'discharged');
  await expect(s).toHaveAttribute('data-outcome', 'cured');
  await expect(s).toHaveAttribute('data-discharged-on', today);
  await expect(s).toHaveAttribute('data-admitted-on', '2026-09-04');
  await expect(s).toContainText(`Discharged cured on ${shown(today)}`);
  await expect(s).toContainText('15 weeks');
  await expect(visitRows(page), 'the visits stay listed').toHaveCount(3);
  await expect(admitButton(page)).toBeVisible();
  await expect(recordVisitButton(page)).toHaveCount(0);
  await expect(dischargeButton(page)).toHaveCount(0);
  await expect(flags(page), 'no flag once discharged').toHaveCount(0);
});

test.describe('17. The other outcomes and the date', () => {
  test('latest on 11 Dec 2026: 10 Dec refused beforeLast, 11 Dec accepted; Defaulted saved', async ({ page }) => {
    const api = await backend();
    const p = await madeUpChild(api);
    await addStandardHistory(api, p);
    await open(page, p);
    const form = await openDischarge(page);
    await pick(field(form, 'outcome'), 'defaulted');
    await typeDate(field(form, 'date'), '2026-12-10');
    await expect(fieldError(form, 'date')).toHaveAttribute('data-reason', 'beforeLast');
    await expect(saveButton(form)).toBeDisabled();
    await typeDate(field(form, 'date'), '2026-12-11');
    await expect(fieldError(form, 'date')).toHaveCount(0);
    await save(page, form);

    expect(await onlySaved(api, p, 'discharge', '2026-12-11'), 'exactly the outcome, defaulted').toEqual([['outcome', ciel(160031)]]);
    const s = statusLine(page);
    await expect(s).toHaveAttribute('data-status', 'discharged');
    await expect(s).toHaveAttribute('data-outcome', 'defaulted');
    await expect(s).toHaveAttribute('data-discharged-on', '2026-12-11');
    await expect(s).toContainText(`Discharged defaulted on ${shown('2026-12-11')}`);
  });

  for (const [outcome, id] of [
    ['transferred', 159492],
    ['nonResponder', 167387],
    ['died', 159],
  ] as [Outcome, number][]) {
    test(`${outcome} saves CIEL ${String(id)} and the status names it`, async ({ page }) => {
      const api = await backend();
      const p = await madeUpChild(api);
      await addStandardHistory(api, p);
      await open(page, p);
      const form = await openDischarge(page);
      await pick(field(form, 'outcome'), outcome);
      await save(page, form);
      expect(await onlySaved(api, p, 'discharge'), `exactly the outcome, ${outcome}`).toEqual([['outcome', ciel(id)]]);
      await expect(statusLine(page)).toHaveAttribute('data-status', 'discharged');
      await expect(statusLine(page)).toHaveAttribute('data-outcome', outcome);
      await expect(statusLine(page)).toHaveAttribute('data-discharged-on', today);
    });
  }
});

test('18. Readmission', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  await addAdmission(api, p, { date: '2026-02-03', weight: 6.9, muacMm: 110 });
  await addVisit(api, p, { date: '2026-02-10', weight: 7.0, muacMm: 111 });
  await addDischarge(api, p, { date: '2026-03-17', outcome: 'defaulted' });
  await open(page, p);
  await expect(statusLine(page)).toHaveAttribute('data-status', 'discharged');
  await expect(statusLine(page)).toHaveAttribute('data-outcome', 'defaulted');

  const form = await openAdmit(page);
  await fillAdmit(form, k4);
  await typeDate(field(form, 'date'), '2026-03-16');
  await expect(fieldError(form, 'date')).toHaveAttribute('data-reason', 'beforeLast');
  await expect(saveButton(form)).toBeDisabled();
  await typeDate(field(form, 'date'), today);
  await expect(fieldError(form, 'date')).toHaveCount(0);
  await save(page, form);

  const admissions = await saved(api, p, 'admission');
  expect(admissions, 'a second admission').toHaveLength(2);
  expect(savedDay(admissions[1]!.encounterDatetime)).toBe(today);

  const s = statusLine(page);
  await expect(s).toHaveAttribute('data-status', 'inProgramme');
  await expect(s).toHaveAttribute('data-admitted-on', today);
  await expect(s).toHaveAttribute('data-week', '1');
  const rows = visitRows(page);
  await expect(rows, "one row, today's admission").toHaveCount(1);
  await expect(rows.first()).toHaveAttribute('data-date', today);
  await expect(rows.first()).toHaveAttribute('data-kind', 'admission');

  const e = earlierEpisodes(page);
  await expect(e).toHaveCount(1);
  await expect(e.first()).toHaveAttribute('data-admitted-on', '2026-02-03');
  await expect(e.first()).toHaveAttribute('data-outcome', 'defaulted');
  await expect(e.first()).toHaveAttribute('data-discharged-on', '2026-03-17');
  await expect(e.first()).toContainText(`Admitted ${shown('2026-02-03')}`);
  await expect(e.first()).toContainText(`discharged defaulted on ${shown('2026-03-17')}`);
});
