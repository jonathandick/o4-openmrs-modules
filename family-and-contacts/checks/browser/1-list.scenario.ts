// Scenarios 1 to 6: the entry, and the lists the page shows from relationships added through the
// REST API before it is opened. Each makes its own made-up patient and people and voids them after.
import {
  addButton,
  backend,
  chartEntry,
  contactRows,
  contactsEmpty,
  contactsTable,
  doctorType,
  endedRow,
  endedRows,
  endedTable,
  expect,
  logIn,
  loose,
  madeUpPatient,
  madeUpPerson,
  open,
  othersLine,
  ready,
  relate,
  row,
  rowsOf,
  settled,
  shown,
  siteUrl,
  test,
  testingLine,
  testingOff,
  typeIds,
  voidMadeUp,
  type Person,
} from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

/** K5's order for current rows: by name, without regard to case. */
const byName = (ps: Person[]): string[] =>
  [...ps].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })).map((p) => p.uuid);

test('1. The entry is there', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await page.goto(`${siteUrl}patient/${p.uuid}/chart`);
  await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
  await chartEntry(page).click();
  await expect(page).toHaveURL(new RegExp(`/patient/${p.uuid}/chart/family-and-contacts/?$`));
  await settled(page);
});

test('2. No contacts, not in HIV care', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await open(page, p);
  await ready(page);
  await expect(contactsEmpty(page)).toBeVisible();
  await expect(contactsEmpty(page)).toContainText('No family members or contacts recorded');
  await expect(contactsTable(page)).toHaveCount(0);
  await expect(endedTable(page)).toHaveCount(0);
  await expect(addButton(page)).toBeVisible();
  await expect(addButton(page)).toContainText('Add a contact');
  await expect(testingLine(page), 'no testing line').toHaveCount(0);
  await expect(testingOff(page)).toBeVisible();
  await expect(testingOff(page)).toContainText('HIV testing of contacts is shown when this patient is in HIV care');
  await expect(testingOff(page), 'names the programme').toContainText('HIV Care and Treatment');
  await expect(othersLine(page)).toHaveCount(0);
});

test('3. The list', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const partner = await madeUpPatient(api, { word: 'partner', sex: 'M', birthdate: '1987-06-02' });
  const child = await madeUpPerson(api, { word: 'child', sex: 'F', birthdate: '2016-01-01', estimated: true });
  const sibling = await madeUpPatient(api, { word: 'sibling', sex: 'F', birthdate: '1993-06-02' });
  const rPartner = await relate(api, typeIds.partner, partner, p, { start: '2020-05-01' }); // the patient as person B
  const rChild = await relate(api, typeIds.parentChild, p, child); // the patient as person A
  const rSibling = await relate(api, typeIds.sibling, sibling, p);
  await open(page, p);
  await ready(page);

  await expect(contactRows(page)).toHaveCount(3);
  const order = await contactRows(page).evaluateAll((rs) => rs.map((r) => r.getAttribute('data-person')));
  expect(order, 'sorted by name').toEqual(byName([partner, child, sibling]));
  await expect(testingLine(page)).toHaveCount(0);
  await expect(contactsTable(page).locator('th', { hasText: 'HIV testing' }), 'no HIV testing column').toHaveCount(0);

  const rp = row(page, rPartner);
  await expect(rp).toHaveAttribute('data-person', partner.uuid);
  await expect(rp).toHaveAttribute('data-type', typeIds.partner);
  await expect(rp).toHaveAttribute('data-side', 'A');
  await expect(rp).toHaveAttribute('data-label', 'Partner');
  await expect(rp).toHaveAttribute('data-age-value', '39');
  await expect(rp).toHaveAttribute('data-age-unit', 'years');
  await expect(rp).toHaveAttribute('data-age-estimated', 'false');
  await expect(rp).toHaveAttribute('data-dead', 'false');
  await expect(rp).toHaveAttribute('data-sex', 'M');
  await expect(rp).toHaveAttribute('data-patient', 'true');
  await expect(rp).toHaveAttribute('data-identifier', partner.identifier!);
  await expect(rp).toHaveAttribute('data-start', '2020-05-01');
  await expect(rp).not.toHaveAttribute('data-counted');
  await expect(rp).toContainText('Partner');
  await expect(rp).toContainText('39 y');
  await expect(rp).toContainText(loose(`Yes · ${partner.identifier!}`));
  await expect(rp).toContainText(shown('2020-05-01'));
  await expect(rp.locator(`a[href*="/patient/${partner.uuid}/chart"]`), 'the name links to their chart').toHaveCount(1);
  await expect(rp.locator('[data-fc-end-action]')).toHaveCount(1);

  const rc = row(page, rChild);
  await expect(rc).toHaveAttribute('data-person', child.uuid);
  await expect(rc).toHaveAttribute('data-side', 'B');
  await expect(rc).toHaveAttribute('data-label', 'Child');
  await expect(rc).toHaveAttribute('data-age-value', '10');
  await expect(rc).toHaveAttribute('data-age-unit', 'years');
  await expect(rc).toHaveAttribute('data-age-estimated', 'true');
  await expect(rc).toHaveAttribute('data-sex', 'F');
  await expect(rc).toHaveAttribute('data-patient', 'false');
  await expect(rc).toHaveAttribute('data-identifier', '');
  await expect(rc).toHaveAttribute('data-start', '');
  await expect(rc).toContainText('Child');
  await expect(rc).toContainText('~10 y');
  await expect(rc).toContainText('Not registered');
  await expect(rc).toContainText('—');
  await expect(rc.locator('a[href*="/patient/"]'), 'no link: not a patient here').toHaveCount(0);

  const rs = row(page, rSibling);
  await expect(rs).toHaveAttribute('data-label', 'Sibling');
  await expect(rs).toHaveAttribute('data-age-value', '33');
  await expect(rs).toHaveAttribute('data-patient', 'true');
  await expect(rs).toHaveAttribute('data-identifier', sibling.identifier!);
  await expect(rs).toHaveAttribute('data-start', '');
  await expect(rs).toContainText('33 y');
  await expect(rs).toContainText(loose(`Yes · ${sibling.identifier!}`));
  await expect(rs).toContainText('—');
  await expect(rs.locator(`a[href*="/patient/${sibling.uuid}/chart"]`)).toHaveCount(1);

  await rp.locator(`a[href*="/patient/${partner.uuid}/chart"]`).click();
  await expect(page, 'the link opens the partner’s chart').toHaveURL(new RegExp(`/patient/${partner.uuid}/chart`));
});

