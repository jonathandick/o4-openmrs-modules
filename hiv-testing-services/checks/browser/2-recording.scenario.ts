// Scenarios 3 to 10: recording a test in the side panel. Negative, positive and linked,
// inconclusive, invalid tests, consent, refused dates, every question asked, and a changed
// screening result. Each makes its own made-up client and reads the backend afterwards.
import {
  backend,
  choose,
  ciel,
  consent,
  expect,
  fieldError,
  field,
  fill,
  finalResultOf,
  logIn,
  madeUpPatient,
  observations,
  open,
  openRecord,
  outpatient,
  pick,
  recordLinkageButton,
  retestHint,
  sameDay,
  saveButton,
  savedTests,
  shown,
  statusLine,
  test,
  testForm,
  today,
  typeDate,
  type Patient,
} from './support.ts';
import type { APIRequestContext, Locator, Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));

/** Saves the form and waits for the side panel to close and the page to read the new test. */
async function save(page: Page, form: Locator): Promise<void> {
  await expect(saveButton(form)).toBeEnabled();
  await saveButton(form).click();
  await expect(testForm(page)).toBeHidden({ timeout: 30_000 });
}

/** The one saved test's observations, and that each is dated as its encounter. */
async function onlyTest(api: APIRequestContext, p: Patient): Promise<[string, unknown][]> {
  const saved = await savedTests(api, p);
  expect(saved, 'one "HIV testing" encounter').toHaveLength(1);
  const t = saved[0]!;
  expect(sameDay(t.encounterDatetime, today), `dated today, saved ${t.encounterDatetime}`).toBe(true);
  for (const o of t.obs) expect(Date.parse(o.obsDatetime), 'each observation dated as its encounter').toBe(Date.parse(t.encounterDatetime));
  return observations(t);
}

const sorted = (o: [string, unknown][]) => [...o].sort((a, b) => a[0].localeCompare(b[0]) || String(a[1]).localeCompare(String(b[1])));

test('3. Recording a negative test', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openRecord(page);
  await fill(form, { screening: 'nonReactive', testedBefore: 'no', resultGiven: 'yes' });

  await expect(field(form, 'confirmatory'), 'no confirmatory field').toHaveCount(0);
  await expect(field(form, 'linkedToCare'), 'no linkage question').toHaveCount(0);
  await expect(finalResultOf(form)).toHaveAttribute('data-value', 'negative');
  await expect(finalResultOf(form)).toContainText('Negative');
  await expect(retestHint(form)).toHaveAttribute('data-from', '2027-12-18');
  await save(page, form);

  expect(await onlyTest(api, p), 'exactly these observations').toEqual(
    sorted([
      ['testingPoint', ciel(160542)],
      ['testedBefore', false],
      ['consent', true],
      ['screeningTest', ciel(664)],
      ['finalResult', ciel(664)],
      ['resultGiven', ciel(1065)],
    ]),
  );
  const s = statusLine(page);
  await expect(s).toHaveAttribute('data-status', 'negative');
  await expect(s).toHaveAttribute('data-test-date', today);
  await expect(s).toHaveAttribute('data-retest-from', '2027-12-18');
  await expect(s).toHaveAttribute('data-retest-due', 'false');
  await expect(s).toContainText(`Last test negative ${shown(today)}. Retest suggested from ${shown('2027-12-18')} if the client remains at risk.`);
});

test('4. Recording a positive test, linked', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openRecord(page);
  await fill(form, { screening: 'reactive', confirmatory: 'reactive', linked: 'yes', linkageDate: today });
  await expect(finalResultOf(form)).toHaveAttribute('data-value', 'positive');
  await expect(finalResultOf(form)).toContainText('Positive');
  await save(page, form);

  const obs = await onlyTest(api, p);
  for (const o of [
    ['screeningTest', ciel(703)],
    ['confirmatoryTest', ciel(703)],
    ['finalResult', ciel(703)],
    ['linkedToCare', ciel(1065)],
    ['linkageDate', today],
  ] as [string, unknown][]) {
    expect(obs, `holds ${o[0]} ${String(o[1])}`).toContainEqual(o);
  }
  expect(obs.filter(([n]) => n === 'reasonNotLinked'), 'no reason not linked').toHaveLength(0);
  const s = statusLine(page);
  await expect(s).toHaveAttribute('data-status', 'positiveLinked');
  await expect(s).toHaveAttribute('data-test-date', today);
  await expect(s).toHaveAttribute('data-linked-on', today);
  await expect(s).toHaveAttribute('data-linked-by', 'recorded');
  await expect(s).toContainText(`Linked to HIV care on ${shown(today)}`);
  await expect(recordLinkageButton(page)).toHaveCount(0);
});

