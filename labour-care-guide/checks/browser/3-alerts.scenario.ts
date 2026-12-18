// Scenarios 10 to 17: alerts on screen.
import { alertItems, backend, clockTo, col, endRecord, enter, field, lc, logIn, madeUpPatient, open, record, startRecord, test, expect, type Woman } from './support.ts';
import type { Page } from '@playwright/test';

let w: Woman;
test.beforeEach(async ({ page }) => {
  await logIn(page);
  w = await madeUpPatient(await backend());
});

async function started(page: Page, now: string, parity = '1'): Promise<void> {
  await open(page, w, now);
  await startRecord(page, { diagnosedAt: '06:00', dilatation: '5', parity });
}
/** The value recorded for a row at a time, whatever its column and however it is written. */
const shown = (page: Page, row: number, time: string) =>
  lc(page).locator(`td[data-labour-care-cell][data-row="${String(row)}"] [data-labour-care-value][data-time="${col(time)}"]`);
const instruction = 'Alert the senior midwife or doctor and record the assessment and action taken.';

/** Records entries, then checks each value: red (an alert, in the list) or plain (not in it). */
async function rowsAtTheirAlerts(page: Page, entries: [string, Record<string, string>][], rows: Record<string, number>, alerts: Set<string>) {
  for (const [time, v] of entries) await record(page, time, v);
  for (const [time, v] of entries) {
    for (const key of Object.keys(v)) {
      const row = rows[key]!;
      const isAlert = alerts.has(`${key}@${time}`);
      await expect(shown(page, row, time), `${key} ${v[key]!} at ${time}`).toHaveAttribute('data-alert', String(isAlert));
      await expect(alertItems(page).and(page.locator(`[data-row="${String(row)}"][data-time="${col(time)}"]`)), `${key} ${v[key]!} at ${time} in the list`).toHaveCount(isAlert ? 1 : 0);
    }
  }
}

test('10. Each row of the table: FHR and contractions (rows 5 and 17)', async ({ page }) => {
  await started(page, '08:20');
  await rowsAtTheirAlerts(
    page,
    [
      ['06:30', { baselineFhr: '109', contractionsPer10Min: '2' }],
      ['07:00', { baselineFhr: '110', contractionsPer10Min: '3' }],
      ['07:30', { baselineFhr: '160', contractionsPer10Min: '6' }],
      ['08:00', { baselineFhr: '159', contractionsPer10Min: '5' }],
    ],
    { baselineFhr: 5, contractionsPer10Min: 17 },
    new Set(['baselineFhr@06:30', 'contractionsPer10Min@06:30', 'baselineFhr@07:30', 'contractionsPer10Min@07:30']),
  );
  await expect(shown(page, 5, '06:30')).toHaveCSS('color', /rgb\((1\d\d|2\d\d), \d{1,2}, \d{1,2}\)/); // red
});

test('10. Each row of the table: the other sixteen rows', async ({ page }) => {
  await started(page, '08:20');
  const rows = { companion: 1, painRelief: 2, oralFluid: 3, posture: 4, fhrDeceleration: 6, amnioticFluid: 7, fetalPosition: 8, caput: 9, moulding: 10, pulse: 11, systolicBp: 12, diastolicBp: 13, temperature: 14, urineProtein: 15, urineAcetone: 16, contractionDuration: 18 };
  const inside = { companion: 'N', painRelief: 'N', oralFluid: 'N', posture: 'SP', fhrDeceleration: 'L', amnioticFluid: 'M+++', fetalPosition: 'P', caput: '+++', moulding: '+++', pulse: '59', systolicBp: '79', diastolicBp: '90', temperature: '34.9', urineProtein: '++', urineAcetone: '++', contractionDuration: '19' };
  const outside = { companion: 'Y', painRelief: 'D', oralFluid: 'Y', posture: 'MO', fhrDeceleration: 'V', amnioticFluid: 'M++', fetalPosition: 'A', caput: '++', moulding: '++', pulse: '60', systolicBp: '80', diastolicBp: '89', temperature: '35.0', urineProtein: '+', urineAcetone: '+', contractionDuration: '20' };
  const highInside = { amnioticFluid: 'B', fetalPosition: 'T', pulse: '120', systolicBp: '140', temperature: '37.5', contractionDuration: '61' };
  const highOutside = { pulse: '119', systolicBp: '139', temperature: '37.4', contractionDuration: '60' };
  const alerts = new Set([...Object.keys(inside).map((k) => `${k}@06:30`), ...Object.keys(highInside).map((k) => `${k}@07:30`)]);
  await rowsAtTheirAlerts(page, [['06:30', inside], ['07:00', outside], ['07:30', highInside], ['08:00', highOutside]], rows, alerts);
});