test('4. The relationship’s side', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const parent = await madeUpPatient(api, { word: 'parent', birthdate: '1960-02-02' });
  const child = await madeUpPatient(api, { word: 'child', birthdate: '2015-04-04', sex: 'M' });
  const rParent = await relate(api, typeIds.parentChild, parent, p); // the contact as person A
  const rChild = await relate(api, typeIds.parentChild, p, child); // the other way round
  await open(page, p);
  await ready(page);
  await expect(row(page, rParent)).toHaveAttribute('data-label', 'Parent');
  await expect(row(page, rParent)).toHaveAttribute('data-side', 'A');
  await expect(row(page, rParent)).toContainText('Parent');
  await expect(row(page, rChild)).toHaveAttribute('data-label', 'Child');
  await expect(row(page, rChild)).toHaveAttribute('data-side', 'B');
  await expect(row(page, rChild)).toContainText('Child');
});

test('5. Other types are not listed', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const doctor = await madeUpPerson(api, { word: 'doctor', sex: 'M', birthdate: '1975-07-07' });
  await relate(api, (await doctorType(api)).uuid, doctor, p); // the patient as person B
  await open(page, p);
  await ready(page);
  await expect(contactsEmpty(page)).toBeVisible();
  await expect(rowsOf(page, doctor)).toHaveCount(0);
  await expect(endedRows(page)).toHaveCount(0);
  await expect(page.locator(`[data-person="${doctor.uuid}"]`), 'not in either table').toHaveCount(0);
  await expect(othersLine(page)).toHaveAttribute('data-count', '1');
  await expect(othersLine(page)).toContainText(/1 other relationship of this patient \(Doctor\) (is )?not listed here/);
});

test('6. Ended and current', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const former = await madeUpPatient(api, { word: 'former', sex: 'M', birthdate: '1981-01-01' });
  const later = await madeUpPatient(api, { word: 'later', sex: 'M', birthdate: '1985-01-01' });
  const dead = await madeUpPerson(api, { word: 'dead', sex: 'F', birthdate: '1950-01-01', dead: true });
  const rFormer = await relate(api, typeIds.partner, former, p, { start: '2012-03-03', end: '2019-06-30' });
  const rLater = await relate(api, typeIds.partner, later, p, { start: '2021-01-01', end: '2027-03-01' });
  const rDead = await relate(api, typeIds.parentChild, dead, p);
  await open(page, p);
  await ready(page);

  await expect(endedRows(page)).toHaveCount(1);
  const e = endedRow(page, rFormer);
  await expect(e).toHaveAttribute('data-end', '2019-06-30');
  await expect(e).toHaveAttribute('data-label', 'Partner');
  await expect(e).toHaveAttribute('data-start', '2012-03-03');
  await expect(e).toContainText(shown('2019-06-30'));
  await expect(e).not.toHaveAttribute('data-counted');
  await expect(e.locator('[data-fc-end-action]'), 'no End on an ended row').toHaveCount(0);
  await expect(row(page, rFormer), 'not under Current').toHaveCount(0);

  await expect(row(page, rLater), 'an end date after today: current').toHaveCount(1);
  await expect(endedRow(page, rLater)).toHaveCount(0);

  const d = row(page, rDead);
  await expect(d).toHaveAttribute('data-dead', 'true');
  await expect(d).toContainText('Died');
  await expect(d, '"Died" in place of the age').not.toContainText(/\b76 y\b/);
});
