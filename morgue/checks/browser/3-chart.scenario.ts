// Scenarios 1 (the chart entry), 2 (the chart's band, in every state), 15 to 21, and rule C1's coded
// cause: the "Mortuary" page of a made-up patient's chart, the death read from the backend, the
// admit and release panels there, and a body admitted there on the mortuary page. Each test makes
// its own made-up patient through the REST API (and, where the scenario says so, records them as
// deceased there) and voids it after; the module saves nothing to the patient. Fresh browser
// context, the clock fixed at Monday 21 Dec 2026, 10:30, the browser's zone UTC.
import {
  CODED_CAUSE,
  LOAD,
  MADE_UP_CAUSE,
  PLACE,
  REL,
  admitToMortuary,
  appMenuLink,
  backendWrites,
  chartEntry,
  chartError,
  chartRelease,
  chartState,
  chartUrl,
  compartment,
  conceptName,
  deathPart,
  expect,
  expectAccepted,
  expectActions,
  expectAttrs,
  expectBand,
  expectIds,
  expectNothingOffered,
  expectNotRefused,
  expectRefused,
  expectTotals,
  failDeathRead,
  field,
  fillAdmit,
  fillRelease,
  fixClock,
  listPath,
  listTable,
  logIn,
  loosely,
  madeUpPatient,
  mg,
  mismatch,
  openChart,
  openFromChart,
  panel,
  recordDeath,
  row,
  rowsIn,
  save,
  settled,
  showTab,
  test,
  theUser,
  typeInto,
  unrecordDeath,
  valueOf,
  voidMadeUp,
  type Patient,
} from './support.ts';
import type { Page } from '@playwright/test';

test.afterEach(async () => voidMadeUp());

/** The chart's death part shows the backend's death: data-dead, data-death-at, data-cause. */
async function expectDeath(page: Page, dead: boolean, deathAt: string, cause: string): Promise<void> {
  await expectAttrs(deathPart(page), { dead: String(dead), 'death-at': deathAt, cause }, 'the death, as recorded');
}

/** Scenario 16's admission from the chart: Compartment 2, now, T-1300, in this hospital; MB-13 saved. */
async function admit16(page: Page, p: Patient): Promise<void> {
  const f = await openFromChart(page, 'admitToMortuary', '');
  await fillAdmit(f, { compartment: 'MC-02', admittedAt: LOAD, tag: 'T-1300', place: PLACE.hospital });
  await expectAccepted(f);
  await save(page, f);
  await expect(row(page, 'MB-13'), 'MB-13 on the chart page').toHaveCount(1);
  await expect(row(page, 'MB-13')).toHaveAttribute('data-patient-key', p.uuid);
}

/** A made-up patient recorded deceased at 18 Dec 2026, 22:40 (UTC), with the spec's non-coded cause, the chart opened. */
async function deceased16(page: Page): Promise<Patient> {
  const p = await madeUpPatient();
  await recordDeath(p, '2026-12-18T22:40');
  await openChart(page, p);
  return p;
}

test('1. The chart entry: "Mortuary" in the left menu opens the module’s chart page', async ({ page }) => {
  const p = await madeUpPatient();
  await fixClock(page);
  await logIn(page);
  await page.goto(`${chartUrl(p).replace(/\/mortuary$/, '')}`);
  await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
  await chartEntry(page).click();
  await expect(page).toHaveURL(new RegExp(`/patient/${p.uuid}/chart/mortuary/?$`));
  await settled(page, 'chart');
  await expectBand(page, 'chart');
});

test('15. Not recorded as deceased: the notice, "Not recorded as deceased." with no time or cause, nothing offered', async ({ page }) => {
  const p = await madeUpPatient();
  await openChart(page, p);
  await expectBand(page, 'chart');
  await expectDeath(page, false, '', '');
  await expect(deathPart(page)).toContainText(loosely('Not recorded as deceased.'));
  await expect(deathPart(page)).not.toContainText(/Died|Cause:/);
  await expectAttrs(chartState(page), { state: 'notDeceased' }, 'the chart state');
  await expect(mg(page)).toContainText(loosely('This patient is not recorded as deceased.'));
  await expect(mg(page)).toContainText(loosely('A body is admitted to the mortuary only for a patient whose record says they have died.'));
  await expectNothingOffered(page);
  await expect(listTable(page, 'patient')).toHaveCount(0);
  await expect(mismatch(page)).toHaveCount(0);
  await expect(chartError(page)).toHaveCount(0);
});

