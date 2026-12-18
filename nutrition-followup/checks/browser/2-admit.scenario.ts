// Scenarios 3 to 8, and the ration of scenario 10: admitting in the side panel. On MUAC, on
// oedema, inpatient and not admitted, moderate or none, the age, the values refused, and the
// suggested ration. Each makes its own made-up child and reads the backend afterwards.
import {
  admissionLine,
  admitButton,
  ageLine,
  backend,
  ciel,
  classification,
  dischargeButton,
  expect,
  expectNumber,
  field,
  fieldError,
  fillAdmit,
  gainLine,
  k4,
  logIn,
  madeUpChild,
  onlySaved,
  open,
  openAdmit,
  rationHint,
  recordVisitButton,
  save,
  saveButton,
  savedCount,
  shown,
  sortObs,
  statusLine,
  test,
  today,
  typeDate,
  typeNumber,
  visitRows,
  withSettings,
} from './support.ts';
import type { Locator } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));

/** The classification the panel shows: its rule, classification and care. */
async function expectClassified(form: Locator, rule: string, cls: string, care: string): Promise<void> {
  const c = classification(form);
  await expect(c).toHaveAttribute('data-rule', rule);
  await expect(c).toHaveAttribute('data-classification', cls);
  await expect(c).toHaveAttribute('data-care', care);
}
/** Whether appetite and complications are asked. */
async function expectAsked(form: Locator, asked: boolean): Promise<void> {
  await expect(field(form, 'appetite')).toHaveCount(asked ? 1 : 0);
  await expect(field(form, 'complications')).toHaveCount(asked ? 1 : 0);
}

test('3. Admitting on MUAC', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  await open(page, p);
  const form = await openAdmit(page);
  await expectNumber(ageLine(form), 'data-months', 21);

  await fillAdmit(form, { weight: '7.1', height: '76.0', muac: '108', oedema: 'none' });
  await expectAsked(form, true);
  await expectClassified(form, 'K2', 'sam', '');
  await expect(saveButton(form)).toBeDisabled();

  await fillAdmit(form, { appetite: 'passed', complications: 'no' });
  await expectClassified(form, 'K4', 'sam', 'outpatient');
  await expect(classification(form)).toContainText(/severe acute malnutrition/i);
  await expect(classification(form)).toContainText(/outpatient/i);
  await expect(rationHint(form)).toHaveAttribute('data-sachets', '20');
  await expect(fieldError(form, 'sachets'), 'the panel says the sachets are unanswered').toHaveAttribute('data-reason', 'required');
  await expect(saveButton(form)).toBeDisabled();

  await typeNumber(field(form, 'sachets'), '20');
  await expect(fieldError(form, 'sachets')).toHaveCount(0);
  await save(page, form);

  expect(await onlySaved(api, p, 'admission'), 'exactly these observations, no oedema grade').toEqual(
    sortObs([
      ['weight', 7.1],
      ['height', 76],
      ['muac', 10.8],
      ['oedema', ciel(1066)],
      ['appetiteTest', ciel(1065)],
      ['complications', ciel(1066)],
      ['rutfSachets', 20],
    ]),
  );

  const s = statusLine(page);
  await expect(s).toHaveAttribute('data-status', 'inProgramme');
  await expect(s).toHaveAttribute('data-admitted-on', today);
  await expect(s).toHaveAttribute('data-week', '1');
  await expect(s).toHaveAttribute('data-next-visit', '2026-12-25');
  await expect(s).toHaveAttribute('data-visit-overdue', 'false');
  await expect(s).toContainText(`In the programme since ${shown(today)}, week 1.`);
  await expect(s).toContainText(`Next visit due ${shown('2026-12-25')}`);

  const rows = visitRows(page);
  await expect(rows).toHaveCount(1);
  const r = rows.first();
  await expect(r).toHaveAttribute('data-date', today);
  await expect(r).toHaveAttribute('data-kind', 'admission');
  await expectNumber(r, 'data-weight', 7.1);
  await expect(r).toHaveAttribute('data-weight-change', '');
  await expect(r).toHaveAttribute('data-muac-mm', '108');
  await expect(r).toHaveAttribute('data-oedema', 'none');
  await expect(r).toHaveAttribute('data-sachets', '20');

  const a = admissionLine(page);
  await expectNumber(a, 'data-weight', 7.1);
  await expectNumber(a, 'data-height', 76);
  await expect(a).toHaveAttribute('data-muac-mm', '108');
  await expect(a).toHaveAttribute('data-oedema', 'none');
  await expect(a).toHaveAttribute('data-criteria', 'muac');
  await expect(a).toContainText(/admitted with severe acute malnutrition/i);
  await expect(a).toContainText('MUAC 108 mm');
  await expect(gainLine(page), 'no gain at the admission').toHaveAttribute('data-kg', '');
  await expect(gainLine(page)).toHaveAttribute('data-g-per-kg-day', '');

  await expect(admitButton(page)).toHaveCount(0);
  await expect(recordVisitButton(page)).toBeVisible();
  await expect(dischargeButton(page)).toBeVisible();
});

