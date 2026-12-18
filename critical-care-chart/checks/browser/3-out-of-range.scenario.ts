// Scenarios 8, 9, 12, 13 and 18: what is marked out of range on the grid, the worked-out MAP and
// urine per kg, a value that is not one of the row's, and the printed column. Their arithmetic and
// edges are also pure tests (../clinical/); here the values are saved through the backend as the
// module saves them, and the grid is read.
import { KEYS, PRINTED } from '../clinical/expected.mts';
import {
  at,
  backend,
  cc,
  cell,
  expect,
  get,
  logIn,
  madeUpPatient,
  open,
  red,
  saveThroughBackend,
  startThroughBackend,
  test,
  values,
  worked,
} from './support.ts';

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

test('8. Each range at its edges', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await startThroughBackend(api, p, at('07:10'));
  const entries: [string, Record<string, number | string>][] = [
    ['08:10', { heartRate: 50, systolicBp: 110, diastolicBp: 70, respiratoryRate: 11, spo2: 95, temperature: 36.0, consciousness: 'V' }],
    ['09:10', { heartRate: 91, systolicBp: 220, diastolicBp: 70, respiratoryRate: 21, temperature: 38.1, consciousness: 'P' }],
    ['10:10', { consciousness: 'U' }],
    [
      '11:10',
      {
        heartRate: 51, systolicBp: 111, diastolicBp: 20, respiratoryRate: 12, spo2: 96, temperature: 36.1, consciousness: 'A',
        fio2: 100, oxygenFlow: 15, peep: 40, respiratorySupport: 'IMV',
        fluidInIntravenous: 5000, fluidInOther: 5000, urineOutput: 5000, fluidOutOther: 5000,
      },
    ],
    ['12:10', { heartRate: 90, systolicBp: 219, diastolicBp: 150, respiratoryRate: 20, temperature: 38.0, respiratorySupport: 'Air', urineOutput: 0 }],
  ];
  for (const [hhmm, v] of entries) await saveThroughBackend(api, p, at(hhmm), v);
  await open(page, p, at('14:30'));

  const marked: [number, string][] = [
    [1, '08:10'], [1, '09:10'], [2, '08:10'], [2, '09:10'], [5, '08:10'], [5, '09:10'], [6, '08:10'],
    [12, '08:10'], [12, '09:10'], [11, '08:10'], [11, '09:10'], [11, '10:10'],
  ];
  const notMarked: [number, string][] = [
    [1, '11:10'], [1, '12:10'], [2, '11:10'], [2, '12:10'], [5, '11:10'], [5, '12:10'], [6, '11:10'],
    [12, '11:10'], [12, '12:10'], [11, '11:10'],
  ];
  for (const [row, hhmm] of marked) {
    await expect(values(page, row, at(hhmm)), `row ${String(row)} at ${hhmm} is marked`).toHaveAttribute('data-out-of-range', 'true');
  }
  for (const [row, hhmm] of notMarked) {
    await expect(values(page, row, at(hhmm)), `row ${String(row)} at ${hhmm} is not marked`).toHaveAttribute('data-out-of-range', 'false');
  }
  // Red for marked, not red for the rest.
  await expect(values(page, 1, at('08:10'))).toHaveCSS('color', red);
  await expect(values(page, 1, at('11:10'))).not.toHaveCSS('color', red);

  // No value of diastolic pressure, FiO2, oxygen flow, PEEP, respiratory support or any volume.
  for (const row of [3, 7, 8, 9, 10, 13, 14, 15, 16]) {
    await expect(cc(page).locator(`td[data-critical-care-cell][data-row="${String(row)}"] [data-critical-care-value]`).first()).toBeVisible();
    await expect(
      cc(page).locator(`td[data-critical-care-cell][data-row="${String(row)}"] [data-out-of-range="true"]`),
      `row ${String(row)} is never marked`,
    ).toHaveCount(0);
  }
});

