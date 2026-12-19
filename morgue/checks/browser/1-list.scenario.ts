// Scenarios 1 (the app menu), 2 (the mortuary page's band), 3 to 7 and 13: the mortuary page from
// the made-up starting list. Each test has a fresh browser context (the tab's sessionStorage
// empty), the clock fixed at Monday 21 Dec 2026, 10:30, the browser's zone UTC. Nothing is made in
// the backend.
import {
  PLACE,
  SEED_ROWS,
  actionIn,
  appMenuLink,
  closeButton,
  compartment,
  compartments,
  emptyLine,
  expect,
  expectActions,
  expectAttrs,
  expectBand,
  expectIds,
  expectSeedRow,
  expectTabCounts,
  expectTotals,
  field,
  fixClock,
  listPath,
  listTable,
  logIn,
  loosely,
  mg,
  openList,
  openPanel,
  panel,
  pick,
  row,
  saveButton,
  settled,
  showTab,
  tab,
  test,
  total,
  typeInto,
  viewField,
  type Tab,
} from './support.ts';

test('1. The entry is there: "Mortuary" in the app menu opens /openmrs/spa/mortuary on the Awaiting admission tab', async ({ page }) => {
  await fixClock(page);
  await logIn(page);
  await (await appMenuLink(page)).click();
  await expect(page).toHaveURL(new RegExp(`/openmrs/spa/${listPath}/?$`));
  await settled(page, 'list');
  await expect(tab(page, 'awaiting')).toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, 'admitted')).not.toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, 'released')).not.toHaveAttribute('aria-selected', 'true');
  await expect(listTable(page, 'awaiting')).toBeVisible();
  for (const [k, words] of [
    ['awaiting', 'Awaiting admission'],
    ['admitted', 'Admitted'],
    ['released', 'Released'],
  ] as [Tab, string][])
    await expect(tab(page, k)).toContainText(loosely(words));
});

test('2. The mocked band on the mortuary page, on each tab and with each side panel open; "Close" closes without asking', async ({ page }) => {
  await openList(page);
  await expectBand(page, 'list');
  const panels: [Tab, string, 'admit' | 'release' | 'view'][] = [
    ['awaiting', 'MB-01', 'admit'],
    ['awaiting', 'MB-02', 'view'],
    ['admitted', 'MB-03', 'release'],
    ['admitted', 'MB-06', 'release'],
    ['admitted', 'MB-04', 'view'],
    ['released', 'MB-12', 'view'],
  ];
  for (const [t, id, kind] of panels) {
    await showTab(page, t);
    await expectBand(page, 'list');
    const p = await openPanel(page, id, kind);
    await expectBand(page, 'list');
    if (kind === 'admit') await pick(field(p, 'compartment'), 'MC-01');
    if (kind === 'release') await typeInto(field(p, 'collectorName'), 'Made-up Mockrelative');
    if (kind === 'view') await expect(saveButton(p), 'View is read only').toHaveCount(0);
    await expect(closeButton(p)).toContainText(loosely('Close'));
    await closeButton(p).click();
    await expect(panel(page), `${kind} on ${id} closed by "Close", no question asked`).toHaveCount(0);
    await expect(page.locator('[role="dialog"], [role="alertdialog"]').filter({ visible: true })).toHaveCount(0);
  }
  await expectBand(page, 'list');
});

test('3. The totals: Awaiting admission 2, Held 8, Free places 4 of 12, Released in the last 7 days 1; tab counts 2, 8, 2', async ({ page }) => {
  await openList(page);
  await expectTotals(page, { awaiting: 2, held: 8, free: 4, places: 12, released7: 1 });
  await expect(total(page, 'awaiting')).toContainText(loosely('Awaiting admission'));
  await expect(total(page, 'held')).toContainText(loosely('Held'));
  await expect(total(page, 'free')).toContainText(loosely('Free places'));
  await expect(mg(page)).toContainText(loosely('Free places 4 of 12'));
  await expect(total(page, 'released7')).toContainText(loosely('Released in the last 7 days'));
  await expectTabCounts(page, 2, 8, 2);
});

