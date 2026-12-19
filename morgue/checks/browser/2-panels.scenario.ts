// Scenarios 8 to 11, 14 and 22: admitting and releasing on the mortuary page, the refusals of A2
// and R1 as the panels show them, the setting requireBurialPermit, and the mock kept across a
// reload and reset. Each test has a fresh browser context, the clock fixed at Monday 21 Dec 2026,
// 10:30, the browser's zone UTC. Nothing is made in the backend.
import {
  LOAD,
  PLACE,
  REL,
  backendWrites,
  closeButton,
  compartment,
  expect,
  expectAccepted,
  expectActions,
  expectAttrs,
  expectBand,
  expectIds,
  expectNotRefused,
  expectRefused,
  expectSeedRow,
  expectTabCounts,
  expectTotals,
  field,
  fieldError,
  fillAdmit,
  fillRelease,
  inputOf,
  listTable,
  loosely,
  openList,
  openPanel,
  optionValues,
  panel,
  pick,
  radio,
  resetButton,
  row,
  save,
  saveButton,
  settled,
  showTab,
  test,
  theUser,
  tick,
  typeInto,
  valueOf,
  viewField,
  withSettings,
} from './support.ts';
import type { Page } from '@playwright/test';

/** Scenario 8: Admit on MB-01, Compartment 3, tag T-1204, saved. */
async function admitMB01(page: Page): Promise<void> {
  await showTab(page, 'awaiting');
  const p = await openPanel(page, 'MB-01', 'admit');
  await fillAdmit(p, { compartment: 'MC-03', tag: 'T-1204' });
  await expectAccepted(p);
  await save(page, p);
}

/** A release's other answers, given: Parent, MOCKID-61203, "0700 000 333", BP-MOCK-0102. */
const others = { name: 'Zuhura Mockrelative', relationship: REL.parent, idNumber: 'MOCKID-61203', phone: '0700 000 333', permit: 'BP-MOCK-0102' };

test('8. Admit on MB-01: starts at now and as notified; Compartment 4 disabled, "Full"; compartment and tag required; then Compartment 3, T-1204, Day 1, the totals and Compartment 3 at 2 of 3', async ({ page }) => {
  await openList(page);
  const writes = backendWrites(page);
  await showTab(page, 'awaiting');
  const p = await openPanel(page, 'MB-01', 'admit');
  for (const w of ['Asha Mockpatient', 'MOCK-3001', 'Mon 21 Dec 2026, 06:50', 'In this hospital']) await expect(p).toContainText(loosely(w));
  expect(await valueOf(field(p, 'admittedAt'))).toBe(LOAD);
  await expect(await inputOf(field(p, 'admittedAt'))).toHaveAttribute('type', 'datetime-local');
  expect(await valueOf(field(p, 'placeOfDeath'))).toBe(PLACE.hospital);
  expect(await optionValues(field(p, 'placeOfDeath')), 'placesOfDeath').toEqual(Object.values(PLACE));
  await expect(field(p, 'compartment').locator('input[type="radio"]:checked'), 'no compartment chosen').toHaveCount(0);
  await expect.poll(() => field(p, 'compartment').locator('input[type="radio"]').evaluateAll((is) => is.map((i) => (i as HTMLInputElement).value))).toEqual(['MC-01', 'MC-02', 'MC-03', 'MC-04']);
  await expect(radio(field(p, 'compartment'), 'MC-04')).toBeDisabled();
  for (const id of ['MC-01', 'MC-02', 'MC-03']) await expect(radio(field(p, 'compartment'), id)).toBeEnabled();
  await expect(field(p, 'compartment')).toContainText(/Full/);
  await expect(field(p, 'compartment')).toContainText(loosely('Compartment 4 · 3 of 3 held'));
  await expect(field(p, 'compartment')).toContainText(loosely('Compartment 3 · 1 of 3 held'));
  await expectRefused(p, 'compartment', 'required');
  await expectRefused(p, 'tagNumber', 'required');
  for (const name of ['admittedAt', 'placeOfDeath', 'policeReference']) await expectNotRefused(p, name);
  await expect(fieldError(p, 'compartment')).toContainText(loosely('Required.'));
  await expect(await inputOf(field(p, 'policeCase')), 'not a police case at first').not.toBeChecked();
  await expect(field(p, 'policeReference'), 'no reference until a police case').toHaveCount(0);
  await expect(saveButton(p)).toBeDisabled();
  await expect(saveButton(p)).toContainText(loosely('Admit'));
  await fillAdmit(p, { compartment: 'MC-03', tag: 'T-1204' });
  await expectAccepted(p);
  await save(page, p);

  await expectTotals(page, { awaiting: 1, held: 9, free: 3, places: 12, released7: 1 });
  await expectTabCounts(page, 1, 9, 2);
  await expectAttrs(compartment(page, 'MC-03'), { held: '2', capacity: '3', free: '1', state: 'available', 'body-ids': 'MB-06 MB-01' }, 'Compartment 3');
  await expect(compartment(page, 'MC-03')).toContainText(loosely('2 of 3 held'));
  await expect(compartment(page, 'MC-03')).toContainText('T-1204');
  await showTab(page, 'admitted');
  await expectIds(listTable(page, 'admitted'), ['MB-04', 'MB-03', 'MB-05', 'MB-07', 'MB-06', 'MB-01', 'MB-08', 'MB-09', 'MB-10'], 'MB-01 after MB-06');
  await expectAttrs(row(page, 'MB-01'), { status: 'admitted', compartment: 'MC-03', tag: 'T-1204', 'admitted-at': LOAD, days: '1', band: 'short', police: 'false', place: PLACE.hospital, 'waited-minutes': '' }, 'MB-01');
  await expect(row(page, 'MB-01')).toContainText(loosely('Day 1'));
  await expectActions(row(page, 'MB-01'), ['release', 'view'], 'MB-01');
  const v = await openPanel(page, 'MB-01', 'view');
  await expect(viewField(v, 'admission')).toContainText(await theUser());
  expect(writes(), 'nothing saved to the backend (rule 4)').toEqual([]);
});

