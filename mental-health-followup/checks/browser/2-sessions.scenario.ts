// Scenarios 3, 4, 5, 7, 9 and 11: starting an episode and recording sessions in the side panel,
// the total, item 9's notice, "Not assessed", and the dates refused. Each makes its own made-up
// patient, reads the backend afterwards where the scenario says what is saved, and voids it after.
import {
  addSession,
  at,
  backend,
  birthDate,
  c,
  choose,
  ciel,
  closeSaveButton,
  dayAfter,
  episodeLine,
  expect,
  field,
  fieldError,
  fillSession,
  item9Notice,
  itemObs,
  itemsSumming,
  logIn,
  madeUpPatient,
  minus,
  nameOf,
  observations,
  open,
  openClose,
  openRecord,
  openStart,
  pick,
  planLine,
  points,
  ready,
  riskNotice,
  sameDay,
  saveButton,
  saveSession,
  savedEncounters,
  scores,
  sessionRows,
  shown,
  sortedObs,
  test,
  today,
  totalOf,
  typeDate,
  voidMadeUp,
  type Patient,
  type SavedEncounter,
  type Score,
} from './support.ts';
import type { APIRequestContext, Locator } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

/** The newest saved encounter, after checking how many there are and that each observation is dated as it. */
async function newest(api: APIRequestContext, p: Patient, count: number): Promise<SavedEncounter> {
  const saved = await savedEncounters(api, p);
  expect(saved, `${String(count)} encounter(s) of the type`).toHaveLength(count);
  const e = saved[saved.length - 1]!;
  for (const o of e.obs) expect(Date.parse(o.obsDatetime), 'each observation dated as its encounter').toBe(Date.parse(e.encounterDatetime));
  return e;
}

/** While one required question is unanswered: Save is off and the panel names it. */
async function requiredMissing(form: Locator, name: string): Promise<void> {
  await expect(saveButton(form), `Save is off while ${name} is unanswered`).toBeDisabled();
  await expect(fieldError(form, name), `the panel names ${name}`).toBeVisible();
  await expect(fieldError(form, name)).toHaveAttribute('data-reason', 'required');
}

test('3. Starting an episode', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openStart(page);
  const xs: Score[] = [2, 2, 2, 2, 1, 2, 2, 1, 0];
  await fillSession(form, { items: xs, evidence: 'none', cgiS: '4', plan: 'Made-up plan: weekly sessions', next: '2027-01-01' });

  await expect(totalOf(form)).toHaveAttribute('data-value', '14');
  await expect(totalOf(form)).toHaveAttribute('data-band', 'moderate');
  await expect(totalOf(form)).toContainText('14');
  await expect(totalOf(form)).toContainText('Moderate');
  await expect(field(form, 'cgiI'), 'no CGI-I field at a baseline').toHaveCount(0);
  await expect(item9Notice(form)).toHaveCount(0);
  await saveSession(page, form);

  const e = await newest(api, p, 1);
  expect(sameDay(e.encounterDatetime, today), `dated today, saved ${e.encounterDatetime}`).toBe(true);
  expect(observations(e), 'exactly these observations').toEqual(
    sortedObs([
      ...itemObs(xs),
      ['phq9Total', 14],
      ['suicideRiskEvidence', ciel(1107)],
      ['cgiSeverity', 4],
      ['plan', 'Made-up plan: weekly sessions'],
      ['nextSession', '2027-01-01'],
    ]),
  );
  // The spec's CIEL ids, written out once, so a settings file that disagrees with the spec shows here.
  expect(itemObs(xs).map(([, v]) => v)).toEqual([167001, 167001, 167001, 167001, 167000, 167001, 167001, 167000, 160215].map(ciel));

  await expect(episodeLine(page)).toHaveAttribute('data-episode', 'open');
  await expect(episodeLine(page)).toHaveAttribute('data-start', today);
  await expect(episodeLine(page)).toHaveAttribute('data-sessions', '1');
  await expect(episodeLine(page)).toHaveAttribute('data-next', '2027-01-01');
  await expect(episodeLine(page)).toHaveAttribute('data-next-due', 'upcoming');
  await expect(episodeLine(page)).toContainText(`Episode open since ${shown(today)}`);
  await expect(episodeLine(page)).toContainText(/\b1 session\b/);
  await expect(episodeLine(page)).toContainText(`next session ${shown('2027-01-01')}`);
  await expect(scores(page)).toHaveAttribute('data-change-points', '');
  await expect(scores(page)).toHaveAttribute('data-change-percent', '');
  await expect(scores(page)).toContainText('—');
  await expect(scores(page)).toHaveAttribute('data-cgi-s', '4');
  await expect(sessionRows(page)).toHaveCount(1);
  await expect(sessionRows(page).first()).toHaveAttribute('data-kind', 'baseline');
  await expect(sessionRows(page).first()).toContainText('Baseline');
  await expect(points(page)).toHaveCount(1);
  await expect(planLine(page)).toHaveAttribute('data-date', today);
  await expect(planLine(page)).toContainText('Made-up plan: weekly sessions');
});

