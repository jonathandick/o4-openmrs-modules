// Scenarios 1 to 6, 16 (what each tab offers) and 19: the entry, the mocked band, the starting
// list, the waiting times and their flags, the setting, a scheduled order once due, the actions
// each tab offers, and a reload. Every order is the module's mock, at load = 18 Dec 2026, 10:30.
import {
  closeButton,
  clinic,
  expect,
  expectBand,
  expectCounts,
  expectIds,
  logIn,
  notDoneButton,
  open,
  openPanel,
  openTab,
  piw,
  recordButton,
  row,
  rows,
  settled,
  siteUrl,
  startButton,
  tab,
  test,
  viewButton,
  withSettings,
} from './support.ts';

test('1. The entry is there: the app menu opens the page on Ordered', async ({ page }) => {
  await page.clock.setFixedTime(clinic('2026-12-18T10:30'));
  await logIn(page);
  const link = page
    .getByRole('link', { name: 'Procedures and imaging', exact: true })
    .or(page.getByRole('menuitem', { name: 'Procedures and imaging', exact: true }));
  if (!(await link.first().isVisible())) await page.getByRole('button', { name: /app menu/i }).first().click();
  await expect(link.first()).toBeVisible();
  await link.first().click();
  await expect(page).toHaveURL(/\/openmrs\/spa\/procedures-imaging\/?$/);
  await settled(page);
  await expect(tab(page, 'ordered')).toHaveAttribute('aria-selected', 'true');
  for (const t of ['inProgress', 'done', 'notDone'] as const) await expect(tab(page, t)).not.toHaveAttribute('aria-selected', 'true');
});

test('2. The mocked band, on every tab and with a side panel open', async ({ page }) => {
  await open(page);
  await expectBand(page);
  for (const t of ['inProgress', 'done', 'notDone', 'ordered'] as const) {
    await openTab(page, t);
    await expectBand(page);
  }
  await openPanel(page, 'MOCK-01', 'notDone');
  await expectBand(page);
  await openTab(page, 'done');
  const view = await openPanel(page, 'MOCK-08', 'view');
  await expectBand(page);
  await closeButton(view).click();
  await expect(view).toBeHidden();
  await expectBand(page);
});