test('9. Admit on MB-02: 09:39 beforeDeath, 09:40 and 10:30 accepted, 10:31 future; " t-1203 " duplicate with MB-03, "T-1190" accepted; a police case needs its reference', async ({ page }) => {
  await openList(page);
  await showTab(page, 'awaiting');
  const p = await openPanel(page, 'MB-02', 'admit');
  expect(await valueOf(field(p, 'placeOfDeath'))).toBe(PLACE.broughtInDead);
  await fillAdmit(p, { compartment: 'MC-02', tag: 'T-1205' });
  await expectAccepted(p);
  const times: [string, string | null][] = [
    ['2026-12-21T09:39', 'beforeDeath'],
    ['2026-12-21T09:40', null],
    ['2026-12-21T10:31', 'future'],
    ['2026-12-21T10:30', null],
  ];
  for (const [t, reason] of times) {
    await typeInto(field(p, 'admittedAt'), t);
    if (reason) await expectRefused(p, 'admittedAt', reason);
    else await expectAccepted(p);
    if (reason === 'beforeDeath') await expect(fieldError(p, 'admittedAt')).toContainText(loosely('Before the time of death (Mon 21 Dec 2026, 09:40).'));
    if (reason === 'future') await expect(fieldError(p, 'admittedAt')).toContainText(loosely('In the future.'));
  }
  await typeInto(field(p, 'tagNumber'), ' t-1203 ');
  await expectRefused(p, 'tagNumber', 'duplicate', 'MB-03');
  await expect(fieldError(p, 'tagNumber')).toContainText(loosely("Tag T-1203 is already on Fatuma Mockpatient's body."));
  await typeInto(field(p, 'tagNumber'), 'T-1190');
  await expectAccepted(p);
  await tick(field(p, 'policeCase'));
  await expect(field(p, 'policeReference')).toHaveCount(1);
  await expectRefused(p, 'policeReference', 'required');
  await typeInto(field(p, 'policeReference'), 'OB/120/2026');
  await expectAccepted(p);
  await typeInto(field(p, 'admittedAt'), '2026-12-21T09:39');
  await typeInto(field(p, 'tagNumber'), 'T-1203');
  await expectRefused(p, 'admittedAt', 'beforeDeath');
  await expectRefused(p, 'tagNumber', 'duplicate', 'MB-03');
  await typeInto(field(p, 'admittedAt'), '2026-12-21T09:40');
  await expectRefused(p, 'tagNumber', 'duplicate', 'MB-03');
  await typeInto(field(p, 'tagNumber'), 'T-1190');
  await expectAccepted(p);
});