test('4. No total until all nine are answered', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await open(page, p);
  const form = await openStart(page);
  await fillSession(form, { items: [2, 2, 2, 2, null, 2, 2, 1, 0], evidence: 'none' });

  await expect(totalOf(form)).toHaveAttribute('data-value', '');
  await expect(totalOf(form)).toContainText('Shown when all nine items are answered (8 of 9)');
  await requiredMissing(form, 'item5');

  await pick(field(form, 'item5'), '1');
  await expect(totalOf(form)).toHaveAttribute('data-value', '14');
  await expect(totalOf(form)).toHaveAttribute('data-band', 'moderate');
  await expect(fieldError(form, 'item5')).toHaveCount(0);
  await expect(saveButton(form)).toBeEnabled();
});

test('5. Item 9 in the panel', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await open(page, p);
  const form = await openStart(page);
  await fillSession(form, { items: [1, 1, 1, 1, 1, 1, 1, 1, null] });

  await pick(field(form, 'item9'), '1');
  await expect(item9Notice(form), 'the red notice at once').toBeVisible();
  await expect(item9Notice(form)).toContainText(/Item 9 is above .Not at all./);
  await requiredMissing(form, 'evidence');

  await pick(field(form, 'item9'), '0');
  await expect(item9Notice(form), 'gone at "Not at all"').toHaveCount(0);
  await requiredMissing(form, 'evidence');

  await pick(field(form, 'item9'), '1');
  await expect(item9Notice(form)).toBeVisible();
  await pick(field(form, 'evidence'), 'none');
  await expect(item9Notice(form), 'the notice does not go with the evidence answer').toBeVisible();
  await expect(saveButton(form), 'the notice does not stop saving').toBeEnabled();
  await saveSession(page, form);

  const e = await newest(api, p, 1);
  const obs = new Map(observations(e));
  expect(obs.get('item9')).toBe(c().severalDays);
  expect(obs.get('suicideRiskEvidence')).toBe(c().noSuicideRisk);
  expect(obs.get('phq9Total')).toBe(9);
  // R2 on the page, from the session just saved.
  await expect(riskNotice(page)).toBeVisible();
  await expect(riskNotice(page)).toHaveAttribute('data-item9', '1');
  await expect(riskNotice(page)).toHaveAttribute('data-evidence', 'none');
});

test('7. A follow-up session and the change', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await addSession(api, p, { date: '2026-11-20', items: [2, 2, 2, 2, 1, 2, 2, 1, 2] });
  await open(page, p);
  const form = await openRecord(page);
  await expect(field(form, 'cgiI'), 'CGI-I asked at a follow-up').toHaveCount(1);
  await fillSession(form, { date: '2026-12-04', items: [1, 1, 1, 1, 1, 1, 1, 2, 0], evidence: 'none', cgiS: '3', cgiI: '2' });
  await expect(totalOf(form)).toHaveAttribute('data-value', '9');
  await saveSession(page, form);

  const e = await newest(api, p, 2);
  expect(sameDay(e.encounterDatetime, '2026-12-04'), `dated 4 Dec 2026, saved ${e.encounterDatetime}`).toBe(true);
  expect(Date.parse(e.encounterDatetime), 'a past date saved at 12:00 on the clinic’s clock').toBe(Date.parse(at('2026-12-04', '12:00')));
  const obs = new Map(observations(e));
  expect(obs.get('cgiImprovement')).toBe(2);
  expect(obs.get('cgiSeverity')).toBe(3);
  expect(obs.get('phq9Total')).toBe(9);

  await expect(sessionRows(page)).toHaveCount(2);
  await expect(sessionRows(page).nth(0)).toHaveAttribute('data-kind', 'followUp');
  await expect(sessionRows(page).nth(0)).toHaveAttribute('data-datetime', '2026-12-04T12:00');
  await expect(sessionRows(page).nth(0)).toContainText('Follow-up');
  await expect(sessionRows(page).nth(0)).toHaveAttribute('data-cgi-i', '2');
  await expect(sessionRows(page).nth(1)).toHaveAttribute('data-kind', 'baseline');
  await expect(sessionRows(page).nth(1)).toContainText('Baseline');
  await expect(scores(page)).toHaveAttribute('data-baseline', '16');
  await expect(scores(page)).toHaveAttribute('data-latest', '9');
  expect(((await scores(page).getAttribute('data-change-points')) ?? '').replace('−', '-')).toBe('-7');
  expect(((await scores(page).getAttribute('data-change-percent')) ?? '').replace('−', '-')).toBe('-44');
  await expect(scores(page)).toHaveAttribute('data-outcome', '');
  await expect(scores(page)).toContainText(minus('−7 (−44%)'));
  await expect(scores(page)).not.toContainText('Response');
  await expect(scores(page)).not.toContainText('Remission');
  await expect(scores(page)).toHaveAttribute('data-cgi-s', '3');
  await expect(scores(page)).toHaveAttribute('data-cgi-i', '2');
  // The session just saved answered item 9 "Not at all" and evidence "None": no notice (R2, R3).
  await expect(riskNotice(page)).toHaveCount(0);
});

