// Scenario 11: positive and not linked, then linkage recorded later in its own side panel, added
// to the encounter of the positive test. The client and the test are made through the backend.
import {
  addTest,
  backend,
  choose,
  ciel,
  expect,
  field,
  fieldError,
  linkageForm,
  logIn,
  madeUpPatient,
  nameOf,
  observations,
  open,
  openLinkage,
  pick,
  recordButton,
  recordLinkageButton,
  savedTests,
  settings,
  shown,
  statusLine,
  test,
  typeDate,
} from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));

test('11. Positive, not linked, then linked later', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const refused = ciel(127750); // "Refusal of treatment by patient", one of the site's reasons
  const enc = await addTest(api, p, { date: '2026-12-11', time: '10:00', final: 'positive', linked: { no: refused } });
  await open(page, p);

  const s = statusLine(page);
  await expect(s).toHaveAttribute('data-status', 'positiveNotLinked');
  await expect(s).toHaveAttribute('data-test-date', '2026-12-11');
  await expect(s).toHaveAttribute('data-reason-not-linked', refused);
  await expect(s).toContainText(`HIV positive on ${shown('2026-12-11')}`);
  await expect(s).toContainText('Not yet linked to HIV care');
  await expect(s, 'naming the reason').toContainText(await nameOf(api, refused));
  await expect(recordLinkageButton(page)).toContainText('Record linkage');
  await expect(recordButton(page), '"Record a test" is still offered').toBeVisible();

  const form = await openLinkage(page);
  await expect(form.locator('[data-hts-linkage-test]'), 'names the positive test it is for').toHaveAttribute('data-datetime', '2026-12-11T10:00');
  await expect(form.locator('[data-hts-linkage-test]')).toContainText(shown('2026-12-11'));
  const save = form.locator('[data-hts-linkage-save]');

  await pick(field(form, 'linkedToCare'), 'yes');
  await typeDate(field(form, 'linkageDate'), '2026-12-10');
  await expect(fieldError(form, 'linkageDate')).toHaveAttribute('data-reason', 'beforeTest');
  await expect(save).toBeDisabled();
  await typeDate(field(form, 'linkageDate'), '2026-12-19');
  await expect(fieldError(form, 'linkageDate')).toHaveAttribute('data-reason', 'future');
  await expect(save).toBeDisabled();
  await typeDate(field(form, 'linkageDate'), '2026-12-16');
  await expect(fieldError(form, 'linkageDate')).toHaveCount(0);
  await save.click();
  await expect(linkageForm(page)).toBeHidden({ timeout: 30_000 });

  const saved = await savedTests(api, p);
  expect(saved, 'no new encounter').toHaveLength(1);
  expect(saved[0]!.uuid, 'added to the encounter of 11 Dec').toBe(enc.uuid);
  const obs = observations(saved[0]!);
  expect(obs, 'now linked Yes').toContainEqual(['linkedToCare', ciel(1065)]);
  expect(obs, 'its "No" still there').toContainEqual(['linkedToCare', ciel(1066)]);
  expect(obs).toContainEqual(['linkageDate', '2026-12-16']);
  expect(obs, 'the reason still there').toContainEqual(['reasonNotLinked', refused]);
  const linked = settings().concepts['linkedToCare'];
  const answer = (id: string) => saved[0]!.obs.find((o) => o.concept.uuid === linked && (o.value as { uuid?: string } | null)?.uuid === id);
  const yesObs = answer(ciel(1065));
  const noObs = answer(ciel(1066));
  expect(Date.parse(yesObs!.obsDatetime), 'the Yes is the newer answer (S8)').toBeGreaterThan(Date.parse(noObs!.obsDatetime));

  await expect(s).toHaveAttribute('data-status', 'positiveLinked', { timeout: 30_000 });
  await expect(s).toHaveAttribute('data-linked-on', '2026-12-16');
  await expect(s).toHaveAttribute('data-linked-by', 'recorded');
  await expect(s).toContainText(`Linked to HIV care on ${shown('2026-12-16')}`);
  await expect(recordLinkageButton(page)).toHaveCount(0);
});

test('11b. Record linkage: No with a reason, and no date asked', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await addTest(api, p, { date: '2026-12-11', final: 'positive' });
  await open(page, p);
  await expect(statusLine(page)).toHaveAttribute('data-status', 'positiveNotLinked');
  await expect(statusLine(page)).toHaveAttribute('data-reason-not-linked', '');
  const form = await openLinkage(page);
  await pick(field(form, 'linkedToCare'), 'no');
  await expect(field(form, 'linkageDate')).toHaveCount(0);
  const died = ciel(160034);
  await choose(field(form, 'reasonNotLinked'), died, await nameOf(api, died));
  await form.locator('[data-hts-linkage-save]').click();
  await expect(linkageForm(page)).toBeHidden({ timeout: 30_000 });
  const obs = observations((await savedTests(api, p))[0]!);
  expect(obs).toContainEqual(['linkedToCare', ciel(1066)]);
  expect(obs).toContainEqual(['reasonNotLinked', died]);
  await expect(statusLine(page)).toHaveAttribute('data-status', 'positiveNotLinked');
  await expect(statusLine(page)).toHaveAttribute('data-reason-not-linked', died, { timeout: 30_000 });
  await expect(recordLinkageButton(page), 'still offered').toBeVisible();
});