test('16. Deceased, admit: "Died Fri 18 Dec 2026, 22:40", the cause, "Not in the mortuary."; the panel starts with no place; 22:39 beforeDeath; admitted to Compartment 2, T-1300, Day 1, "Release body"', async ({ page }) => {
  const p = await deceased16(page);
  const writes = backendWrites(page);
  await expectBand(page, 'chart');
  await expectDeath(page, true, '2026-12-18T22:40', MADE_UP_CAUSE);
  await expect(deathPart(page)).toContainText(loosely('Died Fri 18 Dec 2026, 22:40'));
  await expect(deathPart(page)).toContainText(loosely(`Cause: ${MADE_UP_CAUSE}`));
  await expectAttrs(chartState(page), { state: 'notInMortuary' }, 'the chart state');
  await expect(mg(page)).toContainText(loosely('Not in the mortuary.'));
  await expect(admitToMortuary(page)).toContainText(loosely('Admit to mortuary'));
  await expect(chartRelease(page)).toHaveCount(0);
  await expect(listTable(page, 'patient')).toHaveCount(0);

  const f = await openFromChart(page, 'admitToMortuary', '');
  await expectBand(page, 'chart');
  await expect(f).toContainText(p.name);
  await expect(f).toContainText(p.identifier);
  expect(await valueOf(field(f, 'placeOfDeath')), 'no place of death at first').toBe('');
  await expectRefused(f, 'placeOfDeath', 'required');
  expect(await valueOf(field(f, 'admittedAt')), 'admitted at starts as now').toBe(LOAD);
  await typeInto(field(f, 'admittedAt'), '2026-12-18T22:39');
  await expectRefused(f, 'admittedAt', 'beforeDeath');
  await typeInto(field(f, 'admittedAt'), '2026-12-18T22:40');
  await expectNotRefused(f, 'admittedAt');
  await fillAdmit(f, { compartment: 'MC-02', admittedAt: LOAD, tag: 'T-1300', place: PLACE.hospital });
  await expectAccepted(f);
  await save(page, f);

  await expectBand(page, 'chart');
  await expectAttrs(chartState(page), { state: 'admitted' }, 'the chart state');
  await expectIds(listTable(page, 'patient'), ['MB-13'], "the patient's record");
  await expectAttrs(
    row(page, 'MB-13'),
    { status: 'admitted', 'patient-key': p.uuid, compartment: 'MC-02', tag: 'T-1300', 'admitted-at': LOAD, 'notified-at': LOAD, 'death-at': '2026-12-18T22:40', place: PLACE.hospital, days: '1', band: 'short', police: 'false', 'released-at': '', collector: '' },
    'MB-13',
  );
  await expect(rowsIn(listTable(page, 'patient')).locator('[data-mg-admit], [data-mg-release], [data-mg-view]'), 'the chart’s row has no action of its own').toHaveCount(0);
  for (const w of ['Compartment 2', 'T-1300', 'Mon 21 Dec 2026, 10:30', 'Day 1']) await expect(mg(page)).toContainText(loosely(w));
  await expect(mg(page)).toContainText(await theUser());
  await expect(chartRelease(page)).toContainText(loosely('Release body'));
  await expect(admitToMortuary(page)).toHaveCount(0);
  await expect(mismatch(page)).toHaveCount(0);
  expect(writes(), 'nothing saved to the backend (rule 4)').toEqual([]);
});

test('17. From the chart to the list: MB-13 in Compartment 2 after MB-07, with the chart patient; Compartment 2 3 of 3, "Full"; Held 9', async ({ page }) => {
  const p = await deceased16(page);
  await admit16(page, p);
  await (await appMenuLink(page)).click();
  await expect(page).toHaveURL(new RegExp(`/openmrs/spa/${listPath}/?$`));
  await settled(page, 'list');
  await expectTotals(page, { awaiting: 2, held: 9, free: 3, places: 12, released7: 1 });
  await expectAttrs(compartment(page, 'MC-02'), { held: '3', capacity: '3', free: '0', state: 'full', 'body-ids': 'MB-05 MB-07 MB-13' }, 'Compartment 2');
  await expect(compartment(page, 'MC-02')).toContainText(/Full/);
  await expect(compartment(page, 'MC-02')).toContainText('T-1300');
  await showTab(page, 'admitted');
  await expectIds(listTable(page, 'admitted'), ['MB-04', 'MB-03', 'MB-05', 'MB-07', 'MB-13', 'MB-06', 'MB-08', 'MB-09', 'MB-10'], 'MB-13 after MB-07');
  await expectAttrs(row(page, 'MB-13'), { status: 'admitted', compartment: 'MC-02', tag: 'T-1300', 'patient-key': p.uuid, days: '1', band: 'short' }, 'MB-13');
  await expect(row(page, 'MB-13')).toContainText(p.name);
  await expect(row(page, 'MB-13')).toContainText(p.identifier);
  await expectActions(row(page, 'MB-13'), ['release', 'view'], 'MB-13');
});