test('4. The compartments in order: 1 (2 of 3; T-1198, T-1203), 2 (2 of 3), 3 (1 of 3), 4 (3 of 3, "Full")', async ({ page }) => {
  await openList(page);
  await expect.poll(() => compartments(page).evaluateAll((cs) => cs.map((c) => c.getAttribute('data-mg-compartment')))).toEqual(['MC-01', 'MC-02', 'MC-03', 'MC-04']);
  const want: [string, string, string, string, string, string, string[]][] = [
    ['MC-01', 'Compartment 1', '2', '1', 'available', 'MB-04 MB-03', ['T-1198', 'T-1203']],
    ['MC-02', 'Compartment 2', '2', '1', 'available', 'MB-05 MB-07', ['T-1187', 'T-1195']],
    ['MC-03', 'Compartment 3', '1', '2', 'available', 'MB-06', ['T-1160']],
    ['MC-04', 'Compartment 4', '3', '0', 'full', 'MB-08 MB-09 MB-10', ['T-1200', 'T-1201', 'T-1202']],
  ];
  for (const [id, name, heldN, free, state, bodyIds, tags] of want) {
    const c = compartment(page, id);
    await expectAttrs(c, { held: heldN, capacity: '3', free, state, 'body-ids': bodyIds }, id);
    await expect(c).toContainText(name);
    await expect(c).toContainText(loosely(`${heldN} of 3 held`));
    for (const t of tags) await expect(c).toContainText(t);
    if (state === 'full') await expect(c).toContainText(/Full/);
    else await expect(c).not.toContainText(/Full|Over capacity/);
  }
});

test('5. Awaiting admission: MB-01 then MB-02; MB-01 died Mon 21 Dec 2026, 06:50, waited "3 h 20 min"; MB-02 cause "Not recorded", "35 min"; Admit and View', async ({ page }) => {
  await openList(page);
  await showTab(page, 'awaiting');
  await expectIds(listTable(page, 'awaiting'), ['MB-01', 'MB-02'], 'Awaiting admission (L1)');
  for (const id of ['MB-01', 'MB-02']) await expectSeedRow(page, id);
  const mb01 = row(page, 'MB-01');
  for (const w of ['Asha Mockpatient', 'MOCK-3001', '71', 'Mon 21 Dec 2026, 06:50', 'In this hospital', 'Congestive heart failure', '07:10', '3 h 20 min']) await expect(mb01).toContainText(loosely(w));
  const mb02 = row(page, 'MB-02');
  for (const w of ['Kassim Mockpatient', 'MOCK-3002', 'Mon 21 Dec 2026, 09:40', 'Brought in dead', 'Not recorded', '09:55', '35 min']) await expect(mb02).toContainText(loosely(w));
  for (const id of ['MB-01', 'MB-02']) await expectActions(row(page, id), ['admit', 'view'], id);
});

test('6. Admitted: MB-04, MB-03, MB-05, MB-07, MB-06, MB-08, MB-09, MB-10; days and bands; MB-06 a police case, OB/112/2026; Release and View', async ({ page }) => {
  await openList(page);
  await showTab(page, 'admitted');
  const order = ['MB-04', 'MB-03', 'MB-05', 'MB-07', 'MB-06', 'MB-08', 'MB-09', 'MB-10'];
  await expectIds(listTable(page, 'admitted'), order, 'Admitted (L2)');
  for (const id of order) {
    await expectSeedRow(page, id);
    const [, , , , , , , , tag, , days] = SEED_ROWS[id]!;
    await expect(row(page, id)).toContainText(loosely(`Day ${days}`));
    await expect(row(page, id)).toContainText(tag);
    await expectActions(row(page, id), ['release', 'view'], id);
  }
  await expect(row(page, 'MB-06')).toContainText(loosely('Police case'));
  await expect(row(page, 'MB-06')).toContainText('OB/112/2026');
  for (const id of order.filter((x) => x !== 'MB-06')) await expect(row(page, id)).not.toContainText(/Police case/);
  await expect(row(page, 'MB-04')).toContainText(loosely('Compartment 1'));
  await expect(row(page, 'MB-03')).toContainText(loosely('Sun 20 Dec 2026, 22:15'));
});

