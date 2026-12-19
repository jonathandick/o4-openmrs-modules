// Scenarios 17 to 19: a setting missing, a save the backend refuses, and the side panel keeping a
// half-filled form while the user moves around the chart. Each makes its own made-up patient and
// people and voids them after.
import {
  addButton,
  backend,
  cancelButton,
  chartPage,
  contactsEmpty,
  contactsTable,
  discardChanges,
  discardWarning,
  endedTable,
  expect,
  fc,
  field,
  formValues,
  inputOf,
  logIn,
  madeUpPatient,
  mode,
  open,
  openAdd,
  pick,
  addForm,
  saveButton,
  saveFailed,
  savedPerson,
  savedRelationships,
  searchAndChoose,
  setSetting,
  settled,
  test,
  testingLine,
  testingOff,
  typeDate,
  typeIds,
  typeText,
  voidMadeUp,
  withSettings,
} from './support.ts';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

async function missing(page: Page, name: string, value: unknown): Promise<void> {
  const p = await madeUpPatient(await backend());
  await withSettings(page, (s) => setSetting(s, name, value));
  await open(page, p);
  await expect(fc(page)).toHaveAttribute('data-state', 'settings-missing');
  await expect(fc(page).locator('[data-fc-missing-setting]')).toHaveCount(1);
  await expect(fc(page).locator(`[data-fc-missing-setting="${name}"]`)).toContainText(name);
  await expect(addButton(page), 'no action').toHaveCount(0);
  await expect(contactsTable(page), 'no list').toHaveCount(0);
  await expect(contactsEmpty(page)).toHaveCount(0);
  await expect(endedTable(page)).toHaveCount(0);
  await expect(testingLine(page)).toHaveCount(0);
  await expect(testingOff(page)).toHaveCount(0);
}

test.describe('17. A setting is missing', () => {
  test('partnerRelationshipTypes empty', async ({ page }) => missing(page, 'partnerRelationshipTypes', []));
  test('concepts.hivTestResult empty', async ({ page }) => missing(page, 'concepts.hivTestResult', ''));
  test('relationshipTypes empty', async ({ page }) => missing(page, 'relationshipTypes', []));
});

/** The backend made to refuse: every new relationship is answered with HTTP 500 and never reaches it. */
async function refuseRelationships(page: Page): Promise<void> {
  await page.route(/\/ws\/rest\/v1\/relationship(\?.*)?$/, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    return route.fulfill({ status: 500, json: { error: { message: 'Refused by the check' } } });
  });
}

test.describe('18. A failed save loses nothing', () => {
  test('Registered here', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    const parent = await madeUpPatient(api, { word: 'parent', birthdate: '1962-02-02' });
    await refuseRelationships(page);
    await open(page, p);
    const form = await openAdd(page);
    await searchAndChoose(form, parent.familyName, parent);
    await pick(field(form, 'relationship'), `${typeIds.parentChild}:A`, 'Parent');
    await typeDate(field(form, 'since'), '2015-03-03');
    const before = await formValues(form);
    await saveButton(form).click();

    await expect(saveFailed(page).first()).toBeVisible({ timeout: 30_000 });
    await expect(saveFailed(page).first(), 'says the contact was not added').toContainText(/not added/i);
    await expect(addForm(page), 'the side panel stays open').toBeVisible();
    expect(await formValues(form), 'its values as they were').toEqual(before);
    await expect(contactsEmpty(page), 'the page unchanged').toBeVisible();
    await expect(contactsTable(page)).toHaveCount(0);
    expect(await savedRelationships(api, p), 'nothing saved').toHaveLength(0);
  });

  test('Not registered: the person made is voided', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await refuseRelationships(page);
    await open(page, p);
    const form = await openAdd(page);
    await mode(form, 'notRegistered');
    await typeText(field(form, 'givenName'), 'Demo');
    await typeText(field(form, 'familyName'), 'Fcrefusedqzkvmw');
    await pick(field(form, 'sex'), 'M', 'Male');
    await pick(field(form, 'relationship'), `${typeIds.partner}:A`, 'Partner');
    const personSaved = page.waitForResponse(
      (r) => /\/ws\/rest\/v1\/person(\?.*)?$/.test(r.url()) && r.request().method() === 'POST',
      { timeout: 30_000 },
    );
    await saveButton(form).click();
    const response = await personSaved;
    expect(response.ok(), 'the person was saved first').toBe(true);
    const { uuid } = (await response.json()) as { uuid: string };

    await expect(saveFailed(page).first()).toBeVisible({ timeout: 30_000 });
    await expect(saveFailed(page).first(), 'says nothing was saved').toContainText(/nothing was saved/i);
    await expect(addForm(page)).toBeVisible();
    await expect.poll(async () => (await savedPerson(api, uuid)).voided, { message: 'the person made is voided', timeout: 30_000 }).toBe(true);
    expect(await savedRelationships(api, p), 'no relationship').toHaveLength(0);
    await expect(contactsEmpty(page)).toBeVisible();
  });
});

test('19. The side panel keeps a half-filled form', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openAdd(page);
  await mode(form, 'notRegistered');
  await typeText(field(form, 'givenName'), 'Demo');
  await typeText(field(form, 'familyName'), 'Fchalffilled');

  await chartPage(page, 'Vitals & Biometrics');
  await chartPage(page, 'Family & contacts');
  await settled(page);
  const kept = addForm(page);
  await expect(kept, 'the panel is still there').toBeVisible({ timeout: 30_000 });
  await expect(kept).toHaveAttribute('data-mode', 'notRegistered');
  await expect(await inputOf(field(kept, 'givenName'))).toHaveValue('Demo');
  await expect(await inputOf(field(kept, 'familyName'))).toHaveValue('Fchalffilled');

  await cancelButton(kept).click();
  await expect(discardWarning(page), "O3's warning before the form is thrown away").toBeVisible();
  await discardChanges(page).click();
  await expect(addForm(page)).toHaveCount(0);
  expect(await savedRelationships(api, p), 'nothing saved').toHaveLength(0);
});
