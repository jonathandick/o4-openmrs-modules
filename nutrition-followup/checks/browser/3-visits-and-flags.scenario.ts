// Scenarios 9 and 11 to 14, and the gain of scenario 10: recording a weekly visit, the weight
// gain on the page, and the four flags with their edges. Each makes its own made-up child;
// admissions and visits are added through the backend first.
import {
  addAdmission,
  addStandardHistory,
  addVisit,
  backend,
  ciel,
  expect,
  expectNumber,
  expectWords,
  field,
  fieldError,
  flag,
  flags,
  gainLine,
  logIn,
  madeUpChild,
  observations,
  open,
  openVisit,
  rationHint,
  save,
  saveButton,
  saved,
  savedDay,
  shown,
  signed,
  sortObs,
  statusLine,
  test,
  today,
  typeDate,
  typeNumber,
  pick,
  visitRows,
  weightChangeLine,
  type Patient,
} from './support.ts';
import type { APIRequestContext } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));

test('9. Recording a visit', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  await addStandardHistory(api, p);
  await open(page, p);
  await expect(statusLine(page)).toHaveAttribute('data-week', '5');
  const form = await openVisit(page);

  await test.step('a visit dated 11 Dec 2026 is refused: notAfterLast', async () => {
    await typeDate(field(form, 'date'), '2026-12-11');
    await expect(fieldError(form, 'date')).toHaveAttribute('data-reason', 'notAfterLast');
    await expect(saveButton(form)).toBeDisabled();
    await typeDate(field(form, 'date'), today);
    await expect(fieldError(form, 'date')).toHaveCount(0);
  });

  await test.step('nothing worked out until a weight is typed', async () => {
    const w = weightChangeLine(form);
    await expect(w).toHaveAttribute('data-since-last', '');
    await expect(w).toHaveAttribute('data-since-admission', '');
    await expect(w).toHaveAttribute('data-g-per-kg-day', '');
  });

  await test.step('8.1 kg: +0.2 since 11 Dec, +1.0 since admission, 5.0 g/kg/day, 23 sachets suggested', async () => {
    await typeNumber(field(form, 'weight'), '8.1');
    const w = weightChangeLine(form);
    await expect(w).toHaveAttribute('data-since-last', signed(0.2));
    await expect(w).toHaveAttribute('data-since-admission', signed(1.0));
    await expect(w).toHaveAttribute('data-g-per-kg-day', signed(5.0));
    await expect(w).toContainText(shown('2026-12-11'));
    await expect(rationHint(form)).toHaveAttribute('data-sachets', '23');
  });

  await typeNumber(field(form, 'muac'), '121');
  await pick(field(form, 'oedema'), 'none');
  await typeNumber(field(form, 'sachets'), '23');
  await save(page, form);

  const visits = await saved(api, p, 'followUp');
  expect(visits, 'one more "Nutrition follow-up" encounter').toHaveLength(4);
  const newest = visits[3]!;
  expect(savedDay(newest.encounterDatetime), `dated today, saved ${newest.encounterDatetime}`).toBe(today);
  for (const o of newest.obs) expect(Date.parse(o.obsDatetime), 'each observation dated as its encounter').toBe(Date.parse(newest.encounterDatetime));
  expect(observations(newest), 'exactly these observations').toEqual(
    sortObs([
      ['weight', 8.1],
      ['muac', 12.1],
      ['oedema', ciel(1066)],
      ['rutfSachets', 23],
    ]),
  );
  expect(await saved(api, p, 'admission'), 'no admission added').toHaveLength(1);

  const s = statusLine(page);
  await expect(s).toHaveAttribute('data-status', 'inProgramme');
  await expect(s).toHaveAttribute('data-week', '5');
  await expect(s).toHaveAttribute('data-next-visit', '2026-12-25');
  await expect(s).toHaveAttribute('data-visit-overdue', 'false');

  const rows = visitRows(page);
  await expect(rows).toHaveCount(5);
  const expected: [string, string, number, number | null][] = [
    [today, 'followUp', 8.1, 0.2],
    ['2026-12-11', 'followUp', 7.9, 0.3],
    ['2026-12-04', 'followUp', 7.6, 0.3],
    ['2026-11-27', 'followUp', 7.3, 0.2],
    ['2026-11-20', 'admission', 7.1, null],
  ];
  for (const [i, [date, kind, kg, change]] of expected.entries()) {
    const r = rows.nth(i);
    await expect(r, `row ${String(i + 1)}: newest first`).toHaveAttribute('data-date', date);
    await expect(r).toHaveAttribute('data-kind', kind);
    await expectNumber(r, 'data-weight', kg);
    if (change === null) await expect(r).toHaveAttribute('data-weight-change', '');
    else await expect(r).toHaveAttribute('data-weight-change', signed(change));
  }
  await expect(rows.first()).toHaveAttribute('data-muac-mm', '121');
  await expect(rows.first()).toHaveAttribute('data-oedema', 'none');
  await expect(rows.first()).toHaveAttribute('data-sachets', '23');
});