test('7. Released: MB-11 then MB-12; released Sun 20 Dec 2026, 14:00 and Sun 13 Dec 2026, 10:00; 4 and 5 days; who collected; only View', async ({ page }) => {
  await openList(page);
  await showTab(page, 'released');
  await expectIds(listTable(page, 'released'), ['MB-11', 'MB-12'], 'Released (L3)');
  for (const id of ['MB-11', 'MB-12']) await expectSeedRow(page, id);
  for (const w of ['Rose Mockpatient', 'Sun 20 Dec 2026, 14:00', 'Mwajuma Mockrelative', 'Child']) await expect(row(page, 'MB-11')).toContainText(loosely(w));
  for (const w of ['Samuel Mockpatient', 'Sun 13 Dec 2026, 10:00', 'Esther Mockrelative', 'Partner or spouse']) await expect(row(page, 'MB-12')).toContainText(loosely(w));
  await expect(row(page, 'MB-11')).toContainText(/\b4\b/);
  await expect(row(page, 'MB-12')).toContainText(/\b5\b/);
  for (const id of ['MB-11', 'MB-12']) await expectActions(row(page, id), ['view'], id);
  await expect(emptyLine(page, 'released')).toHaveCount(0);
});

test('13. View on MB-12: every part of a released police case; no Admit or Release. View on MB-01 offers Admit; on MB-04, Release', async ({ page }) => {
  await openList(page);
  await showTab(page, 'released');
  const v = await openPanel(page, 'MB-12', 'view');
  const parts: [string, string[]][] = [
    ['deceased', ['Samuel Mockpatient', 'MOCK-3012']],
    ['death', ['Wed 9 Dec 2026, 19:00']],
    ['notified', ['Wed 9 Dec 2026, 20:00', 'Clinician Mock A']],
    ['admission', ['Wed 9 Dec 2026, 21:00', 'Attendant Mock C', 'Compartment 1', 'T-1150']],
    ['police', ['OB/098/2026']],
    ['days', ['5']],
    ['release', ['Sun 13 Dec 2026, 10:00', 'Attendant Mock C']],
    ['collector', ['Esther Mockrelative', 'Partner or spouse', 'MOCKID-40877', '+254700000222']],
    ['permit', ['BP-MOCK-0088']],
    ['note', ['Police inquiry closed.']],
  ];
  for (const [name, words] of parts) for (const w of words) await expect(viewField(v, name), `view ${name}`).toContainText(loosely(w));
  await expect(viewField(v, 'place')).toContainText(/home/i);
  await expect(viewField(v, 'police')).toContainText(/cleared/i);
  await expect(actionIn(v, 'admit'), 'no Admit').toHaveCount(0);
  await expect(actionIn(v, 'release'), 'no Release').toHaveCount(0);
  await expect(saveButton(v), 'read only').toHaveCount(0);
  await closeButton(v).click();
  await expect(panel(page)).toHaveCount(0);

  await showTab(page, 'awaiting');
  const v1 = await openPanel(page, 'MB-01', 'view');
  for (const name of ['deceased', 'death', 'place', 'notified']) await expect(viewField(v1, name), `MB-01 view ${name}`).toHaveCount(1);
  for (const name of ['admission', 'police', 'days', 'release', 'collector', 'permit', 'note']) await expect(viewField(v1, name), `MB-01 has no ${name}`).toHaveCount(0);
  await expect(viewField(v1, 'death')).toContainText(loosely('Congestive heart failure'));
  await expect(actionIn(v1, 'release')).toHaveCount(0);
  await actionIn(v1, 'admit').click();
  await expect(panel(page, 'admit')).toBeVisible();
  await expect(panel(page, 'admit')).toHaveAttribute('data-id', 'MB-01');
  await expect(panel(page, 'view')).toHaveCount(0);
  await closeButton(panel(page, 'admit')).click();

  await showTab(page, 'admitted');
  const v4 = await openPanel(page, 'MB-04', 'view');
  for (const name of ['deceased', 'death', 'place', 'notified', 'admission', 'days']) await expect(viewField(v4, name), `MB-04 view ${name}`).toHaveCount(1);
  for (const name of ['police', 'release', 'collector', 'permit', 'note']) await expect(viewField(v4, name), `MB-04 has no ${name}`).toHaveCount(0);
  await expect(viewField(v4, 'days')).toContainText('3');
  await expect(actionIn(v4, 'admit')).toHaveCount(0);
  await actionIn(v4, 'release').click();
  await expect(panel(page, 'release')).toBeVisible();
  await expect(panel(page, 'release')).toHaveAttribute('data-id', 'MB-04');
  await expect(row(page, 'MB-04')).toHaveAttribute('data-place', PLACE.hospital);
});
