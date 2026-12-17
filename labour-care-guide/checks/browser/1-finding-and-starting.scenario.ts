// Scenarios 1 to 4 and 23: finding it, starting a record, a missing setting.
import { backend, col, field, labourEncounters, lc, logIn, madeUpPatient, open, settings, siteUrl, startRecord, test, expect, values, fill } from './support.ts';

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

test('1. The entry is there', async ({ page }) => {
  const api = await backend();
  const w = await madeUpPatient(api);
  await page.goto(`${siteUrl}patient/${w.uuid}/chart`);
  const entry = page.getByRole('link', { name: 'Labour care', exact: true });
  await expect(entry).toBeVisible({ timeout: 60_000 });
  await entry.click();
  await expect(page).toHaveURL(/\/chart\/labour-care$/);
  await expect(lc(page)).toHaveAttribute('data-state', 'not-started', { timeout: 30_000 });
  await expect(lc(page).locator('[data-labour-care-none]')).toHaveText('No labour care record for this visit');
  await expect(lc(page).locator('[data-labour-care-start]')).toHaveText('Start labour care record');
});

test('2. No visit, nothing to start', async ({ page }) => {
  const api = await backend();
  const w = await madeUpPatient(api, { visit: false });
  await open(page, w, '08:00');
  await expect(lc(page)).toHaveAttribute('data-state', 'no-visit');
  await expect(lc(page).locator('[data-labour-care-no-visit]')).toContainText(/visit/i);
  await expect(lc(page).locator('[data-labour-care-start]')).toHaveCount(0);
  await expect(lc(page).locator('[data-labour-care-start-form]')).toHaveCount(0);
});

test('3. Not before 5 cm', async ({ page }) => {
  const api = await backend();
  const w = await madeUpPatient(api);
  await open(page, w, '06:10');
  await lc(page).locator('[data-labour-care-start]').click();
  const form = lc(page).locator('[data-labour-care-start-form]');
  await fill(form, 'diagnosedAt', col('06:00'));
  await fill(form, 'parity', '1');
  await fill(form, 'onset', 'spontaneous');
  await fill(form, 'membranes', 'notRuptured');
  await fill(form, 'dilatation', '4');
  const save = form.locator('[data-labour-care-start-save]');
  await expect(save).toBeDisabled();
  await expect(form.locator('[data-labour-care-start-reason]')).toContainText('5 cm or more');
  await fill(form, 'dilatation', '5');
  await expect(save).toBeEnabled();
  // Nothing was saved while typing.
  expect(await labourEncounters(api, w)).toHaveLength(0);
});

test('4. Starting saves the header', async ({ page }) => {
  const api = await backend();
  const w = await madeUpPatient(api);
  await open(page, w, '06:20');
  await startRecord(page, { diagnosedAt: '06:00', dilatation: '5', parity: '1', onset: 'spontaneous', membranes: 'notRuptured' });

  const header = lc(page).locator('[data-labour-care-header]');
  await expect(header.locator('[data-labour-care-header-item="parity"]')).toHaveAttribute('data-value', '1');
  await expect(header.locator('[data-labour-care-header-item="onset"]')).toHaveAttribute('data-value', 'spontaneous');
  await expect(header.locator('[data-labour-care-header-item="membranes"]')).toHaveAttribute('data-value', 'notRuptured');
  await expect(header.locator('[data-labour-care-header-item="diagnosedAt"]')).toHaveAttribute('data-value', col('06:00'));
  await expect(header.locator('[data-labour-care-header-item="diagnosedAt"]')).toContainText('06:00');
  await expect(header.locator('[data-labour-care-header-item="diagnosedAt"]')).toContainText('5 cm');

  const first = lc(page).locator('table[data-labour-care-grid] th[data-labour-care-column]').first();
  await expect(first).toHaveAttribute('data-labour-care-column', col('06:00'));
  await expect(first).toHaveText('06:00');
  await expect(values(page, 19, col('06:00'))).toHaveAttribute('data-labour-care-value', '5');

  // The backend holds one "Labour care" encounter for the visit, with those observations.
  const s = await settings(api);
  const encounters = await labourEncounters(api, w);
  expect(encounters).toHaveLength(1);
  const e = encounters[0]!;
  expect(e.visit?.uuid).toBe(w.visitUuid);
  const by = (name: string) => e.obs.filter((o) => o.concept.uuid === s.concepts[name] && !o.voided);
  const diagnosed = by('activeLabourDiagnosed');
  expect(diagnosed).toHaveLength(1);
  expect(Date.parse(String(diagnosed[0]!.value))).toBe(Date.parse(`${col('06:00')}:00+03:00`));
  expect(Date.parse(diagnosed[0]!.obsDatetime)).toBe(Date.parse(`${col('06:00')}:00+03:00`));
  expect(by('cervicalDilatation').map((o) => Number(o.value))).toEqual([5]);
  expect(by('parity').map((o) => Number(o.value))).toEqual([1]);
  expect(by('labourOnset').map((o) => (o.value as { uuid: string }).uuid)).toEqual([s.concepts['labourOnsetSpontaneous']]);
  expect(by('rupturedMembranes').map((o) => (o.value as { uuid: string }).uuid)).toEqual([s.concepts['membranesNotRuptured']]);
  expect(by('rupturedMembranesAt')).toHaveLength(0);
});

test('23. A setting is missing', async ({ page }) => {
  // A site where the concept for FHR is not set: the site's settings file, served without it.
  await page.route(/labour-care\.config\.json$/, async (route) => {
    const response = await route.fetch();
    const all = (await response.json()) as Record<string, { concepts: Record<string, string> }>;
    const mine = all['@o4-modules/labour-care'];
    if (mine) delete mine.concepts['baselineFhr'];
    await route.fulfill({ response, json: all });
  });
  const api = await backend();
  const w = await madeUpPatient(api);
  await open(page, w, '08:00');
  await expect(lc(page)).toHaveAttribute('data-state', 'settings-missing');
  await expect(lc(page).locator('[data-labour-care-missing-setting="concepts.baselineFhr"]')).toBeVisible();
  await expect(lc(page).locator('[data-labour-care-missing-setting="concepts.baselineFhr"]')).toContainText('baselineFhr');
  await expect(lc(page).locator('[data-labour-care-start]')).toHaveCount(0);
  await expect(field(lc(page), 'dilatation')).toHaveCount(0);
});
