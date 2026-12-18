// Scenarios 5 to 9: recording.
import { backend, col, discardChanges, discardWarning, labourEncounters, lc, logIn, madeUpPatient, open, panel, record, enter, settings, siteUrl, startRecord, test, expect, values, valueAt, field, type Woman } from './support.ts';
import type { Page } from '@playwright/test';

let w: Woman;
test.beforeEach(async ({ page }) => {
  await logIn(page);
  w = await madeUpPatient(await backend());
});

async function started(page: Page, now: string): Promise<void> {
  await open(page, w, now);
  await startRecord(page, { diagnosedAt: '06:00', dilatation: '5', parity: '1' });
}
const allValues = (page: Page) => lc(page).locator('[data-labour-care-value]');

test('5. Only what is filled in is saved', async ({ page }) => {
  const api = await backend();
  await started(page, '06:40');
  const before = await allValues(page).count();
  await record(page, '06:30', { baselineFhr: '140', contractionsPer10Min: '3' });
  await expect(values(page, 5, col('06:30'))).toHaveAttribute('data-labour-care-value', '140');
  await expect(values(page, 17, col('06:30'))).toHaveAttribute('data-labour-care-value', '3');
  await expect(allValues(page)).toHaveCount(before + 2);

  const s = await settings(api);
  const encounters = await labourEncounters(api, w);
  expect(encounters).toHaveLength(2);
  const entry = encounters.find((e) => !e.obs.some((o) => o.concept.uuid === s.concepts['activeLabourDiagnosed']));
  expect(entry?.visit?.uuid).toBe(w.visitUuid);
  const saved = (entry?.obs ?? []).filter((o) => !o.voided);
  expect(saved).toHaveLength(2);
  expect(saved.map((o) => [o.concept.uuid, Number(o.value)]).sort()).toEqual(
    [[s.concepts['baselineFhr'], 140], [s.concepts['contractionsPer10Min'], 3]].sort(),
  );
});

test('5. Only what is filled in is saved: a field left empty', async ({ page }) => {
  const api = await backend();
  await started(page, '06:40');
  const before = await allValues(page).count();
  await record(page, '06:30', { baselineFhr: '150' });
  await expect(values(page, 5, col('06:30'))).toHaveAttribute('data-labour-care-value', '150');
  await expect(values(page, 17, col('06:30'))).toHaveCount(0);
  await expect(allValues(page)).toHaveCount(before + 1);
  const s = await settings(api);
  const entry = (await labourEncounters(api, w)).find((e) => !e.obs.some((o) => o.concept.uuid === s.concepts['activeLabourDiagnosed']));
  expect((entry?.obs ?? []).filter((o) => !o.voided).map((o) => [o.concept.uuid, Number(o.value)])).toEqual([[s.concepts['baselineFhr'], 150]]);
});

test('6. The time of observation places it', async ({ page }) => {
  await started(page, '08:10');
  await record(page, '07:30', { baselineFhr: '150' });
  await expect(valueAt(page, 5, '150', '07:30')).toHaveCount(1);
  await expect(values(page, 5, col('07:30'))).toHaveCount(1);
  await expect(values(page, 5, col('08:00'))).toHaveCount(0);
});

test('7. Impossible values are refused, alarming ones are not', async ({ page }) => {
  const api = await backend();
  await started(page, '08:10');
  for (const [name, typed, time] of [
    ['baselineFhr', 'abc', '08:00'],
    ['baselineFhr', '400', '08:00'],
    ['observedAt', '140', '08:30'], // a time of observation in the future
  ] as const) {
    const p = await enter(page, time, { baselineFhr: name === 'observedAt' ? typed : typed });
    await expect(p.locator(`[data-labour-care-field-error="${name}"]`)).toBeVisible();
    await expect(p.locator(`[data-labour-care-field-error="${name}"]`)).not.toBeEmpty();
    await p.locator('[data-labour-care-save]').click();
    await expect(p.locator('[data-labour-care-save-refused]')).toBeVisible();
    await expect(p).toBeVisible();
    await p.locator('[data-labour-care-cancel]').click();
    // Amendment 2, rule P4: "Cancel" on a touched form raises O3's warning; discarding closes it.
    await expect(discardWarning(page)).toBeVisible();
    await discardChanges(page).click();
    await expect(p).toBeHidden();
  }
  expect(await labourEncounters(api, w)).toHaveLength(1);
  await record(page, '08:00', { baselineFhr: '60' });
  await expect(valueAt(page, 5, '60', '08:00')).toHaveAttribute('data-alert', 'true');
});

test('8. A failed save loses nothing', async ({ page }) => {
  const api = await backend();
  await started(page, '07:10');
  const before = await allValues(page).count();
  await page.route(/\/ws\/rest\/v1\/encounter$/, (route) =>
    route.request().method() === 'POST' ? route.fulfill({ status: 500, json: { error: { message: 'refused by the check' } } }) : route.continue(),
  );
  const p = await enter(page, '07:00', { baselineFhr: '150', contractionsPer10Min: '4' });
  await p.locator('[data-labour-care-save]').click();
  await expect(p.locator('[data-labour-care-save-failed]')).toBeVisible();
  await expect(p).toBeVisible();
  await expect(field(p, 'baselineFhr')).toHaveValue('150');
  await expect(field(p, 'contractionsPer10Min')).toHaveValue('4');
  await expect(field(p, 'observedAt')).toHaveValue(col('07:00'));
  await expect(allValues(page)).toHaveCount(before);
  await expect(valueAt(page, 5, '150', '07:00')).toHaveCount(0);
  expect(await labourEncounters(api, w)).toHaveLength(1);
});

test('9. It is seen in O3\'s vitals', async ({ page }) => {
  await started(page, '07:10');
  await record(page, '07:00', { pulse: '96', systolicBp: '128', diastolicBp: '84', temperature: '36.9' });
  await page.goto(`${siteUrl}patient/${w.uuid}/chart/Vitals & Biometrics`);
  const main = page.locator('main, [role="main"]').first();
  await expect(main).toContainText('96', { timeout: 30_000 });
  await expect(main).toContainText(/128\s*\/\s*84/);
  await expect(main).toContainText('36.9');
});
