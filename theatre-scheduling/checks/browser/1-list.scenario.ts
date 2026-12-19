// Scenarios 1 (the app menu), 2 (the list's band), 3 to 8 and 26: the theatre list from the
// made-up starting list. Each test has a fresh browser context (the tab's sessionStorage empty),
// the clock fixed at Monday 21 Dec 2026, 10:30 on the clinic's clock. Nothing is made in the
// backend.
import {
  REASON,
  SEED_ROWS,
  TODAY,
  actionIn,
  appMenuLink,
  closeButton,
  dateInput,
  emptyLine,
  expect,
  expectActions,
  expectAttrs,
  expectBand,
  expectDay,
  expectIds,
  expectSeedRow,
  field,
  fixClock,
  listPath,
  logIn,
  loosely,
  nextDay,
  notice,
  noticeDate,
  openList,
  openPanel,
  panel,
  pick,
  prevDay,
  row,
  save,
  section,
  sections,
  settled,
  showDay,
  siteUrl,
  test,
  tick,
  todayButton,
  withSettings,
} from './support.ts';

test('1. The entry is there: "Theatre list" in the app menu opens the list on Mon 21 Dec 2026, "Today" off', async ({ page }) => {
  await fixClock(page);
  await logIn(page);
  await (await appMenuLink(page)).click();
  await expect(page).toHaveURL(new RegExp(`/openmrs/spa/${listPath}/?$`));
  await settled(page, 'list');
  await expect(dateInput(page)).toHaveAttribute('type', 'date');
  await expect(dateInput(page)).toHaveValue(TODAY);
  await expect(todayButton(page)).toBeDisabled();
  await expect(prevDay(page)).toBeVisible();
  await expect(nextDay(page)).toBeVisible();
});

test('2. The mocked band on the list, in every state, with each side panel open; "Close" closes without asking', async ({ page }) => {
  await openList(page);
  await expectBand(page, 'list');
  const panels: [string, 'intoTheatre' | 'outOfTheatre' | 'postpone' | 'cancel' | 'view' | 'rebook'][] = [
    ['TB-03', 'intoTheatre'],
    ['TB-02', 'outOfTheatre'],
    ['TB-03', 'postpone'],
    ['TB-03', 'cancel'],
    ['TB-01', 'view'],
    ['TB-07', 'view'],
    ['TB-07', 'rebook'],
  ];
  for (const [id, kind] of panels) {
    const p = await openPanel(page, id, kind);
    await expectBand(page, 'list');
    if (kind === 'intoTheatre') await tick(field(p, 'identity'));
    if (kind === 'postpone') await pick(field(p, 'reason'), REASON.declined);
    await closeButton(p).click();
    await expect(panel(page), `${kind} closed by "Close", no question asked`).toHaveCount(0);
    await expect(page.locator('[role="dialog"], [role="alertdialog"]').filter({ visible: true })).toHaveCount(0);
  }
  await showDay(page, '2026-12-26');
  await expectBand(page, 'list');
  await showDay(page, '2026-12-18');
  await expectBand(page, 'list');
});