test('11. Descent never alerts', async ({ page }) => {
  await started(page, '08:20');
  await rowsAtTheirAlerts(page, [['06:30', { descent: '5/5' }], ['07:00', { descent: '3/5' }], ['07:30', { descent: '0/5' }]], { descent: 20 }, new Set());
  await expect(lc(page).locator('[data-labour-care-alerts]')).toHaveCount(0);
});

test('12. Shown before saving', async ({ page }) => {
  await started(page, '07:10');
  const p = await enter(page, '07:00', { baselineFhr: '104' });
  await expect(field(p, 'baselineFhr')).toHaveAttribute('data-alert', 'true');
  await expect(p.locator('[data-labour-care-field-alert="baselineFhr"]')).toHaveText('Alert: <110, ≥160');
  await expect(p.locator('[data-labour-care-panel-alerts]')).toContainText(instruction.slice(0, -1));
  await field(p, 'baselineFhr').fill('140');
  await expect(field(p, 'baselineFhr')).not.toHaveAttribute('data-alert', 'true');
  await expect(p.locator('[data-labour-care-field-alert="baselineFhr"]')).toHaveCount(0);
});

test('13. The instruction is the Guide\'s', async ({ page }) => {
  await started(page, '10:40');
  await record(page, '10:30', { baselineFhr: '104' });
  const list = lc(page).locator('[data-labour-care-alerts]');
  await expect(list.locator('[data-labour-care-instruction]')).toHaveText(instruction);
  await expect(list.locator('[data-labour-care-plan-state="none"]')).toHaveText('No assessment and plan has been recorded since 10:30.');
  await expect(alertItems(page)).toHaveCount(1);
  await expect(alertItems(page)).toContainText('104');
  await expect(alertItems(page)).toContainText('10:30');
  await expect(alertItems(page)).toContainText('<110, ≥160');
});