test('10. Release on MB-03: starts at now; five fields required, no clearance; 22:14 beforeAdmission, 22:15 accepted, 10:31 future; Other needs words; phone invalid; saved: first of Released, 2 days, "Other: Cousin"; the totals; Compartment 1 at 1 of 3', async ({ page }) => {
  await openList(page);
  const writes = backendWrites(page);
  await showTab(page, 'admitted');
  const p = await openPanel(page, 'MB-03', 'release');
  for (const w of ['Fatuma Mockpatient', 'MOCK-3003', 'Compartment 1', 'T-1203', 'Sun 20 Dec 2026, 22:15', 'Day 2']) await expect(p).toContainText(loosely(w));
  expect(await valueOf(field(p, 'releasedAt'))).toBe(LOAD);
  await expect(await inputOf(field(p, 'releasedAt'))).toHaveAttribute('type', 'datetime-local');
  for (const name of ['collectorName', 'relationship', 'idNumber', 'phone', 'permitNumber']) await expectRefused(p, name, 'required');
  for (const name of ['releasedAt', 'relationshipOther', 'policeCleared']) await expectNotRefused(p, name);
  await expect(field(p, 'policeCleared'), 'no police clearance asked').toHaveCount(0);
  await expect(field(p, 'relationshipOther'), 'no words until Other').toHaveCount(0);
  expect(await optionValues(field(p, 'relationship')), 'relationships').toEqual(Object.values(REL));
  await expect(saveButton(p)).toContainText(loosely('Release body'));
  const times: [string, string | null][] = [
    ['2026-12-20T22:14', 'beforeAdmission'],
    ['2026-12-20T22:15', null],
    ['2026-12-21T10:31', 'future'],
    ['2026-12-21T10:30', null],
  ];
  for (const [t, reason] of times) {
    await typeInto(field(p, 'releasedAt'), t);
    if (reason) await expectRefused(p, 'releasedAt', reason);
    else await expectNotRefused(p, 'releasedAt');
  }
  await fillRelease(p, { relationship: REL.other });
  await expect(field(p, 'relationshipOther')).toHaveCount(1);
  await expectRefused(p, 'relationshipOther', 'required');
  await fillRelease(p, { other: 'Cousin' });
  await expectNotRefused(p, 'relationshipOther');
  await fillRelease(p, { phone: '07000000' });
  await expectRefused(p, 'phone', 'invalid');
  await fillRelease(p, { phone: '0700 000 333' });
  await expectNotRefused(p, 'phone');
  await fillRelease(p, { name: 'Zuhura Mockrelative', idNumber: 'MOCKID-61203', permit: 'BP-MOCK-0102' });
  await expectAccepted(p);
  await save(page, p);

  await expectTotals(page, { awaiting: 2, held: 7, free: 5, places: 12, released7: 2 });
  await expectTabCounts(page, 2, 7, 3);
  await expectAttrs(compartment(page, 'MC-01'), { held: '1', free: '2', state: 'available', 'body-ids': 'MB-04' }, 'Compartment 1');
  await expect(compartment(page, 'MC-01')).toContainText(loosely('1 of 3 held'));
  await showTab(page, 'released');
  await expectIds(listTable(page, 'released'), ['MB-03', 'MB-11', 'MB-12'], 'MB-03 first');
  await expectAttrs(row(page, 'MB-03'), { status: 'released', 'released-at': LOAD, days: '2', band: '', collector: 'Zuhura Mockrelative' }, 'MB-03');
  await expect(row(page, 'MB-03')).toContainText('Zuhura Mockrelative');
  await expect(row(page, 'MB-03')).toContainText(loosely('Other: Cousin'));
  await expectActions(row(page, 'MB-03'), ['view'], 'MB-03');
  expect(writes(), 'nothing saved to the backend (rule 4)').toEqual([]);
});