test('9. MAP', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await startThroughBackend(api, p, at('07:10'));
  await saveThroughBackend(api, p, at('08:10'), { systolicBp: 86, diastolicBp: 52 });
  await saveThroughBackend(api, p, at('09:10'), { systolicBp: 91, diastolicBp: 52 });
  await saveThroughBackend(api, p, at('10:10'), { systolicBp: 120 });
  await open(page, p, at('11:00'));
  await expect(worked(page, 4, at('08:10'))).toHaveAttribute('data-value', '63');
  await expect(worked(page, 4, at('08:10'))).toHaveAttribute('data-out-of-range', 'true');
  await expect(worked(page, 4, at('09:10'))).toHaveAttribute('data-value', '65');
  await expect(worked(page, 4, at('09:10'))).not.toHaveAttribute('data-out-of-range', 'true');
  await expect(values(page, 2, at('10:10'))).toHaveAttribute('data-critical-care-value', '120');
  await expect(worked(page, 4, at('10:10')), 'a systolic with no diastolic at its time shows no MAP').toHaveCount(0);
});

test('12. Urine per kg', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await startThroughBackend(api, p, at('07:10'), 80);
  await saveThroughBackend(api, p, at('09:10'), { urineOutput: 30 });
  await saveThroughBackend(api, p, at('10:10'), { urineOutput: 40 });
  await saveThroughBackend(api, p, at('11:05'), { urineOutput: 20 });
  await saveThroughBackend(api, p, at('11:45'), { urineOutput: 20 });
  await open(page, p, at('13:00'));
  await expect(cc(page).locator('[data-critical-care-header-item="weight"]')).toContainText('80 kg');
  await expect(worked(page, 17, at('09:10'))).toHaveAttribute('data-value', '0.37');
  await expect(worked(page, 17, at('09:10'))).toHaveAttribute('data-out-of-range', 'true');
  await expect(worked(page, 17, at('10:10'))).toHaveAttribute('data-value', '0.50');
  await expect(worked(page, 17, at('10:10'))).not.toHaveAttribute('data-out-of-range', 'true');
  await expect(worked(page, 17, at('11:05'))).toHaveAttribute('data-value', '0.50');
  await expect(worked(page, 17, at('11:05'))).not.toHaveAttribute('data-out-of-range', 'true');

  // A patient with no weight on record.
  const q = await madeUpPatient(api);
  await startThroughBackend(api, q, at('07:10'));
  await saveThroughBackend(api, q, at('09:10'), { urineOutput: 30 });
  await open(page, q, at('13:00'));
  const row17 = cc(page).locator('tr[data-critical-care-row="17"]');
  const noWeight = cc(page).locator(
    'tr[data-critical-care-row="17"][data-critical-care-no-weight], tr[data-critical-care-row="17"] [data-critical-care-no-weight]',
  );
  await expect(noWeight.first()).toBeVisible();
  await expect(noWeight.first()).toContainText('no weight recorded');
  await expect(row17.locator('[data-out-of-range="true"]')).toHaveCount(0);
  await expect(worked(page, 17, at('09:10'))).toHaveCount(0);
});

test("13. Not one of the row's values", async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await startThroughBackend(api, p, at('07:10'));
  const oliguria = (await get<{ results: { uuid: string; display: string }[] }>(api, 'concept?q=Oliguria&v=default')).results.find(
    (c) => c.display.toLowerCase() === 'oliguria',
  );
  expect(oliguria, 'the test backend has the concept "Oliguria"').toBeTruthy();
  await saveThroughBackend(api, p, at('09:10'), { consciousness: oliguria?.uuid ?? '' }, { raw: true });
  await open(page, p, at('10:00'));
  const v = cell(page, 11, at('09:10')).locator('[data-critical-care-value]');
  await expect(v).toHaveCount(1);
  await expect(v).toHaveText('Oliguria');
  await expect(v).toHaveAttribute('data-not-a-row-value', 'true');
  await expect(v).not.toHaveAttribute('data-out-of-range', 'true');
  await expect(cc(page).locator('[data-critical-care-not-checked]').first()).toBeVisible();
  await expect(cc(page).locator('[data-critical-care-not-checked]').first()).toContainText(/not checked/i);
});

test('18. The printed column is the table', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await startThroughBackend(api, p, at('07:10'));
  await open(page, p, at('09:00'));
  for (const [i, key] of KEYS.entries()) {
    const row = cc(page).locator(`tr[data-critical-care-row="${String(i + 1)}"]`);
    await expect(row, `row ${String(i + 1)}`).toHaveAttribute('data-key', key);
    await expect(row.locator('td[data-critical-care-range]'), `row ${String(i + 1)} (${key})`).toHaveText(PRINTED[i + 1] ?? '?');
  }
});
