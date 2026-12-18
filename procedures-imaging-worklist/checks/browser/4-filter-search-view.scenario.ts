// Scenarios 17 and 18: the kind filter and the search, with the empty lines; and viewing a
// result. Every order is the module's mock, at load = 18 Dec 2026, 10:30, with the clock fixed.
import {
  closeButton,
  empty,
  expect,
  expectCounts,
  expectIds,
  kindButton,
  list,
  open,
  openTab,
  panel,
  quoted,
  row,
  rows,
  search,
  test,
  viewButton,
  viewField,
  type Kind,
} from './support.ts';
import type { Page } from '@playwright/test';

async function chooseKind(page: Page, k: Kind): Promise<void> {
  await kindButton(page, k).click();
  await expect(kindButton(page, k)).toHaveAttribute('aria-pressed', 'true');
  for (const other of (['all', 'procedure', 'imaging'] as const).filter((x) => x !== k)) {
    await expect(kindButton(page, other)).not.toHaveAttribute('aria-pressed', 'true');
  }
}

/** Every row shown is of this kind. */
async function allOfKind(page: Page, kind: 'procedure' | 'imaging'): Promise<void> {
  await expect
    .poll(async () => (await rows(page).evaluateAll((rs) => rs.map((r) => r.getAttribute('data-kind')))).filter((k) => k !== kind))
    .toEqual([]);
}

test.describe('17. The filter and the search', () => {
  test('the page opens on "All" with an empty search', async ({ page }) => {
    await open(page);
    await expect(kindButton(page, 'all')).toHaveAttribute('aria-pressed', 'true');
    await expect(search(page)).toHaveValue('');
  });

  test('"Imaging": 3, 1, 1, 0; "Procedures": 1, 1, 1, 1; the filter stays when the tab changes', async ({ page }) => {
    await open(page);
    await chooseKind(page, 'imaging');
    await expectCounts(page, [3, 1, 1, 0]);
    await expectIds(page, ['MOCK-01', 'MOCK-02', 'MOCK-04']);
    await allOfKind(page, 'imaging');
    await openTab(page, 'done');
    await expect(kindButton(page, 'imaging')).toHaveAttribute('aria-pressed', 'true');
    await expectIds(page, ['MOCK-08']);
    await openTab(page, 'notDone');
    await expect(list(page)).toHaveCount(0);
    await expect(empty(page)).toBeVisible();
    await expect(empty(page)).toContainText('No imaging order marked not done');

    await chooseKind(page, 'procedure');
    await expectCounts(page, [1, 1, 1, 1]);
    await expectIds(page, ['MOCK-09']);
    await openTab(page, 'ordered');
    await expect(kindButton(page, 'procedure')).toHaveAttribute('aria-pressed', 'true');
    await expectIds(page, ['MOCK-03']);
    await openTab(page, 'inProgress');
    await expectIds(page, ['MOCK-05']);

    await chooseKind(page, 'all');
    await expectCounts(page, [4, 2, 2, 1]);
  });

  test('a search by part of the ID, in any case, with "All", keeps every row', async ({ page }) => {
    await open(page);
    for (const s of ['mock-100', 'MOCK-100', 'Mock-100']) {
      await search(page).fill(s);
      await expectCounts(page, [4, 2, 2, 1]);
      await expectIds(page, ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04']);
    }
  });

  test('a search by name: "Zawadi" shows only MOCK-04, counts 1, 0, 0, 0; part of a name in another case too', async ({ page }) => {
    await open(page);
    await search(page).fill('Zawadi');
    await expectCounts(page, [1, 0, 0, 0]);
    await expectIds(page, ['MOCK-04']);
    await search(page).fill('zAWAD');
    await expectCounts(page, [1, 0, 0, 0]);
    await expectIds(page, ['MOCK-04']);
    // By the patient ID alone.
    await search(page).fill('mock-1006');
    await expectCounts(page, [0, 1, 0, 0]);
    await expect(empty(page)).toContainText(new RegExp(`No order waiting to be started matches ${quoted('mock-1006')}`));
    // The search stays when the tab changes.
    await openTab(page, 'inProgress');
    await expect(search(page)).toHaveValue('mock-1006');
    await expectIds(page, ['MOCK-06']);
  });

  test('"Wanjiru" with "Imaging": the empty line names the kind and the search, on each tab; both stay when the tab changes', async ({ page }) => {
    await open(page);
    await chooseKind(page, 'imaging');
    await search(page).fill('Wanjiru');
    await expectCounts(page, [0, 0, 0, 0]);
    await expect(list(page)).toHaveCount(0);
    await expect(empty(page)).toBeVisible();
    await expect(empty(page)).toContainText(new RegExp(`No imaging order waiting to be started matches ${quoted('Wanjiru')}\\.`));

    const lines = { inProgress: 'No imaging order in progress', done: 'No imaging order done', notDone: 'No imaging order marked not done' } as const;
    for (const [t, words] of Object.entries(lines) as [keyof typeof lines, string][]) {
      await openTab(page, t);
      await expect(kindButton(page, 'imaging')).toHaveAttribute('aria-pressed', 'true');
      await expect(search(page)).toHaveValue('Wanjiru');
      await expect(empty(page)).toContainText(new RegExp(`${words} matches ${quoted('Wanjiru')}`));
    }

    await chooseKind(page, 'procedure');
    await expect(empty(page)).toContainText(new RegExp(`No procedure order marked not done matches ${quoted('Wanjiru')}`));
    await chooseKind(page, 'all');
    await expect(empty(page)).toContainText(new RegExp(`No order marked not done matches ${quoted('Wanjiru')}`));
    await search(page).fill('');
    await expectIds(page, ['MOCK-09']);
  });
});

test('18. Viewing a result: MOCK-08, the chest X-ray done 16 Dec 2026', async ({ page }) => {
  await open(page);
  await openTab(page, 'done');
  await viewButton(row(page, 'MOCK-08')).click();
  const v = panel(page, 'view');
  await expect(v).toBeVisible();
  await expect(v).toHaveAttribute('data-id', 'MOCK-08');
  await expect(v).toContainText('Hamisi Mockpatient');
  await expect(v).toContainText('MOCK-1008');
  await expect(v).toContainText('X-ray, chest');
  await expect(v).toContainText('16 Dec 2026');
  await expect(v).toContainText('14:00');
  await expect(v).toContainText(/\bstat\b/i);
  await expect(v).toContainText('Clinician Mock D');
  await expect(v).toContainText(/fever and fast breathing/i);
  await expect(v).toContainText('14:20');
  await expect(v).toContainText('14:45');
  await expect(v).toContainText('Radiographer Mock C');
  await expect(viewField(v, 'study')).toContainText('MOCK-ACC-0008, 1 series, 2 images');
  await expect(viewField(v, 'study')).toContainText(/mocked/i);
  await expect(v).toContainText('No imaging system is connected; the images cannot be opened.');
  await expect(viewField(v, 'findings')).toContainText('Patchy opacity right lower zone. No pleural effusion. Heart size normal.');
  await expect(viewField(v, 'impression')).toContainText('Right lower lobe pneumonia.');
  // Read only: nothing to type into, no Save.
  await expect(v.locator('[data-piw-save]')).toHaveCount(0);
  await expect(v.locator('input:not([type="hidden"]), textarea, select')).toHaveCount(0);
  // The study is never offered to be opened.
  await expect(viewField(v, 'study').locator('a, button')).toHaveCount(0);

  await closeButton(v).click();
  await expect(v).toBeHidden();
  await expectIds(page, ['MOCK-07', 'MOCK-08']);
});