test('11. Release a police case: MB-06 shows OB/112/2026 and the clearance, required until ticked; saved; View shows "Police case OB/112/2026, cleared"', async ({ page }) => {
  await openList(page);
  await showTab(page, 'admitted');
  const p = await openPanel(page, 'MB-06', 'release');
  await expect(p).toContainText('OB/112/2026');
  await expect(field(p, 'policeCleared')).toHaveCount(1);
  await expect(p).toContainText(loosely('Police have cleared the body for release'));
  await expectRefused(p, 'policeCleared', 'required');
  await fillRelease(p, others);
  await expectRefused(p, 'policeCleared', 'required');
  await fillRelease(p, { cleared: true });
  await expectAccepted(p);
  await save(page, p);
  await showTab(page, 'released');
  await expectAttrs(row(page, 'MB-06'), { status: 'released', police: 'true', days: '9', band: '' }, 'MB-06');
  const v = await openPanel(page, 'MB-06', 'view');
  await expect(viewField(v, 'police')).toContainText(loosely('Police case'));
  await expect(viewField(v, 'police')).toContainText('OB/112/2026');
  await expect(viewField(v, 'police')).toContainText(/cleared/i);
});

test('14. No burial permit asked: with requireBurialPermit false, the release panel has no permit field; saved with every other answer; no permit in View', async ({ page }) => {
  const served = await withSettings(page, { requireBurialPermit: false });
  await openList(page);
  await showTab(page, 'admitted');
  const p = await openPanel(page, 'MB-03', 'release');
  await expect(field(p, 'permitNumber'), `no permit field (a served settings file held the module's: ${String(served())})`).toHaveCount(0);
  await expectNotRefused(p, 'permitNumber');
  await fillRelease(p, { name: others.name, relationship: others.relationship, idNumber: others.idNumber, phone: others.phone });
  await expectAccepted(p);
  await save(page, p);
  await showTab(page, 'released');
  await expectAttrs(row(page, 'MB-03'), { status: 'released' }, 'MB-03');
  const v = await openPanel(page, 'MB-03', 'view');
  await expect(viewField(v, 'collector')).toContainText('Zuhura Mockrelative');
  await expect(viewField(v, 'permit'), 'no burial permit recorded').toHaveCount(0);
});

test('22. Kept, and reset: after scenario 8 a reload keeps MB-01 admitted; "Reset mocked list" puts the starting list back and closes the open panel', async ({ page }) => {
  await openList(page);
  await admitMB01(page);
  await page.reload();
  await settled(page, 'list');
  await showTab(page, 'admitted');
  await expectAttrs(row(page, 'MB-01'), { status: 'admitted', compartment: 'MC-03', tag: 'T-1204' }, 'MB-01 after a reload');
  await expectTotals(page, { awaiting: 1, held: 9, free: 3, places: 12, released7: 1 });
  const v = await openPanel(page, 'MB-04', 'view');
  await expect(v).toBeVisible();
  await expectBand(page, 'list');
  await resetButton(page).click();
  await expect(panel(page), 'the reset closes the panel').toHaveCount(0);
  await expect(page.locator('[data-mg]')).toHaveAttribute('data-state', 'ready');
  await expectTotals(page, { awaiting: 2, held: 8, free: 4, places: 12, released7: 1 });
  await expectTabCounts(page, 2, 8, 2);
  await expectSeedRow(page, 'MB-01');
  await expectIds(listTable(page, 'awaiting'), ['MB-01', 'MB-02'], 'Awaiting admission after the reset');
  await page.reload();
  await settled(page, 'list');
  await expectSeedRow(page, 'MB-01');
  await expectAttrs(compartment(page, 'MC-03'), { held: '1', 'body-ids': 'MB-06' }, 'Compartment 3 after the reset');
  await showTab(page, 'awaiting');
  const a = await openPanel(page, 'MB-01', 'admit');
  await pick(field(a, 'compartment'), 'MC-01');
  await resetButton(page).click();
  await expect(panel(page), 'a half-filled admit panel is closed by the reset too').toHaveCount(0);
});