test('3. The starting list: three sections in order, each with its bookings in order and their statuses', async ({ page }) => {
  await openList(page);
  await expect.poll(() => sections(page).evaluateAll((ss) => ss.map((s) => s.getAttribute('data-ts-theatre')))).toEqual(['T1', 'T2', 'MT']);
  await expect(section(page, 'T1')).toContainText('Theatre 1');
  await expect(section(page, 'T2')).toContainText('Theatre 2');
  await expect(section(page, 'MT')).toContainText('Minor theatre');
  await expectIds(section(page, 'T1'), ['TB-01', 'TB-02', 'TB-03', 'TB-04'], 'Theatre 1');
  await expectIds(section(page, 'T2'), ['TB-05', 'TB-06', 'TB-07', 'TB-08'], 'Theatre 2');
  await expectIds(section(page, 'MT'), ['TB-09'], 'Minor theatre');
  for (const id of Object.keys(SEED_ROWS).filter((i) => SEED_ROWS[i]![0] === TODAY)) await expectSeedRow(page, id);
  for (const t of ['T1', 'T2', 'MT']) await expect(section(page, t).locator('table[data-ts-list]')).toHaveCount(1);
  // What a row shows (item 5), on three of them.
  const tb03 = row(page, 'TB-03');
  for (const w of ['11:00', '13:00', '120', 'Rehema Mockpatient', 'MOCK-2003', 'F', '47', 'Total abdominal hysterectomy', 'Elective', 'Surgeon Mock B', 'Spinal', 'Booked']) {
    await expect(tb03, `TB-03 shows ${w}`).toContainText(loosely(w));
  }
  const tb02 = row(page, 'TB-02');
  for (const w of ['Baraka Mockpatient', 'MOCK-2002', 'Exploratory laparotomy', 'Emergency', 'In theatre', 'since 09:25']) await expect(tb02, `TB-02 shows ${w}`).toContainText(loosely(w));
  await expect(row(page, 'TB-01')).toContainText(loosely('Done'));
  await expect(row(page, 'TB-01')).toContainText(/in\s*08:05[\s\S]*out\s*09:20/);
  await expect(row(page, 'TB-07')).toContainText(loosely('Postponed'));
  await expect(row(page, 'TB-07')).toContainText(loosely('Supplies not available'));
  await expect(row(page, 'TB-08')).toContainText(loosely('Cancelled'));
  await expect(row(page, 'TB-08')).toContainText(loosely('Patient declined'));
});

test('4. How much is booked (U1): Theatre 1 4 cases, 360 of 540, 67 %; Theatre 2 2, 45, 8 %; Minor theatre 1, 30 of 300, 10 %', async ({ page }) => {
  await openList(page);
  await expectAttrs(section(page, 'T1'), { cases: '4', 'booked-minutes': '360', 'hours-minutes': '540', percent: '67', closed: 'false' }, 'Theatre 1');
  await expectAttrs(section(page, 'T2'), { cases: '2', 'booked-minutes': '45', 'hours-minutes': '540', percent: '8', closed: 'false' }, 'Theatre 2');
  await expectAttrs(section(page, 'MT'), { cases: '1', 'booked-minutes': '30', 'hours-minutes': '300', percent: '10', closed: 'false' }, 'Minor theatre');
  await expect(section(page, 'T1')).toContainText(loosely('6 h 0 min of 9 h 0 min booked (67 %)'));
  await expect(section(page, 'T2')).toContainText(loosely('45 min of 9 h 0 min booked (8 %)'));
  await expect(section(page, 'MT')).toContainText(loosely('30 min of 5 h 0 min booked (10 %)'));
  await expect(section(page, 'T1')).toContainText(/08:00\s*[–-]\s*17:00/);
  await expect(section(page, 'MT')).toContainText(/08:00\s*[–-]\s*13:00/);
});

test('5. Flags: TB-02 over by 5 min, TB-06 late by 1 h 30 min, TB-03, TB-04 and TB-09 none', async ({ page }) => {
  await openList(page);
  await expectAttrs(row(page, 'TB-02'), { flag: 'over', 'flag-minutes': '5' }, 'TB-02');
  await expect(row(page, 'TB-02')).toContainText(loosely('over by 5 min'));
  await expectAttrs(row(page, 'TB-06'), { flag: 'late', 'flag-minutes': '90' }, 'TB-06');
  await expect(row(page, 'TB-06')).toContainText(loosely('late by 1 h 30 min'));
  for (const id of ['TB-01', 'TB-03', 'TB-04', 'TB-05', 'TB-07', 'TB-08', 'TB-09']) await expectAttrs(row(page, id), { flag: '', 'flag-minutes': '' }, id);
  for (const id of ['TB-03', 'TB-04', 'TB-09']) await expect(row(page, id)).not.toContainText(/over by|late by|left open/);
});