test('5. Inconclusive', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openRecord(page);
  await fill(form, { screening: 'reactive', confirmatory: 'nonReactive' });
  await expect(finalResultOf(form)).toHaveAttribute('data-value', 'inconclusive');
  await expect(finalResultOf(form)).toContainText('Inconclusive');
  await expect(retestHint(form)).toHaveAttribute('data-from', '2027-01-01');
  await expect(retestHint(form)).toContainText(`Retest in 14 days: from ${shown('2027-01-01')}`);
  await expect(field(form, 'linkedToCare'), 'no linkage question').toHaveCount(0);
  await save(page, form);

  const obs = await onlyTest(api, p);
  expect(obs).toContainEqual(['finalResult', ciel(1138)]);
  expect(obs).toContainEqual(['confirmatoryTest', ciel(664)]);
  expect(obs.filter(([n]) => n === 'linkedToCare'), 'no linkage').toHaveLength(0);
  const s = statusLine(page);
  await expect(s).toHaveAttribute('data-status', 'inconclusive');
  await expect(s).toHaveAttribute('data-retest-from', '2027-01-01');
  await expect(s).toHaveAttribute('data-retest-due', 'false');
  await expect(s).toContainText(`Last test inconclusive ${shown(today)}. Retest from ${shown('2027-01-01')}.`);
});

test('6. Invalid tests are repeated, not saved', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openRecord(page);
  await fill(form, { screening: 'nonReactive', skip: ['resultGiven'] });

  await pick(field(form, 'screening'), 'invalid');
  await expect(finalResultOf(form)).toHaveAttribute('data-value', '');
  await expect(finalResultOf(form)).toHaveAttribute('data-next', 'repeatScreening');
  await expect(finalResultOf(form), 'says to repeat the screening test').toContainText(/repeat/i);
  await expect(field(form, 'confirmatory')).toHaveCount(0);
  await expect(saveButton(form)).toBeDisabled();

  await pick(field(form, 'screening'), 'reactive');
  await expect(finalResultOf(form)).toHaveAttribute('data-next', 'confirmatory');
  await pick(field(form, 'confirmatory'), 'invalid');
  await expect(finalResultOf(form)).toHaveAttribute('data-value', '');
  await expect(finalResultOf(form)).toHaveAttribute('data-next', 'repeatConfirmatory');
  await expect(finalResultOf(form), 'says to repeat the confirmatory test').toContainText(/repeat/i);
  await expect(saveButton(form)).toBeDisabled();
  expect(await savedTests(api, p), 'nothing saved while a test is invalid').toHaveLength(0);

  // Reactive gives a positive result; the questions after the test then appear and are answered
  // (see ../README.md: the spec's "turns Save on" is read as "once they are answered").
  await pick(field(form, 'confirmatory'), 'reactive');
  await expect(finalResultOf(form)).toHaveAttribute('data-value', 'positive');
  await expect(finalResultOf(form)).toHaveAttribute('data-next', '');
  await pick(field(form, 'resultGiven'), 'yes');
  await pick(field(form, 'linkedToCare'), 'notKnown');
  await expect(saveButton(form)).toBeEnabled();
  expect(await savedTests(api, p), 'still nothing saved').toHaveLength(0);
});

test('7. No test without consent', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openRecord(page);
  await choose(field(form, 'testingPoint'), outpatient.id, outpatient.label);
  await pick(field(form, 'testedBefore'), 'no');
  await consent(form, false);
  await expect(field(form, 'screening')).toHaveCount(0);
  await expect(field(form, 'confirmatory')).toHaveCount(0);
  await expect(field(form, 'resultGiven')).toHaveCount(0);
  await expect(saveButton(form)).toBeDisabled();
  await consent(form, true);
  await expect(field(form, 'screening'), 'the test is offered once consent is ticked').toHaveCount(1);
  expect(await savedTests(api, p)).toHaveLength(0);
});

