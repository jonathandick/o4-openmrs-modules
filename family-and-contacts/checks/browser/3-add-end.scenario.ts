// Scenarios 12 to 16: adding a contact (registered here, or not) and ending a relationship, in the
// chart's side panel, then reading the backend for what was saved. Each makes its own made-up
// patient and people and voids them after, with whatever the module saved for them.
import {
  addResult,
  asTyped,
  backend,
  contactRows,
  endForm,
  endSaveButton,
  endedRow,
  enrol,
  estimatedBirthdate,
  expect,
  expectAccepted,
  expectRefused,
  field,
  fieldError,
  get,
  inputOf,
  logIn,
  madeUpPatient,
  mode,
  open,
  openAdd,
  openEnd,
  pick,
  ready,
  relType,
  relate,
  resultFor,
  results,
  row,
  rowsOf,
  sameDay,
  saveAdd,
  saveButton,
  savedPerson,
  savedRelationships,
  searchAndChoose,
  searchShort,
  shown,
  test,
  testingLine,
  today,
  tomorrow,
  typeDate,
  typeIds,
  typeText,
  voidMadeUp,
} from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

test('12. Adding a registered patient', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  // The contact shares the patient's made-up family name, so the search by it would find both.
  const parent = await madeUpPatient(api, { given: 'Demoparent', family: p.familyName, birthdate: '1962-02-02' });
  await open(page, p);
  await ready(page);
  const form = await openAdd(page);
  await expect(form).toHaveAttribute('data-mode', 'registered');

  await typeText(field(form, 'search'), p.familyName.slice(0, 1));
  await expect(searchShort(form), 'one character: says to type at least two').toBeVisible();
  await expect(results(form)).toHaveCount(0);

  await typeText(field(form, 'search'), p.familyName);
  await expect(resultFor(form, parent)).toBeVisible({ timeout: 30_000 });
  await expect(searchShort(form)).toHaveCount(0);
  await expect(resultFor(form, p), 'never the patient themselves').toHaveCount(0);
  await expect(resultFor(form, parent)).toHaveAttribute('data-listed', '');
  await resultFor(form, parent).click();
  await expect(resultFor(form, parent)).toHaveAttribute('data-selected', 'true');
  await pick(field(form, 'relationship'), `${typeIds.parentChild}:A`, 'Parent');
  await typeDate(field(form, 'since'), '2015-03-03');
  await saveAdd(page, form);

  const saved = await savedRelationships(api, p);
  expect(saved, 'one new relationship').toHaveLength(1);
  const r = saved[0]!;
  expect(r.relationshipType.uuid).toBe(typeIds.parentChild);
  expect(r.personA.uuid, 'the contact as person A').toBe(parent.uuid);
  expect(r.personB.uuid, 'the patient as person B').toBe(p.uuid);
  expect(sameDay(r.startDate, '2015-03-03'), `start date ${String(r.startDate)}`).toBe(true);
  expect(r.endDate).toBeNull();
  await expect(row(page, r.uuid)).toHaveAttribute('data-label', 'Parent');
  await expect(row(page, r.uuid)).toHaveAttribute('data-person', parent.uuid);
  await expect(row(page, r.uuid)).toHaveAttribute('data-start', '2015-03-03');
});

test('13. Already listed', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const partner = await madeUpPatient(api, { word: 'partner', sex: 'M', birthdate: '1987-06-02' });
  const first = await relate(api, typeIds.partner, partner, p, { start: '2020-05-01' });
  const other = await relType(api, typeIds.other);
  await open(page, p);
  await ready(page);
  const form = await openAdd(page);

  await typeText(field(form, 'search'), partner.familyName);
  await expect(resultFor(form, partner)).toBeVisible({ timeout: 30_000 });
  await expect(resultFor(form, partner)).toHaveAttribute('data-listed', 'Partner');
  await expect(resultFor(form, partner)).toContainText('Already listed: Partner');
  await searchAndChoose(form, partner.familyName, partner);

  await pick(field(form, 'relationship'), `${typeIds.partner}:A`, 'Partner');
  await expectRefused(form, 'relationship', 'alreadyListed');

  await pick(field(form, 'relationship'), `${typeIds.other}:A`, other.aIsToB);
  await expectAccepted(form, 'relationship');
  await saveAdd(page, form);

  const saved = (await savedRelationships(api, p)).filter((r) => r.uuid !== first);
  expect(saved, 'one more relationship').toHaveLength(1);
  expect(saved[0]!.relationshipType.uuid).toBe(typeIds.other);
  expect(saved[0]!.personA.uuid).toBe(partner.uuid);
  expect(saved[0]!.personB.uuid).toBe(p.uuid);
  await expect(rowsOf(page, partner), 'a second row').toHaveCount(2);
  await expect(row(page, saved[0]!.uuid)).toHaveAttribute('data-label', other.aIsToB);
});