test('14. A plan answers it; the alert stays', async ({ page }) => {
  await started(page, '10:40');
  await record(page, '10:30', { baselineFhr: '104' });
  await lc(page).locator('[data-labour-care-plan]').click();
  const form = page.locator('[data-labour-care-plan-form]');
  await expect(form).toContainText('104');
  await field(form, 'assessment').fill('Made-up assessment for the check.');
  await field(form, 'plan').fill('Made-up plan for the check.');
  await form.locator('[data-labour-care-plan-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });
  await expect(lc(page).locator('[data-labour-care-plan-state="recorded"]')).toBeVisible();
  await expect(lc(page).locator('[data-labour-care-plan-state="none"]')).toHaveCount(0);
  const mark = lc(page).locator(`tr[data-labour-care-row="plan"] td[data-column="${col('10:30')}"] [data-labour-care-plan-mark]`);
  await mark.click();
  await expect(page.getByText('Made-up plan for the check.')).toBeVisible();
  await expect(shown(page, 5, '10:30')).toHaveAttribute('data-alert', 'true');
  await expect(alertItems(page)).toHaveCount(1);
});

const cervixAlert = (page: Page) => alertItems(page).and(page.locator('[data-row="19"]'));

// Rules C1 to C5: [dilatation, first examination, a later one just short of the limit, one at it].
const limits: [string, string, string, string][] = [
  ['5', '06:00', '11:50', '12:00'], // 6 hours; the first examination is the start's
  ['6', '07:00', '11:50', '12:00'], // 5 hours
  ['7', '10:00', '12:50', '13:00'], // 3 hours
  ['8', '07:00', '09:20', '09:30'], // 2.5 hours
  ['9', '07:00', '08:50', '09:00'], // 2 hours
];
for (const [d, first, short, limit] of limits) {
  test(`15. Time at one dilatation: ${d} cm from ${first}, again at ${short} (none) and ${limit} (alert)`, async ({ page }) => {
    await started(page, limit);
    if (d !== '5') await record(page, first, { cervix: d });
    await record(page, short, { cervix: d });
    await expect(cervixAlert(page)).toHaveCount(0);
    await record(page, limit, { cervix: d });
    await expect(cervixAlert(page)).toHaveCount(1);
    await expect(shown(page, 19, limit)).toHaveAttribute('data-alert', 'true');
  });
}

test('15. Time at one dilatation: a new dilatation, and the clock alone, raise nothing', async ({ page }) => {
  await started(page, '10:10');
  await record(page, '10:00', { cervix: '7' });
  await clockTo(page, '14:00');
  await expect(cervixAlert(page)).toHaveCount(0);
  await record(page, '13:00', { cervix: '8' });
  await expect(cervixAlert(page)).toHaveCount(0);
});

/** Records "pushing began" with its time (names in ../README.md). A birth is recorded by ending the record (amendment 1). */
async function event(page: Page, which: 'pushing', time: string): Promise<void> {
  await lc(page).locator(`[data-labour-care-${which}]`).click();
  const form = page.locator('[data-labour-care-event-form]');
  await field(form, 'at').fill(col(time));
  await form.locator('[data-labour-care-event-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });
}
const secondStageAlert = (page: Page) => alertItems(page).and(page.locator('[data-key="secondStage"]'));

for (const [parity, short, limit] of [['0', '14:59', '15:00'], ['1', '13:59', '14:00']] as const) {
  test(`16. Second stage, parity ${parity}: none at ${short}, the alert at ${limit}`, async ({ page }) => {
    await started(page, '12:10', parity);
    await event(page, 'pushing', '12:00');
    await clockTo(page, short);
    await expect(secondStageAlert(page)).toHaveCount(0);
    await clockTo(page, limit);
    await expect(secondStageAlert(page)).toHaveCount(1);
  });
}

// Amendment 1 reads "After 'Birth recorded'" as "after the record is ended with a birth".
test('16. Second stage: after the record is ended with a birth, no alert at any time', async ({ page }) => {
  await started(page, '13:40', '0');
  await event(page, 'pushing', '12:00');
  await endRecord(page, 'spontaneousVaginalBirth', { at: '13:30' });
  for (const t of ['15:00', '20:00']) {
    await clockTo(page, t);
    await expect(secondStageAlert(page)).toHaveCount(0);
  }
});

const printed = ['N', 'N', 'N', 'SP', '<110, ≥160', 'L', 'M+++, B', 'P, T', '+++', '+++', '<60, ≥120', '<80, ≥140', '≥90', '<35.0, ≥37.5', 'P++', 'A++', '≤2, >5', '<20, >60', '5 ≥6h · 6 ≥5h · 7 ≥3h · 8 ≥2.5h · 9 ≥2h', 'none'];
const printedAt = (page: Page, row: number) => lc(page).locator(`tr[data-labour-care-row="${String(row)}"] td[data-labour-care-alert-column]`);

test('17. The printed column is the table: rows 5, 17 and 19', async ({ page }) => {
  await started(page, '06:10');
  for (const row of [5, 17, 19]) await expect(printedAt(page, row)).toHaveText(printed[row - 1]!);
});

test('17. The printed column is the table: every row', async ({ page }) => {
  await started(page, '06:10');
  for (const [i, text] of printed.entries()) await expect(printedAt(page, i + 1), `row ${String(i + 1)}`).toHaveText(text);
});
