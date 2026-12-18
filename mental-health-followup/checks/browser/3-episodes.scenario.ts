// Scenarios 12 and 13: closing the episode, and a new episode after a closure. Each makes its own
// made-up patient, reads the backend afterwards, and voids it after.
import {
  addClosure,
  addSession,
  backend,
  choose,
  ciel,
  closeButton,
  closeForm,
  closeSaveButton,
  earlierRows,
  earlierTable,
  episodeLine,
  expect,
  field,
  fieldError,
  fillSession,
  itemsSumming,
  logIn,
  madeUpPatient,
  nameOf,
  observations,
  open,
  openClose,
  openStart,
  overdueLine,
  ready,
  recordButton,
  sameDay,
  saveSession,
  savedEncounters,
  scores,
  sessionRows,
  shown,
  sortedObs,
  startButton,
  test,
  today,
  typeDate,
  typeText,
  voidMadeUp,
} from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

test('12. Closing the episode', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await addSession(api, p, { date: '2026-12-01', items: itemsSumming(15), evidence: 'none', cgiS: 5 });
  await addSession(api, p, { date: '2026-12-11', items: itemsSumming(10), evidence: 'none', cgiS: 4, cgiI: 3, next: '2027-01-08' });
  await open(page, p);
  await ready(page);
  const form = await openClose(page);
  await expect(form, 'repeats the episode’s start').toContainText(shown('2026-12-01'));

  const completed = ciel(1267);
  const note = 'Made-up closing note';
  await choose(field(form, 'reason'), completed, await nameOf(api, completed));
  await typeText(field(form, 'note'), note);
  await expect(fieldError(form, 'date'), 'the date starts as today and is accepted').toHaveCount(0);
  await expect(closeSaveButton(form)).toBeEnabled();
  await closeSaveButton(form).click();
  await expect(closeForm(page)).toBeHidden({ timeout: 30_000 });
  await ready(page);

  const saved = await savedEncounters(api, p);
  expect(saved, 'one new encounter of the type').toHaveLength(3);
  const closure = saved[2]!;
  expect(sameDay(closure.encounterDatetime, today), `dated today, saved ${closure.encounterDatetime}`).toBe(true);
  expect(observations(closure), 'the reason and the note, and no PHQ-9 or CGI observation').toEqual(
    sortedObs([
      ['closureReason', completed],
      ['closureNote', note],
    ]),
  );

  await expect(episodeLine(page)).toHaveAttribute('data-episode', 'closed');
  await expect(episodeLine(page)).toHaveAttribute('data-start', '2026-12-01');
  await expect(episodeLine(page)).toHaveAttribute('data-end', today);
  await expect(episodeLine(page)).toHaveAttribute('data-closure-reason', completed);
  await expect(episodeLine(page)).toHaveAttribute('data-sessions', '2');
  await expect(episodeLine(page)).toHaveAttribute('data-next', '');
  await expect(episodeLine(page)).toHaveAttribute('data-next-due', 'none');
  await expect(episodeLine(page)).toContainText(`Episode closed ${shown('2026-12-01')} to ${shown(today)}`);
  await expect(episodeLine(page)).toContainText(await nameOf(api, completed));
  await expect(episodeLine(page)).toContainText(/\b2 sessions\b/);
  await expect(episodeLine(page)).not.toContainText(/next session/i);
  await expect(overdueLine(page)).toHaveCount(0);
  await expect(startButton(page)).toBeVisible();
  await expect(recordButton(page)).toHaveCount(0);
  await expect(closeButton(page)).toHaveCount(0);
  await expect(sessionRows(page), 'the closure is not a session').toHaveCount(2);
});

test('13. A new episode after a closure', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const completed = ciel(1267);
  await addSession(api, p, { date: '2025-02-03', items: itemsSumming(14), evidence: 'none' });
  await addSession(api, p, { date: '2025-04-14', items: itemsSumming(6), evidence: 'none' });
  await addClosure(api, p, '2025-04-14', { reason: completed });
  await open(page, p);
  await ready(page);
  await expect(episodeLine(page)).toHaveAttribute('data-episode', 'closed');

  const form = await openStart(page);
  await fillSession(form, { items: itemsSumming(12), evidence: 'none' });
  await typeDate(field(form, 'date'), '2025-04-13');
  await expect(fieldError(form, 'date'), 'a date before the latest closure').toHaveAttribute('data-reason', 'beforeEarlier');
  await typeDate(field(form, 'date'), today);
  await expect(fieldError(form, 'date')).toHaveCount(0);
  await saveSession(page, form);

  await expect(episodeLine(page)).toHaveAttribute('data-episode', 'open');
  await expect(episodeLine(page)).toHaveAttribute('data-start', today);
  await expect(episodeLine(page)).toHaveAttribute('data-sessions', '1');
  await expect(scores(page)).toHaveAttribute('data-baseline', '12');
  await expect(scores(page)).toHaveAttribute('data-latest', '12');
  await expect(sessionRows(page), 'only the current episode’s sessions').toHaveCount(1);

  await expect(earlierTable(page)).toBeVisible();
  await expect(earlierRows(page)).toHaveCount(1);
  const row = earlierRows(page).first();
  await expect(row).toHaveAttribute('data-start', '2025-02-03');
  await expect(row).toHaveAttribute('data-end', '2025-04-14');
  await expect(row).toHaveAttribute('data-sessions', '2');
  await expect(row).toHaveAttribute('data-first-score', '14');
  await expect(row).toHaveAttribute('data-last-score', '6');
  await expect(row).toHaveAttribute('data-closure-reason', completed);
  await expect(row).toContainText(shown('2025-02-03'));
  await expect(row).toContainText(shown('2025-04-14'));
  await expect(row).toContainText(await nameOf(api, completed));
});