test('3. The starting list: the counts, and Ordered in the order of L1', async ({ page }) => {
  await open(page);
  await expect(tab(page, 'ordered')).toHaveAttribute('aria-selected', 'true');
  await expectCounts(page, [4, 2, 2, 1]);
  await expect(piw(page).locator('table[data-piw-list]')).toHaveAttribute('data-tab', 'ordered');
  await expectIds(page, ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04']);
  const kinds = { 'MOCK-01': 'imaging', 'MOCK-02': 'imaging', 'MOCK-03': 'procedure', 'MOCK-04': 'imaging' };
  const urgencies = { 'MOCK-01': 'STAT', 'MOCK-02': 'ROUTINE', 'MOCK-03': 'ROUTINE', 'MOCK-04': 'ON_SCHEDULED_DATE' };
  for (const [id, kind] of Object.entries(kinds)) {
    await expect(row(page, id)).toHaveAttribute('data-kind', kind);
    await expect(row(page, id)).toHaveAttribute('data-urgency', urgencies[id as keyof typeof urgencies]);
    await expect(row(page, id)).toHaveAttribute('data-status', 'ordered');
  }
  await expect(row(page, 'MOCK-01')).toContainText('Amani Mockpatient');
  await expect(row(page, 'MOCK-01')).toContainText('MOCK-1001');
  await expect(row(page, 'MOCK-01')).toContainText('X-ray, chest');
  await expect(row(page, 'MOCK-01')).toContainText('Cough and fever for 5 days; suspected pneumonia');
  await expect(row(page, 'MOCK-01')).toContainText('Clinician Mock A');

  await openTab(page, 'inProgress');
  await expectIds(page, ['MOCK-05', 'MOCK-06']);
  await openTab(page, 'done');
  await expectIds(page, ['MOCK-07', 'MOCK-08']); // newest done first: MOCK-07 (17 Dec 15:40), then MOCK-08 (16 Dec 14:45)
  await openTab(page, 'notDone');
  await expectIds(page, ['MOCK-09']);
});

test('4. Waiting times and flags at load', async ({ page }) => {
  await open(page);
  const r1 = row(page, 'MOCK-01');
  await expect(r1).toHaveAttribute('data-waiting-minutes', '80');
  await expect(r1).toHaveAttribute('data-over', 'stat');
  await expect(r1).toHaveAttribute('data-not-yet-due', 'false');
  await expect(r1).toContainText('1 h 20 min');
  await expect(r1).toContainText('over 1 h');

  const r2 = row(page, 'MOCK-02');
  await expect(r2).toHaveAttribute('data-waiting-minutes', '1590');
  await expect(r2).toHaveAttribute('data-over', 'routine');
  await expect(r2).toHaveAttribute('data-not-yet-due', 'false');
  await expect(r2).toContainText('26 h 30 min');
  await expect(r2).toContainText('over 24 h');

  const r3 = row(page, 'MOCK-03');
  await expect(r3).toHaveAttribute('data-waiting-minutes', '25');
  await expect(r3).toHaveAttribute('data-over', '');
  await expect(r3).toHaveAttribute('data-not-yet-due', 'false');
  await expect(r3).toContainText('25 min');
  await expect(r3).not.toContainText('over ');

  const r4 = row(page, 'MOCK-04');
  await expect(r4).toHaveAttribute('data-waiting-minutes', '');
  await expect(r4).toHaveAttribute('data-over', '');
  await expect(r4).toHaveAttribute('data-not-yet-due', 'true');
  await expect(r4).toContainText('Scheduled for 22 Dec 2026');
  await expect(r4).toContainText('not yet due');
  await expect(r4).not.toContainText('over ');
});

test('5. With statWaitMinutes 90 in the site\'s settings, MOCK-01 (80 min) is not flagged', async ({ page }) => {
  const served = await withSettings(page, { statWaitMinutes: 90 });
  await open(page);
  const r1 = row(page, 'MOCK-01');
  await expect(r1).toHaveAttribute('data-waiting-minutes', '80');
  await expect(
    r1,
    `MOCK-01 is not flagged with statWaitMinutes 90 (set as O3's temporary settings; a served settings file held the module's settings: ${served() ? 'yes' : 'no'})`,
  ).toHaveAttribute('data-over', '');
  await expect(r1).toContainText('1 h 20 min');
  await expect(r1).not.toContainText('over 1 h');
  // The routine threshold is untouched.
  await expect(row(page, 'MOCK-02')).toHaveAttribute('data-over', 'routine');
});

test('6. A scheduled order once due: on 22 Dec at 01:00, MOCK-04 waits 1 h 0 min, not flagged, among the routine orders', async ({ page }) => {
  await open(page, { running: true });
  await expect(row(page, 'MOCK-04')).toHaveAttribute('data-not-yet-due', 'true');
  await page.clock.pauseAt(clinic('2026-12-22T01:00'));
  const r4 = row(page, 'MOCK-04');
  await expect(r4).toHaveAttribute('data-not-yet-due', 'false');
  await expect(r4).toHaveAttribute('data-waiting-minutes', '60');
  await expect(r4).toHaveAttribute('data-over', '');
  await expect(r4).toContainText('1 h 0 min');
  await expect(r4).not.toContainText('not yet due');
  await expect(r4).not.toContainText('over ');
  await expectIds(page, ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04']);
  // The others have waited on: MOCK-03 from 18 Dec 10:05 to 22 Dec 01:00.
  await expect(row(page, 'MOCK-03')).toHaveAttribute('data-waiting-minutes', String(3 * 24 * 60 + 14 * 60 + 55));
  await expect(row(page, 'MOCK-03')).toHaveAttribute('data-over', 'routine');
});

test('16. What each tab offers: Done only "View", Not done nothing', async ({ page }) => {
  await open(page);
  const offers = async (id: string, o: { start: number; record: number; notDone: number; view: number }) => {
    const r = row(page, id);
    await expect(startButton(r), `${id}: Start`).toHaveCount(o.start);
    await expect(recordButton(r), `${id}: Record result`).toHaveCount(o.record);
    await expect(notDoneButton(r), `${id}: Not done`).toHaveCount(o.notDone);
    await expect(viewButton(r), `${id}: View`).toHaveCount(o.view);
  };
  for (const id of ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04']) await offers(id, { start: 1, record: 0, notDone: 1, view: 0 });
  await openTab(page, 'inProgress');
  for (const id of ['MOCK-05', 'MOCK-06']) await offers(id, { start: 0, record: 1, notDone: 1, view: 0 });
  await openTab(page, 'done');
  for (const id of ['MOCK-07', 'MOCK-08']) await offers(id, { start: 0, record: 0, notDone: 0, view: 1 });
  await openTab(page, 'notDone');
  await offers('MOCK-09', { start: 0, record: 0, notDone: 0, view: 0 });
  await expect(rows(page)).toHaveCount(1);
});

test('19. A reload goes back to the starting list', async ({ page }) => {
  await open(page);
  await startButton(row(page, 'MOCK-03')).click();
  await expectCounts(page, [3, 3, 2, 1]);
  await page.reload();
  await settled(page);
  await expect(page).toHaveURL(new RegExp(`^${siteUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}procedures-imaging/?$`));
  await expectCounts(page, [4, 2, 2, 1]);
  await expectIds(page, ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04']);
  await expect(row(page, 'MOCK-03')).toHaveAttribute('data-status', 'ordered');
  await expect(row(page, 'MOCK-03')).toHaveAttribute('data-started-at', '');
});