test.describe('8. Dates refused as typed', () => {
  test('the date of test: tomorrow and the day before birth refused, the birth date accepted', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await open(page, p);
    const form = await openRecord(page);
    await fill(form, { screening: 'nonReactive' });
    await expect(saveButton(form)).toBeEnabled();

    await typeDate(field(form, 'testDate'), '2026-12-19');
    await expect(fieldError(form, 'testDate')).toHaveAttribute('data-reason', 'future');
    await expect(fieldError(form, 'testDate'), 'with the reason').not.toBeEmpty();
    await expect(saveButton(form)).toBeDisabled();

    await typeDate(field(form, 'testDate'), '1995-05-31');
    await expect(fieldError(form, 'testDate')).toHaveAttribute('data-reason', 'beforeBirth');
    await expect(fieldError(form, 'testDate'), 'with the reason').not.toBeEmpty();
    await expect(saveButton(form)).toBeDisabled();

    await typeDate(field(form, 'testDate'), '1995-06-01');
    await expect(fieldError(form, 'testDate')).toHaveCount(0);
    await expect(saveButton(form)).toBeEnabled();
    expect(await savedTests(api, p), 'nothing saved').toHaveLength(0);
  });

  test('the linkage date: before the date of the test and tomorrow refused', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await open(page, p);
    const form = await openRecord(page);
    await fill(form, { date: '2026-12-11', screening: 'reactive', confirmatory: 'reactive', linked: 'yes', linkageDate: '2026-12-11' });
    await expect(fieldError(form, 'linkageDate')).toHaveCount(0);
    await expect(saveButton(form)).toBeEnabled();

    await typeDate(field(form, 'linkageDate'), '2026-12-10');
    await expect(fieldError(form, 'linkageDate')).toHaveAttribute('data-reason', 'beforeTest');
    await expect(fieldError(form, 'linkageDate'), 'with the reason').not.toBeEmpty();
    await expect(saveButton(form)).toBeDisabled();

    await typeDate(field(form, 'linkageDate'), '2026-12-19');
    await expect(fieldError(form, 'linkageDate')).toHaveAttribute('data-reason', 'future');
    await expect(saveButton(form)).toBeDisabled();

    await typeDate(field(form, 'linkageDate'), '2026-12-16');
    await expect(fieldError(form, 'linkageDate')).toHaveCount(0);
    await expect(saveButton(form)).toBeEnabled();
    expect(await savedTests(api, p), 'nothing saved').toHaveLength(0);
  });
});

test.describe('9. Every question is asked', () => {
  for (const left of ['testingPoint', 'testedBefore', 'resultGiven'] as const) {
    test(`${left} unanswered: Save off, the panel names it`, async ({ page }) => {
      const api = await backend();
      const p = await madeUpPatient(api);
      await open(page, p);
      const form = await openRecord(page);
      await fill(form, { screening: 'nonReactive', skip: [left] });
      await expect(finalResultOf(form)).toHaveAttribute('data-value', 'negative');
      await expect(saveButton(form)).toBeDisabled();
      await expect(fieldError(form, left)).toHaveAttribute('data-reason', 'required');
      await expect(fieldError(form, left)).not.toBeEmpty();
    });
  }

  test('a positive result with "Linked to HIV care?" unanswered: Save off, the panel names it', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await open(page, p);
    const form = await openRecord(page);
    await fill(form, { screening: 'reactive', confirmatory: 'reactive' });
    await expect(field(form, 'linkedToCare')).toHaveCount(1);
    await expect(saveButton(form)).toBeDisabled();
    await expect(fieldError(form, 'linkedToCare')).toHaveAttribute('data-reason', 'required');
  });

  test('"Not yet known" saves no linkage observation', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await open(page, p);
    const form = await openRecord(page);
    await fill(form, { screening: 'reactive', confirmatory: 'reactive', linked: 'notKnown' });
    await expect(field(form, 'linkageDate')).toHaveCount(0);
    await expect(field(form, 'reasonNotLinked')).toHaveCount(0);
    await save(page, form);
    const obs = await onlyTest(api, p);
    expect(obs).toContainEqual(['finalResult', ciel(703)]);
    expect(obs.filter(([n]) => ['linkedToCare', 'linkageDate', 'reasonNotLinked'].includes(n)), 'no linkage observation').toHaveLength(0);
    await expect(statusLine(page)).toHaveAttribute('data-status', 'positiveNotLinked');
  });
});

test('10. A changed screening result drops the confirmatory', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openRecord(page);
  await fill(form, { screening: 'reactive', confirmatory: 'reactive', skip: ['resultGiven'] });
  await expect(finalResultOf(form)).toHaveAttribute('data-value', 'positive');
  await pick(field(form, 'screening'), 'nonReactive');
  await expect(field(form, 'confirmatory')).toHaveCount(0);
  await expect(finalResultOf(form)).toHaveAttribute('data-value', 'negative');
  await expect(field(form, 'linkedToCare')).toHaveCount(0);
  await pick(field(form, 'resultGiven'), 'yes');
  await save(page, form);

  const obs = await onlyTest(api, p);
  expect(obs).toContainEqual(['finalResult', ciel(664)]);
  expect(obs).toContainEqual(['screeningTest', ciel(664)]);
  expect(obs.filter(([n]) => ['confirmatoryTest', 'linkedToCare', 'linkageDate', 'reasonNotLinked'].includes(n)), 'no confirmatory or linkage observation').toHaveLength(0);
  await expect(statusLine(page)).toHaveAttribute('data-status', 'negative');
});
