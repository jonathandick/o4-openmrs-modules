// Scenarios 5, 6, 7, 10, 15 and 20: recording in the side panel.
import type { Page } from '@playwright/test';
import {
  at,
  backend,
  cc,
  chartEncounters,
  discardChanges,
  discardWarning,
  enter,
  enteredValues,
  expect,
  field,
  fill,
  get,
  logIn,
  madeUpPatient,
  open,
  openEntry,
  record,
  sameTime,
  savedValues,
  settings,
  siteUrl,
  startThroughBackend,
  test,
  values,
  type Patient,
} from './support.ts';

let p: Patient;
test.beforeEach(async ({ page }) => {
  await logIn(page);
  const api = await backend();
  p = await madeUpPatient(api); // admitted at 06:00
  await startThroughBackend(api, p, at('07:10'));
});

const openAt = (page: Page, hhmm: string): Promise<void> => open(page, p, at(hhmm));

test('5. Only what is filled in is saved', async ({ page }) => {
  const api = await backend();
  await openAt(page, '10:05');
  await expect(enteredValues(page)).toHaveCount(0);
  await record(page, at('09:40'), { heartRate: '104', urineOutput: '25' });
  await expect(values(page, 1, at('09:40'))).toHaveAttribute('data-critical-care-value', '104');
  await expect(values(page, 15, at('09:40'))).toHaveAttribute('data-critical-care-value', '25');
  await expect(enteredValues(page)).toHaveCount(2);

  const s = await settings(api);
  const encounters = await chartEncounters(api, p);
  expect(encounters).toHaveLength(2);
  const entry = encounters.find((e) => e.obs.length > 0);
  expect(entry?.visit?.uuid).toBe(p.visitUuid);
  const saved = (entry?.obs ?? []).filter((o) => !o.voided);
  expect(saved.map((o) => [o.concept.uuid, Number(o.value)]).sort()).toEqual(
    [[s.concepts['heartRate'], 104], [s.concepts['urineOutput'], 25]].sort(),
  );
  for (const o of saved) expect(sameTime(o.obsDatetime, at('09:40')), 'each with the time of observation').toBe(true);
  // The logged-in provider, under encounterRoleUuid.
  expect(entry?.encounterProviders.map((e) => e.encounterRole.uuid)).toContain(s.encounterRoleUuid);
});

test('6. The time of observation places it', async ({ page }) => {
  await openAt(page, '10:05');
  await record(page, at('09:40'), { heartRate: '88' });
  await expect(values(page, 1, at('09:40'))).toHaveCount(1);
  await expect(values(page, 1, at('09:40'))).toHaveAttribute('data-time', /T09:40$/);
  await expect(values(page, 1, at('10:05'))).toHaveCount(0);
});

test('7. Impossible values are refused, alarming ones are not', async ({ page }) => {
  const api = await backend();
  const s = await settings(api);
  const fio2 = await get<{ hiAbsolute?: number | null; lowAbsolute?: number | null }>(api, `concept/${String(s.concepts['fio2'])}?v=full`);
  await openAt(page, '10:05');
  const cases: { name: string; values: Record<string, string>; observedAt: number; says?: string }[] = [
    { name: 'heartRate', values: { heartRate: 'abc' }, observedAt: at('10:00') },
    // FiO2 as a fraction, and over 100: refused as typed, naming the dictionary's limits (rule D3).
    { name: 'fio2', values: { fio2: '0.4' }, observedAt: at('10:00'), says: String(fio2.hiAbsolute ?? 100) },
    { name: 'fio2', values: { fio2: '120' }, observedAt: at('10:00'), says: String(fio2.hiAbsolute ?? 100) },
    { name: 'observedAt', values: { heartRate: '80' }, observedAt: at('10:30') }, // in the future
    { name: 'observedAt', values: { heartRate: '80' }, observedAt: at('07:00') }, // before the chart's start
  ];
  for (const c of cases) {
    const panel = await enter(page, c.observedAt, c.values);
    const error = panel.locator(`[data-critical-care-field-error="${c.name}"]`);
    await expect(error, `${c.name} ${JSON.stringify(c.values)} is refused`).toBeVisible();
    await expect(error).not.toBeEmpty();
    if (c.says) await expect(error).toContainText(c.says);
    await panel.locator('[data-critical-care-save]').click();
    await expect(panel.locator('[data-critical-care-save-refused]')).toBeVisible();
    await expect(panel).toBeVisible();
    await panel.locator('[data-critical-care-cancel]').click();
    await expect(discardWarning(page)).toBeVisible();
    await discardChanges(page).click();
    await expect(panel).toBeHidden();
  }
  expect(await chartEncounters(api, p), 'nothing was saved').toHaveLength(1);

  await record(page, at('10:00'), { heartRate: '35', spo2: '70' });
  await expect(values(page, 1, at('10:00'))).toHaveAttribute('data-critical-care-value', '35');
  await expect(values(page, 1, at('10:00'))).toHaveAttribute('data-out-of-range', 'true');
  await expect(values(page, 6, at('10:00'))).toHaveAttribute('data-critical-care-value', '70');
  await expect(values(page, 6, at('10:00'))).toHaveAttribute('data-out-of-range', 'true');
});

test('10. Shown before saving', async ({ page }) => {
  const api = await backend();
  await openAt(page, '10:05');
  const panel = await openEntry(page);
  await fill(panel, 'systolicBp', '104');
  await expect(field(panel, 'systolicBp').first()).toHaveAttribute('data-out-of-range', 'true');
  const range = panel.locator('[data-critical-care-field-range="systolicBp"]');
  await expect(range).toBeVisible();
  await expect(range).toContainText('Out of range');
  await expect(range).toContainText('≤110, ≥220');
  await fill(panel, 'diastolicBp', '60');
  await expect(panel.locator('[data-critical-care-map]')).toContainText('75');
  expect(await chartEncounters(api, p), 'nothing saved before "Save"').toHaveLength(1);
});

test('15. A failed save loses nothing', async ({ page }) => {
  const api = await backend();
  await openAt(page, '10:05');
  await page.route(/\/ws\/rest\/v1\/encounter$/, (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 500, json: { error: { message: 'refused by the check' } } })
      : route.continue(),
  );
  const panel = await enter(page, at('10:00'), { heartRate: '96', urineOutput: '40' });
  await panel.locator('[data-critical-care-save]').click();
  await expect(panel.locator('[data-critical-care-save-failed]')).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(field(panel, 'heartRate')).toHaveValue('96');
  await expect(field(panel, 'urineOutput')).toHaveValue('40');
  await expect(enteredValues(page)).toHaveCount(0);
  await expect(cc(page).locator('td[data-critical-care-cell][data-row="21"] [data-value], td[data-critical-care-cell][data-row="21"][data-value]:not([data-value=""])')).toHaveCount(0);
  expect(await savedValues(api, p)).toEqual([]);
});

test("20. Seen in O3's vitals", async ({ page }) => {
  await openAt(page, '10:05');
  await record(page, at('10:00'), {
    heartRate: '96',
    systolicBp: '128',
    diastolicBp: '84',
    respiratoryRate: '18',
    spo2: '97',
    temperature: '36.9',
  });
  await page.goto(`${siteUrl}patient/${p.uuid}/chart/Vitals & Biometrics`);
  const main = page.locator('main, [role="main"]').first();
  await expect(main).toContainText('96', { timeout: 30_000 });
  await expect(main).toContainText(/128\s*\/\s*84/);
  await expect(main).toContainText('18');
  await expect(main).toContainText('97');
  await expect(main).toContainText('36.9');
});