test('6. Earlier days left open: the notice, its link to 18 Dec, TB-12 there; gone on every day once TB-12 is cancelled', async ({ page }) => {
  await openList(page);
  await expectAttrs(notice(page), { count: '1' }, 'the notice');
  await expect(notice(page)).toContainText(loosely('1 booking on an earlier day is still marked Booked: Fri 18 Dec 2026.'));
  await expect(notice(page).locator('[data-ts-open-date]')).toHaveCount(1);
  await noticeDate(page, '2026-12-18').click();
  await expectDay(page, '2026-12-18');
  await expectIds(section(page, 'T2'), ['TB-12'], 'Theatre 2 on 18 Dec');
  await expectSeedRow(page, 'TB-12');
  await expectAttrs(row(page, 'TB-12'), { flag: 'open', 'flag-minutes': '' }, 'TB-12');
  await expect(row(page, 'TB-12')).toContainText(loosely('left open since Fri 18 Dec'));
  await expectActions(row(page, 'TB-12'), ['postpone', 'cancel', 'view'], 'TB-12');
  await expect(notice(page), 'the notice on the earlier day too').toHaveCount(1);
  const p = await openPanel(page, 'TB-12', 'cancel');
  await pick(field(p, 'reason'), REASON.didNotAttend);
  await save(page, p);
  await expectAttrs(row(page, 'TB-12'), { status: 'cancelled', flag: '' }, 'TB-12 cancelled');
  await expect(notice(page), 'no notice on 18 Dec').toHaveCount(0);
  for (const d of [TODAY, '2026-12-22']) {
    await showDay(page, d);
    await expect(notice(page), `no notice on ${d}`).toHaveCount(0);
  }
});

test('7. Other days: 22 Dec, Saturday 26 Dec closed, "Today" back', async ({ page }) => {
  await openList(page);
  await nextDay(page).click();
  await expectDay(page, '2026-12-22');
  await expect(todayButton(page)).toBeEnabled();
  await expectIds(section(page, 'T1'), ['TB-10', 'TB-11'], 'Theatre 1 on 22 Dec');
  for (const id of ['TB-10', 'TB-11']) {
    await expectSeedRow(page, id);
    await expectActions(row(page, id), ['postpone', 'cancel', 'view'], `${id} (I1: no Into theatre)`);
  }
  for (const t of ['T2', 'MT']) {
    await expect(emptyLine(section(page, t))).toBeVisible();
    await expect(emptyLine(section(page, t))).toContainText(loosely('No booking.'));
    await expectIds(section(page, t), [], t);
  }
  await expect(section(page, 'T1').locator('[data-ts-empty]')).toHaveCount(0);
  await showDay(page, '2026-12-26');
  for (const t of ['T1', 'T2', 'MT']) {
    await expectAttrs(section(page, t), { closed: 'true', cases: '0', percent: '' }, `${t} on Saturday`);
    await expect(section(page, t)).toContainText(loosely('Closed for elective lists on Saturdays'));
    await expect(section(page, t)).not.toContainText(/booked \(\s*\d+\s*%\)/);
  }
  await todayButton(page).click();
  await expectDay(page, TODAY);
  await expect(todayButton(page)).toBeDisabled();
  await prevDay(page).click();
  await expectDay(page, '2026-12-20');
  await todayButton(page).click();
  await expectDay(page, TODAY);
});

test('8. The actions (A1) on 21 Dec', async ({ page }) => {
  await openList(page);
  for (const id of ['TB-01', 'TB-05', 'TB-08']) await expectActions(row(page, id), ['view'], id);
  await expectActions(row(page, 'TB-02'), ['outOfTheatre', 'view'], 'TB-02');
  for (const id of ['TB-03', 'TB-04', 'TB-06', 'TB-09']) await expectActions(row(page, id), ['intoTheatre', 'postpone', 'cancel', 'view'], id);
  await expectActions(row(page, 'TB-07'), ['rebook', 'view'], 'TB-07');
  await expect(actionIn(row(page, 'TB-07'), 'rebook')).toBeVisible();
});

test('26. The late setting: with lateStartMinutes 120, TB-06 has no flag', async ({ page }) => {
  const served = await withSettings(page, { lateStartMinutes: 120 });
  await openList(page);
  await expectAttrs(row(page, 'TB-06'), { flag: '', 'flag-minutes': '' }, `TB-06 (a served settings file held the module's: ${String(served())})`);
  await expect(row(page, 'TB-06')).not.toContainText(/late by/);
  await expectAttrs(row(page, 'TB-02'), { flag: 'over', 'flag-minutes': '5' }, 'TB-02 still over');
  await page.goto(`${siteUrl}${listPath}`);
  await settled(page, 'list');
  await expectAttrs(row(page, 'TB-06'), { flag: '' }, 'TB-06 after a reload');
});