test('18. Chart: release: Neema Mockrelative, Sibling, MOCKID-70001, "0711 000 444", BP-MOCK-0200: Released Mon 21 Dec 2026, 10:30, 1 day held; nothing offered', async ({ page }) => {
  const p = await deceased16(page);
  await admit16(page, p);
  const r = await openFromChart(page, 'release', 'MB-13');
  await expectBand(page, 'chart');
  expect(await valueOf(field(r, 'releasedAt'))).toBe(LOAD);
  await fillRelease(r, { releasedAt: LOAD, name: 'Neema Mockrelative', relationship: REL.sibling, idNumber: 'MOCKID-70001', phone: '0711 000 444', permit: 'BP-MOCK-0200' });
  await expectAccepted(r);
  await save(page, r);
  await expectBand(page, 'chart');
  await expectAttrs(chartState(page), { state: 'released' }, 'the chart state');
  await expectAttrs(row(page, 'MB-13'), { status: 'released', 'released-at': LOAD, days: '1', band: '', collector: 'Neema Mockrelative' }, 'MB-13');
  for (const w of ['Mon 21 Dec 2026, 10:30', 'Neema Mockrelative', 'Sibling', 'MOCKID-70001', '0711 000 444', 'BP-MOCK-0200']) await expect(mg(page)).toContainText(loosely(w));
  await expect(mg(page)).toContainText(await theUser());
  await expectNothingOffered(page);
  await expect(panel(page)).toHaveCount(0);
});

test('19. Chart: no time of death: "Time of death not recorded"; admitted at 1 Dec 2026, 00:00 not refused for the time', async ({ page }) => {
  const p = await madeUpPatient();
  await recordDeath(p, null);
  await openChart(page, p);
  await expectBand(page, 'chart');
  await expectDeath(page, true, '', MADE_UP_CAUSE);
  await expect(deathPart(page)).toContainText(loosely('Time of death not recorded'));
  await expectAttrs(chartState(page), { state: 'notInMortuary' }, 'the chart state');
  const f = await openFromChart(page, 'admitToMortuary', '');
  await typeInto(field(f, 'admittedAt'), '2026-12-01T00:00');
  await expectNotRefused(f, 'admittedAt');
  await fillAdmit(f, { compartment: 'MC-01', tag: 'T-1301', place: PLACE.hospital });
  await expectAccepted(f);
});

test('20. Chart: the death cannot be read (HTTP 500): "Could not read this patient’s record of death. …", the band, nothing offered', async ({ page }) => {
  const p = await madeUpPatient();
  await recordDeath(p, '2026-12-18T22:40');
  const failed = await failDeathRead(page, p);
  await openChart(page, p, 'error');
  expect(failed(), 'the death was asked for, and failed').toBeGreaterThan(0);
  await expect(chartError(page)).toBeVisible();
  await expect(chartError(page)).toContainText(loosely("Could not read this patient's record of death."));
  await expect(chartError(page)).toContainText(loosely('Nothing can be recorded here until it is read.'));
  await expectBand(page, 'chart');
  await expectNothingOffered(page);
  await expect(panel(page)).toHaveCount(0);
});

test('21. Chart: a record held, the death no longer recorded: on reload, the admitted record, the amber notice, "Release body" still offered', async ({ page }) => {
  const p = await deceased16(page);
  await admit16(page, p);
  await unrecordDeath(p);
  await page.reload();
  await settled(page, 'chart');
  await expectBand(page, 'chart');
  await expectDeath(page, false, '', '');
  await expect(deathPart(page)).toContainText(loosely('Not recorded as deceased.'));
  await expectAttrs(chartState(page), { state: 'admitted' }, 'the chart state');
  await expectAttrs(row(page, 'MB-13'), { status: 'admitted', compartment: 'MC-02', tag: 'T-1300' }, 'MB-13');
  await expect(mismatch(page)).toBeVisible();
  await expect(mismatch(page)).toContainText(loosely("This patient's record no longer says they have died."));
  await expect(mismatch(page)).toContainText(loosely('Check the record before releasing the body.'));
  await expect(chartRelease(page)).toContainText(loosely('Release body'));
  await expect(admitToMortuary(page)).toHaveCount(0);
  const r = await openFromChart(page, 'release', 'MB-13');
  await expectBand(page, 'chart');
  await expect(r).toBeVisible();
});

test('C1. Chart: a coded cause is shown by its name ("Cause: <name>")', async ({ page }) => {
  const name = await conceptName(CODED_CAUSE);
  const p = await madeUpPatient();
  await recordDeath(p, '2026-12-18T22:40', CODED_CAUSE);
  await openChart(page, p);
  await expectDeath(page, true, '2026-12-18T22:40', name);
  await expect(deathPart(page)).toContainText(loosely(`Cause: ${name}`));
});