test.describe('10. The gain, by the numbers (on the page)', () => {
  test('admitted 20 Nov 2026 at 6.0 kg, a visit 11 Dec at 6.6 kg: +0.6 kg, 4.8 g/kg/day', async ({ page }) => {
    const api = await backend();
    const p = await madeUpChild(api);
    await addAdmission(api, p, { date: '2026-11-20', weight: 6.0, muacMm: 108 });
    await addVisit(api, p, { date: '2026-12-11', weight: 6.6, muacMm: 112 });
    await open(page, p);
    await expect(gainLine(page)).toHaveAttribute('data-kg', signed(0.6));
    await expect(gainLine(page)).toHaveAttribute('data-g-per-kg-day', signed(4.8));
  });

  test('admitted 21 Oct 2026 at 6.4 kg, latest 11 Nov at 6.3 kg: -0.1 kg, -0.7 g/kg/day', async ({ page }) => {
    const api = await backend();
    const p = await madeUpChild(api);
    await addAdmission(api, p, { date: '2026-10-21', weight: 6.4, muacMm: 104 });
    await addVisit(api, p, { date: '2026-11-11', weight: 6.3, muacMm: 106 });
    await open(page, p);
    await expect(gainLine(page)).toHaveAttribute('data-kg', signed(-0.1));
    await expect(gainLine(page)).toHaveAttribute('data-g-per-kg-day', signed(-0.7));
  });
});

/** Scenario 11's child: admitted 21 Oct 2026 at 6.4 kg; visits 28 Oct 6.6, 4 Nov 6.5, 11 Nov at a weight. */
async function scenario11(api: APIRequestContext, p: Patient, latestKg: number): Promise<void> {
  await addAdmission(api, p, { date: '2026-10-21', weight: 6.4, height: 79.5, muacMm: 104, oedema: 'plus1', sachets: 18 });
  await addVisit(api, p, { date: '2026-10-28', weight: 6.6, muacMm: 106, sachets: 19 });
  await addVisit(api, p, { date: '2026-11-04', weight: 6.5, muacMm: 107, sachets: 19 });
  await addVisit(api, p, { date: '2026-11-11', weight: latestKg, muacMm: 106, sachets: 18 });
}

test.describe('11. Weight lost twice', () => {
  test('6.6, 6.5, 6.3: the weight-loss flag names 4 Nov and 11 Nov 2026', async ({ page }) => {
    const api = await backend();
    const p = await madeUpChild(api);
    await scenario11(api, p, 6.3);
    await open(page, p);
    const f = flag(page, 'weightLoss');
    await expect(f).toHaveCount(1);
    await expectWords(f, 'data-dates', ['2026-11-04', '2026-11-11']);
    await expect(f).toContainText(shown('2026-11-11'));
    await expect(visitRows(page).first()).toHaveAttribute('data-weight-change', signed(-0.2));
    await expect(visitRows(page).nth(1)).toHaveAttribute('data-weight-change', signed(-0.1));
  });

  test('11 Nov at 6.5 (equal): no weight-loss flag', async ({ page }) => {
    const api = await backend();
    const p = await madeUpChild(api);
    await scenario11(api, p, 6.5);
    await open(page, p);
    await expect(statusLine(page)).toHaveAttribute('data-status', 'inProgramme');
    await expect(flag(page, 'weightLoss')).toHaveCount(0);
  });
});