test('14. Adding someone not registered', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p, '2025-03-03');
  await open(page, p);
  await ready(page);
  const form = await openAdd(page);
  await mode(form, 'notRegistered');
  const family = `Fcnewchild${String(Date.now()).slice(-6).replace(/\d/g, (d) => 'abcdefghij'[Number(d)]!)}`;
  await typeText(field(form, 'givenName'), 'Demo');
  await typeText(field(form, 'familyName'), family);
  await pick(field(form, 'sex'), 'F', 'Female');
  await pick(field(form, 'birthMode'), 'age', 'Age');
  await typeText(field(form, 'ageYears'), '10');
  await expect(estimatedBirthdate(form)).toHaveAttribute('data-value', '2016-12-19');
  await expect(estimatedBirthdate(form)).toContainText('Saved as born about 19 Dec 2016 (estimated)');
  await pick(field(form, 'relationship'), `${typeIds.parentChild}:B`, 'Child');
  await saveAdd(page, form);

  const saved = await savedRelationships(api, p);
  expect(saved, 'one new relationship').toHaveLength(1);
  const r = saved[0]!;
  expect(r.relationshipType.uuid).toBe(typeIds.parentChild);
  expect(r.personA.uuid, 'the patient as person A').toBe(p.uuid);
  expect(r.startDate, 'no start date').toBeNull();
  const id = r.personB.uuid;
  const person = await savedPerson(api, id);
  expect(person.gender).toBe('F');
  expect(sameDay(person.birthdate, '2016-12-19'), `birth date ${String(person.birthdate)}`).toBe(true);
  expect(person.birthdateEstimated).toBe(true);
  expect(person.preferredName?.display ?? '').toContain(family);
  expect((await api.get(`patient/${id}`)).status(), 'a person, not a patient').toBe(404);

  const shownRow = row(page, r.uuid);
  await expect(shownRow).toHaveAttribute('data-label', 'Child');
  await expect(shownRow).toContainText('Child');
  await expect(shownRow).toContainText('~10 y');
  await expect(shownRow).toContainText('Not registered');
  await expect(shownRow).toHaveAttribute('data-patient', 'false');
  await expect(shownRow).toHaveAttribute('data-status', 'notRegistered');
  await expect(shownRow).toHaveAttribute('data-due', 'true');
  await expect(shownRow).toContainText('Due');
});

