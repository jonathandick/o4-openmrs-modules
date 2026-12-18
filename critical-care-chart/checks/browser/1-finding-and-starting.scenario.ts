// Scenarios 1 to 4: finding the page, who it is for, starting a chart, a missing setting.
import {
  at,
  backend,
  cc,
  chartAddress,
  chartEncounters,
  chartPage,
  column,
  expect,
  fill,
  leftMenu,
  logIn,
  madeUpPatient,
  open,
  sameTime,
  settings,
  siteUrl,
  stamp,
  startChart,
  test,
  withSettings,
  day,
} from './support.ts';

test.beforeEach(async ({ page }) => {
  await logIn(page);
});

test('1. Not admitted, nothing to start', async ({ page }) => {
  const api = await backend();
  const notAdmitted = await madeUpPatient(api, { admittedAt: null });
  await open(page, notAdmitted, at('09:00'));
  await expect(cc(page)).toHaveAttribute('data-state', 'not-admitted');
  await expect(cc(page)).toContainText(/admitted patient/i);
  await expect(cc(page).locator('[data-critical-care-start]')).toHaveCount(0);

  const noVisit = await madeUpPatient(api, { visit: false });
  await open(page, noVisit, at('09:00'));
  await expect(cc(page)).toHaveAttribute('data-state', 'no-visit');
  await expect(cc(page)).toContainText(/visit/i);
  await expect(cc(page).locator('[data-critical-care-start]')).toHaveCount(0);
});

test('2. Admitted, the start is offered (and the entry is in the chart\'s left menu)', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await page.clock.setFixedTime(new Date(at('09:00')));
  await page.goto(`${siteUrl}patient/${p.uuid}/chart`);
  await chartPage(page, 'Critical care chart');
  await expect(page).toHaveURL(chartAddress(p));
  await expect(leftMenu(page).getByRole('link', { name: 'Critical care chart', exact: true })).toBeVisible();
  await expect(cc(page)).toHaveAttribute('data-state', 'not-started', { timeout: 30_000 });
  await expect(cc(page)).toContainText('No critical care chart for this visit');
  await expect(cc(page).locator('[data-critical-care-start]')).toHaveText(/Start critical care chart/);
});

test('3. Starting saves a header', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api); // admitted at 06:00
  await open(page, p, at('16:20'));

  // The start is not before the admission: "Start chart" is off and says why.
  await cc(page).locator('[data-critical-care-start]').click();
  const form = cc(page).locator('[data-critical-care-start-form]');
  await fill(form, 'startAt', stamp(at('05:30')));
  await expect(form.locator('[data-critical-care-start-save]')).toBeDisabled();
  await expect(form.locator('[data-critical-care-start-reason]')).toBeVisible();
  await expect(form.locator('[data-critical-care-start-reason]')).not.toBeEmpty();
  await page.goto(chartAddress(p)); // a fresh page, nothing saved
  await expect(cc(page)).toHaveAttribute('data-state', 'not-started', { timeout: 30_000 });

  await startChart(page, at('07:40'), '80');

  const s = await settings(api);
  const saved = await chartEncounters(api, p);
  expect(saved).toHaveLength(1);
  expect(sameTime(saved[0]?.encounterDatetime, at('07:40')), 'dated 07:40').toBe(true);
  expect(saved[0]?.visit?.uuid).toBe(p.visitUuid);
  const obs = (saved[0]?.obs ?? []).filter((o) => !o.voided);
  expect(obs.map((o) => [o.concept.uuid, Number(o.value)])).toEqual([[s.concepts['weight'], 80]]);

  const header = (name: string) => cc(page).locator(`[data-critical-care-header-item="${name}"]`);
  await expect(header('startAt')).toHaveAttribute('data-value', stamp(at('07:40')));
  await expect(header('startAt')).toContainText('07:40');
  await expect(header('admittedAt')).toHaveAttribute('data-value', stamp(at('06:00')));
  await expect(header('admittedAt')).toContainText('06:00');
  await expect(header('weight')).toContainText('80 kg');
  await expect(header('now')).toHaveAttribute('data-value', stamp(at('16:20')));

  // The day runs 07:00 to 06:59: 24 clock-hour columns, and the page opens at the current hour.
  await expect(cc(page).locator('[data-critical-care-day]')).toHaveAttribute('data-start', `${day}T07:00`);
  const columns = cc(page).locator('table[data-critical-care-grid] th[data-critical-care-column]');
  await expect(columns).toHaveCount(24);
  await expect(columns.first()).toHaveAttribute('data-critical-care-column', column(at('07:00')));
  await expect(columns.last()).toHaveAttribute('data-critical-care-column', column(at('06:00', 1)));
  await expect(cc(page).locator(`th[data-critical-care-column="${column(at('16:20'))}"]`)).toBeInViewport();
});

test('4. A missing setting stops it', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  for (const name of ['concepts.peep', 'dischargeEncounterTypeUuid']) {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await withSettings(page, { drop: [name] });
    await open(page, p, at('09:00'));
    await expect(cc(page)).toHaveAttribute('data-state', 'settings-missing');
    await expect(cc(page).locator(`[data-critical-care-missing-setting="${name}"]`)).toBeVisible();
    await expect(cc(page).locator(`[data-critical-care-missing-setting="${name}"]`)).toContainText(name);
    await expect(cc(page).locator('[data-critical-care-start]')).toHaveCount(0);
  }
});