test.describe('12. Severe oedema at a visit', () => {
  for (const [grade, shownFlag] of [
    ['plus3', true],
    ['plus2', false],
  ] as const) {
    test(`the standard history with a visit on 15 Dec 2026 at ${grade}: ${shownFlag ? 'flagged' : 'no flag'}`, async ({ page }) => {
      const api = await backend();
      const p = await madeUpChild(api);
      await addStandardHistory(api, p);
      await addVisit(api, p, { date: '2026-12-15', weight: 8.0, muacMm: 119, oedema: grade, sachets: 23 });
      await open(page, p);
      await expect(visitRows(page).first()).toHaveAttribute('data-oedema', grade);
      if (shownFlag) {
        await expect(flag(page, 'severeOedema')).toHaveCount(1);
        await expect(flag(page, 'severeOedema')).toHaveAttribute('data-date', '2026-12-15');
      } else {
        await expect(statusLine(page)).toHaveAttribute('data-status', 'inProgramme');
        await expect(flag(page, 'severeOedema')).toHaveCount(0);
      }
    });
  }
});

test.describe('13. A missed visit, and its edge', () => {
  test('latest 4 Dec 2026, on 18 Dec: the flag reads 14 days; the next visit was due 11 Dec', async ({ page }) => {
    const api = await backend();
    const p = await madeUpChild(api);
    await addStandardHistory(api, p, { without11Dec: true });
    await open(page, p);
    await expect(flag(page, 'missedVisit')).toHaveAttribute('data-days', '14');
    await expect(flag(page, 'missedVisit')).toContainText('14 days');
    const s = statusLine(page);
    await expect(s).toHaveAttribute('data-next-visit', '2026-12-11');
    await expect(s).toHaveAttribute('data-visit-overdue', 'true');
    await expect(s).toContainText(`Next visit was due ${shown('2026-12-11')}.`);
  });

  test('on 17 Dec: no missed-visit flag, still overdue', async ({ page }) => {
    const api = await backend();
    const p = await madeUpChild(api);
    await addStandardHistory(api, p, { without11Dec: true });
    await open(page, p, '2026-12-17');
    await expect(statusLine(page)).toHaveAttribute('data-status', 'inProgramme');
    await expect(flag(page, 'missedVisit')).toHaveCount(0);
    await expect(statusLine(page)).toHaveAttribute('data-visit-overdue', 'true');
    await expect(statusLine(page)).toContainText(`Next visit was due ${shown('2026-12-11')}.`);
  });
});

test.describe('14. Slow response, and its edge', () => {
  async function child(api: APIRequestContext, admitted: string, latestTwo: [number, number]): Promise<Patient> {
    const p = await madeUpChild(api);
    await addAdmission(api, p, { date: admitted, weight: 6.0, muacMm: 110 });
    await addVisit(api, p, { date: '2026-12-04', weight: 7.0, muacMm: latestTwo[0] });
    await addVisit(api, p, { date: '2026-12-11', weight: 7.2, muacMm: latestTwo[1] });
    return p;
  }

  test('admitted 28 Aug 2026, every MUAC under 125 mm: flagged on 18 Dec (112 days), 16 weeks', async ({ page }) => {
    const p = await child(await backend(), '2026-08-28', [118, 120]);
    await open(page, p);
    await expect(flag(page, 'slowResponse')).toHaveCount(1);
    await expect(flag(page, 'slowResponse')).toHaveAttribute('data-weeks', '16');
    await expect(statusLine(page)).toHaveAttribute('data-cured-met', 'false');
  });

  test('admitted 29 Aug 2026: not flagged', async ({ page }) => {
    const p = await child(await backend(), '2026-08-29', [118, 120]);
    await open(page, p);
    await expect(statusLine(page)).toHaveAttribute('data-status', 'inProgramme');
    await expect(flag(page, 'slowResponse')).toHaveCount(0);
  });

  test('admitted 28 Aug with the two latest at 126 and 127 mm, no oedema: not flagged (D1 met)', async ({ page }) => {
    const p = await child(await backend(), '2026-08-28', [126, 127]);
    await open(page, p);
    await expect(statusLine(page)).toHaveAttribute('data-cured-met', 'true');
    await expect(flag(page, 'slowResponse')).toHaveCount(0);
    await expect(flags(page), 'no flag at all').toHaveCount(0);
  });
});