test('9. Not assessed saves nothing', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await addSession(api, p, { date: '2026-12-01', items: itemsSumming(12), evidence: 'none', next: '2027-01-10' });
  await open(page, p);
  const form = await openRecord(page);
  await fillSession(form, { items: itemsSumming(10), evidence: 'none', cgiS: 'notAssessed', cgiI: 'notAssessed' });
  await saveSession(page, form);

  const e = await newest(api, p, 2);
  const names = observations(e).map(([n]) => n);
  for (const n of ['cgiSeverity', 'cgiImprovement', 'plan', 'nextSession']) expect(names, `no ${n} observation`).not.toContain(n);

  await expect(scores(page)).toHaveAttribute('data-cgi-s', '');
  await expect(scores(page)).toHaveAttribute('data-cgi-i', '');
  await expect(scores(page)).toContainText('Not assessed');
  await expect(sessionRows(page).first()).toHaveAttribute('data-cgi-s', '');
  await expect(sessionRows(page).first()).toHaveAttribute('data-cgi-i', '');
  await expect(sessionRows(page).first()).toHaveAttribute('data-next', '');
  await expect(episodeLine(page)).toHaveAttribute('data-next', '');
  await expect(episodeLine(page)).toHaveAttribute('data-next-due', 'none');
  await expect(episodeLine(page)).toContainText('no next session planned');
  await expect(planLine(page), 'no plan line when the latest session had none').toHaveCount(0);
});

test.describe('11. Dates refused as typed', () => {
  test('Start an episode: tomorrow and the day before birth refused; the birth date accepted; the next session after the session', async ({ page }) => {
    const p = await madeUpPatient(await backend());
    await open(page, p);
    const form = await openStart(page);
    await fillSession(form, { items: itemsSumming(8), evidence: 'none' });
    await expect(saveButton(form), 'everything answered, today').toBeEnabled();

    await typeDate(field(form, 'date'), dayAfter(today));
    await expect(fieldError(form, 'date')).toHaveAttribute('data-reason', 'future');
    await expect(saveButton(form)).toBeDisabled();

    await typeDate(field(form, 'date'), dayAfter(birthDate, -1));
    await expect(fieldError(form, 'date')).toHaveAttribute('data-reason', 'beforeBirth');
    await expect(saveButton(form)).toBeDisabled();

    await typeDate(field(form, 'date'), birthDate);
    await expect(fieldError(form, 'date')).toHaveCount(0);
    await expect(saveButton(form)).toBeEnabled();

    await typeDate(field(form, 'date'), today);
    await typeDate(field(form, 'nextSession'), today);
    await expect(fieldError(form, 'nextSession')).toHaveAttribute('data-reason', 'notAfterSession');
    await expect(saveButton(form)).toBeDisabled();
    await typeDate(field(form, 'nextSession'), dayAfter(today));
    await expect(fieldError(form, 'nextSession')).toHaveCount(0);
    await expect(saveButton(form)).toBeEnabled();
  });

  test('Record a session after 11 Dec 2026: 10 Dec refused, 11 Dec accepted; a next session on that date refused, the day after accepted', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addSession(api, p, { date: '2026-12-01', items: itemsSumming(14), evidence: 'none' });
    await addSession(api, p, { date: '2026-12-11', items: itemsSumming(12), evidence: 'none' });
    await open(page, p);
    const form = await openRecord(page);
    await fillSession(form, { items: itemsSumming(10), evidence: 'none' });

    await typeDate(field(form, 'date'), '2026-12-10');
    await expect(fieldError(form, 'date')).toHaveAttribute('data-reason', 'beforeEarlier');
    await expect(saveButton(form)).toBeDisabled();

    await typeDate(field(form, 'date'), '2026-12-11');
    await expect(fieldError(form, 'date')).toHaveCount(0);
    await expect(saveButton(form)).toBeEnabled();

    await typeDate(field(form, 'nextSession'), '2026-12-11');
    await expect(fieldError(form, 'nextSession')).toHaveAttribute('data-reason', 'notAfterSession');
    await expect(saveButton(form)).toBeDisabled();
    await typeDate(field(form, 'nextSession'), '2026-12-12');
    await expect(fieldError(form, 'nextSession')).toHaveCount(0);
    await expect(saveButton(form)).toBeEnabled();
  });

  test('Close the episode after a session on 11 Dec 2026: 10 Dec refused, 11 Dec accepted', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addSession(api, p, { date: '2026-12-11', items: itemsSumming(12), evidence: 'none' });
    await open(page, p);
    await ready(page);
    const form = await openClose(page);
    await choose(field(form, 'reason'), ciel(1267), await nameOf(api, ciel(1267)));

    await typeDate(field(form, 'date'), '2026-12-10');
    await expect(fieldError(form, 'date')).toHaveAttribute('data-reason', 'beforeEarlier');
    await expect(closeSaveButton(form)).toBeDisabled();

    await typeDate(field(form, 'date'), '2026-12-11');
    await expect(fieldError(form, 'date')).toHaveCount(0);
    await expect(closeSaveButton(form)).toBeEnabled();
  });
});