test('15. Not registered: what is refused', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  await ready(page);
  const form = await openAdd(page);
  await mode(form, 'notRegistered');
  const family = `Fcnoage${String(Date.now()).slice(-6).replace(/\d/g, (d) => 'abcdefghij'[Number(d)]!)}`;

  await typeText(field(form, 'givenName'), 'Demo');
  await typeText(field(form, 'familyName'), family);
  await expectRefused(form, 'sex', 'required');
  await expectRefused(form, 'relationship', 'required');
  await pick(field(form, 'sex'), 'F', 'Female');
  await expectAccepted(form, 'sex');
  await expectRefused(form, 'relationship', 'required');
  await pick(field(form, 'relationship'), `${typeIds.parentChild}:B`, 'Child');
  await expectAccepted(form, 'relationship');
  await expect(saveButton(form)).toBeEnabled();

  await typeText(field(form, 'familyName'), '');
  await expectRefused(form, 'familyName', 'required');
  await typeText(field(form, 'familyName'), family);
  await expectAccepted(form, 'familyName');

  await pick(field(form, 'birthMode'), 'date', 'Birth date');
  await typeDate(field(form, 'birthdate'), tomorrow);
  await expectRefused(form, 'birthdate', 'future');
  await typeDate(field(form, 'birthdate'), '');
  await expectAccepted(form, 'birthdate');

  await pick(field(form, 'birthMode'), 'age', 'Age');
  for (const bad of ['121', '-1', '2.5']) {
    await typeText(field(form, 'ageYears'), bad);
    await expectRefused(form, 'ageYears', 'invalidAge');
  }
  await typeText(field(form, 'ageYears'), '');
  await expectAccepted(form, 'ageYears');

  await typeDate(field(form, 'since'), tomorrow);
  await expectRefused(form, 'since', 'future');
  await typeDate(field(form, 'since'), '');
  await expectAccepted(form, 'since');

  // Neither a birth date nor an age: Save is on, and the person is saved with no birth date.
  await expect(saveButton(form)).toBeEnabled();
  await saveAdd(page, form);
  const saved = await savedRelationships(api, p);
  expect(saved).toHaveLength(1);
  const person = await savedPerson(api, saved[0]!.personB.uuid);
  expect(person.birthdate, 'no birth date').toBeNull();
  const shownRow = row(page, saved[0]!.uuid);
  await expect(shownRow).toHaveAttribute('data-age-value', '');
  await expect(shownRow).toHaveAttribute('data-age-unit', '');
  await expect(shownRow).toContainText('—');
});

test('16. Ending a relationship', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p, '2025-03-03');
  const a = await madeUpPatient(api, { word: 'partnera', sex: 'M', birthdate: '1987-06-02' });
  const b = await madeUpPatient(api, { word: 'partnerb', sex: 'M', birthdate: '1984-03-03' });
  const rA = await relate(api, typeIds.partner, a, p, { start: '2020-05-01' });
  const rB = await relate(api, typeIds.partner, b, p); // no start date
  await addResult(api, a, '2026-09-04', 'negative');
  await open(page, p);
  await ready(page);
  await expect(testingLine(page)).toHaveAttribute('data-counted', '2');

  const form = await openEnd(page, rA);
  await expect(form).toContainText(a.name);
  await expect(form).toContainText('Partner');
  await expect(form).toContainText(shown('2020-05-01'));
  await expect(await inputOf(field(form, 'endDate')), 'starts as today').toHaveValue(asTyped(today));

  await typeDate(field(form, 'endDate'), tomorrow);
  await expectRefused(form, 'endDate', 'future', endSaveButton(form));
  await typeDate(field(form, 'endDate'), '2020-04-30');
  await expectRefused(form, 'endDate', 'beforeStart', endSaveButton(form));
  await typeDate(field(form, 'endDate'), '2020-05-01');
  await expectAccepted(form, 'endDate');
  await expect(endSaveButton(form)).toBeEnabled();
  await typeDate(field(form, 'endDate'), '');
  await expectRefused(form, 'endDate', 'required', endSaveButton(form));

  await typeDate(field(form, 'endDate'), today);
  await expectAccepted(form, 'endDate');
  await endSaveButton(form).click();
  await expect(endForm(page)).toBeHidden({ timeout: 30_000 });
  await ready(page);

  const saved = await get<{ endDate: string | null; voided: boolean; startDate: string | null }>(api, `relationship/${rA}?v=full`);
  expect(sameDay(saved.endDate, today), `end date ${String(saved.endDate)}`).toBe(true);
  expect(saved.voided, 'not voided').toBe(false);
  expect(sameDay(saved.startDate, '2020-05-01'), 'start date unchanged').toBe(true);
  await expect(row(page, rA), 'no longer current').toHaveCount(0);
  await expect(endedRow(page, rA)).toHaveAttribute('data-end', today);
  await expect(endedRow(page, rA)).toContainText(shown(today));
  await expect(testingLine(page), 'one fewer counted').toHaveAttribute('data-counted', '1');
  await expect(contactRows(page)).toHaveCount(1);

  // A relationship with no start date: 1 Jan 2000 is accepted.
  const formB = await openEnd(page, rB);
  await typeDate(field(formB, 'endDate'), '2000-01-01');
  await expectAccepted(formB, 'endDate');
  await expect(fieldError(formB, 'endDate')).toHaveCount(0);
  await expect(endSaveButton(formB)).toBeEnabled();
});