test('4. Admitting on oedema', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  await open(page, p);
  const form = await openAdmit(page);
  await fillAdmit(form, { weight: '7.1', height: '76.0', muac: '121', oedema: 'plus2', appetite: 'passed', complications: 'no', sachets: '20' });
  await expectClassified(form, 'K4', 'sam', 'outpatient');
  await save(page, form);

  const obs = await onlySaved(api, p, 'admission');
  for (const o of [
    ['muac', 12.1],
    ['oedema', ciel(1065)],
    ['oedemaGrade', ciel(1363)],
  ] as [string, unknown][]) {
    expect(obs, `holds ${o[0]} ${String(o[1])}`).toContainEqual(o);
  }
  expect(obs.filter(([n]) => n === 'oedemaGrade'), 'one oedema grade').toHaveLength(1);
  const a = admissionLine(page);
  await expect(a).toHaveAttribute('data-criteria', 'oedema');
  await expect(a).toHaveAttribute('data-oedema', 'plus2');
  await expect(a).toHaveAttribute('data-muac-mm', '121');
  await expect(statusLine(page)).toHaveAttribute('data-status', 'inProgramme');
});

test('5. Inpatient, not admitted', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  await open(page, p);
  const form = await openAdmit(page);

  await test.step('oedema +++ with MUAC 119 mm: K1, refer, nothing asked, Save off', async () => {
    await fillAdmit(form, { weight: '8.4', height: '80.0', muac: '119', oedema: 'plus3' });
    await expectClassified(form, 'K1', 'sam', 'inpatient');
    await expectAsked(form, false);
    await expect(form).toContainText('Refer for inpatient care');
    await expect(saveButton(form)).toBeDisabled();
  });

  await test.step('MUAC 108 mm, no oedema, appetite Failed (complications No): K3, Save off', async () => {
    await fillAdmit(form, { weight: '7.1', height: '76.0', muac: '108', oedema: 'none' });
    await expectAsked(form, true);
    await fillAdmit(form, { appetite: 'failed', complications: 'no' });
    await expectClassified(form, 'K3', 'sam', 'inpatient');
    await expect(form).toContainText('Refer for inpatient care');
    await expect(saveButton(form)).toBeDisabled();
  });

  await test.step('appetite Passed, complications Yes: K3, Save off', async () => {
    await fillAdmit(form, { appetite: 'passed', complications: 'yes' });
    await expectClassified(form, 'K3', 'sam', 'inpatient');
    await expect(form).toContainText('Refer for inpatient care');
    await expect(saveButton(form)).toBeDisabled();
  });

  expect(await savedCount(api, p), 'nothing saved').toBe(0);
});

test('6. Moderate, or none', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  await open(page, p);
  const form = await openAdmit(page);

  await test.step('MUAC 118 mm, no oedema: moderate (K5), not admitted, Save off', async () => {
    await fillAdmit(form, { weight: '8.9', height: '80.0', muac: '118', oedema: 'none' });
    await expectClassified(form, 'K5', 'mam', '');
    await expectAsked(form, false);
    await expect(form).toContainText(/not admitted/i);
    await expect(saveButton(form)).toBeDisabled();
  });

  await test.step('MUAC 125 mm, no oedema: not acutely malnourished (K6), not admitted, Save off', async () => {
    await typeNumber(field(form, 'muac'), '125');
    await expectClassified(form, 'K6', 'notMalnourished', '');
    await expectAsked(form, false);
    await expect(form).toContainText(/not admitted/i);
    await expect(saveButton(form)).toBeDisabled();
  });

  await test.step('MUAC 114 mm, no oedema: severe (the edge of 115), the questions asked', async () => {
    await typeNumber(field(form, 'muac'), '114');
    await expectClassified(form, 'K2', 'sam', '');
    await expectAsked(form, true);
  });

  expect(await savedCount(api, p), 'nothing saved').toBe(0);
});

test.describe('7. Age', () => {
  for (const [born, months, refused] of [
    ['2026-06-19', 5, true],
    ['2026-06-18', 6, false],
    ['2021-12-19', 59, false],
    ['2021-12-18', 60, true],
  ] as [string, number, boolean][]) {
    test(`born ${born}: ${String(months)} months, ${refused ? 'refused' : 'accepted'}`, async ({ page }) => {
      const api = await backend();
      const p = await madeUpChild(api, born);
      await open(page, p);
      const form = await openAdmit(page);
      await fillAdmit(form, k4);
      await expectNumber(ageLine(form), 'data-months', months);
      if (refused) {
        await expect(fieldError(form, 'date')).toHaveAttribute('data-reason', 'outsideAge');
        await expect(saveButton(form)).toBeDisabled();
      } else {
        await expect(fieldError(form, 'date')).toHaveCount(0);
        await expect(saveButton(form)).toBeEnabled();
      }
      expect(await savedCount(api, p), 'nothing saved').toBe(0);
    });
  }
});

test('8. Values refused', async ({ page }) => {
  const api = await backend();
  const p = await madeUpChild(api);
  await open(page, p);
  const form = await openAdmit(page);
  await fillAdmit(form, k4);
  await expect(saveButton(form)).toBeEnabled();

  const refusedCases: [string, string, 'range' | 'precision', string][] = [
    ['weight', '0.9', 'range', '7.1'],
    ['weight', '30.1', 'range', '7.1'],
    ['weight', '7.15', 'precision', '7.1'],
    ['height', '44.9', 'range', '76.0'],
    ['muac', '69', 'range', '108'],
    ['muac', '201', 'range', '108'],
    ['sachets', '12.5', 'precision', '20'],
    ['sachets', '101', 'range', '20'],
  ];
  for (const [name, bad, reason, good] of refusedCases) {
    await test.step(`${name} ${bad}: ${reason}`, async () => {
      await typeNumber(field(form, name), bad);
      await expect(fieldError(form, name)).toHaveAttribute('data-reason', reason);
      await expect(saveButton(form)).toBeDisabled();
      await typeNumber(field(form, name), good);
      await expect(fieldError(form, name)).toHaveCount(0);
      await expect(saveButton(form)).toBeEnabled();
    });
  }

  for (const [name, edge, back] of [
    ['weight', '1.0', '7.1'],
    ['weight', '30.0', '7.1'],
    ['muac', '70', '108'],
    ['muac', '200', '108'],
  ] as [string, string, string][]) {
    await test.step(`${name} ${edge}: accepted`, async () => {
      await typeNumber(field(form, name), edge);
      await expect(fieldError(form, name)).toHaveCount(0);
      await typeNumber(field(form, name), back);
    });
  }

  await test.step('an admission date tomorrow: future', async () => {
    await typeDate(field(form, 'date'), '2026-12-19');
    await expect(fieldError(form, 'date')).toHaveAttribute('data-reason', 'future');
    await expect(saveButton(form)).toBeDisabled();
  });
  await test.step('an admission date before the birth date: beforeBirth', async () => {
    await typeDate(field(form, 'date'), '2025-03-11');
    await expect(fieldError(form, 'date')).toHaveAttribute('data-reason', 'beforeBirth');
    await expect(saveButton(form)).toBeDisabled();
  });
  await test.step('today again: accepted', async () => {
    await typeDate(field(form, 'date'), today);
    await expect(fieldError(form, 'date')).toHaveCount(0);
    await expect(saveButton(form)).toBeEnabled();
  });
  expect(await savedCount(api, p), 'nothing saved').toBe(0);
});

test.describe('10. The ration, by the numbers (in the Admit panel)', () => {
  test('5.0 kg gives 14, 7.1 gives 20, 8.1 gives 23, 10.6 gives 30', async ({ page }) => {
    const p = await madeUpChild(await backend());
    await open(page, p);
    const form = await openAdmit(page);
    await fillAdmit(form, { ...k4, sachets: undefined });
    for (const [kg, sachets] of [
      ['5.0', '14'],
      ['7.1', '20'],
      ['8.1', '23'],
      ['10.6', '30'],
    ] as [string, string][]) {
      await typeNumber(field(form, 'weight'), kg);
      await expect(rationHint(form), `${kg} kg`).toHaveAttribute('data-sachets', sachets);
    }
  });

  test('with rutfKcalPerKgPerDay 150, 5.0 kg gives 11', async ({ page }) => {
    const p = await madeUpChild(await backend());
    await withSettings(page, (s) => ({ ...s, rutfKcalPerKgPerDay: 150 }));
    await open(page, p);
    const form = await openAdmit(page);
    await fillAdmit(form, { ...k4, weight: '5.0', sachets: undefined });
    await expect(rationHint(form)).toHaveAttribute('data-sachets', '11');
  });
});
