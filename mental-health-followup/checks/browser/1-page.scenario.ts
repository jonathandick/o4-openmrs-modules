// Scenarios 1, 2, 6, 8, 10, 14 and 15: the entry, and what the page shows from sessions added
// through the REST API before it is opened. Each makes its own made-up patient and voids it after.
import {
  addSession,
  backend,
  chart,
  chartEntry,
  closeButton,
  episodeLine,
  expect,
  itemsSumming,
  logIn,
  madeUpPatient,
  minus,
  open,
  overdueLine,
  points,
  ready,
  recordButton,
  riskNotice,
  scores,
  sessionRows,
  sessionsEmpty,
  sessionsTable,
  settled,
  shown,
  siteUrl,
  startButton,
  test,
  voidMadeUp,
  type Patient,
} from './support.ts';
import type { APIRequestContext, Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

test('1. The entry is there', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await page.goto(`${siteUrl}patient/${p.uuid}/chart`);
  await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
  await chartEntry(page).click();
  await expect(page).toHaveURL(new RegExp(`/patient/${p.uuid}/chart/mental-health/?$`));
  await settled(page);
});

test('2. No episode', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await open(page, p);
  await ready(page);
  await expect(episodeLine(page)).toHaveAttribute('data-episode', 'none');
  await expect(episodeLine(page)).toContainText('No mental health follow-up recorded');
  await expect(sessionsEmpty(page), 'says no session is recorded').toBeVisible();
  await expect(sessionsTable(page)).toHaveCount(0);
  await expect(startButton(page)).toBeVisible();
  await expect(recordButton(page)).toHaveCount(0);
  await expect(closeButton(page)).toHaveCount(0);
  await expect(riskNotice(page)).toHaveCount(0);
  await expect(scores(page)).toHaveCount(0);
  await expect(chart(page)).toHaveCount(0);
});

test.describe('6. The suicide risk notice on the page', () => {
  /** Scenario 6's first two sessions: 20 Nov (item 9 "Several days", thoughts) and 4 Dec (0, none). */
  async function firstTwo(api: APIRequestContext, p: Patient): Promise<void> {
    await addSession(api, p, { date: '2026-11-20', items: itemsSumming(14, 1), evidence: 'thoughts' });
    await addSession(api, p, { date: '2026-12-04', items: itemsSumming(10, 0), evidence: 'none' });
  }

  test('20 Nov and 4 Dec: no notice; with 11 Dec "Not at all" and suicidal thoughts: the notice', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await firstTwo(api, p);
    await open(page, p);
    await ready(page);
    await expect(riskNotice(page)).toHaveCount(0);

    await addSession(api, p, { date: '2026-12-11', items: itemsSumming(9, 0), evidence: 'thoughts' });
    await open(page, p);
    await ready(page);
    const notice = riskNotice(page);
    await expect(notice).toBeVisible();
    await expect(notice).toHaveAttribute('data-date', '2026-12-11');
    await expect(notice).toHaveAttribute('data-item9', '0');
    await expect(notice).toHaveAttribute('data-evidence', 'thoughts');
    await expect(notice).toContainText('Suicide risk to review');
    await expect(notice).toContainText(shown('2026-12-11'));
    await expect(notice).toContainText(/suicidal thoughts/i);
    await expect(notice.getByRole('button'), 'no way to dismiss it (R3)').toHaveCount(0);
  });

  test('instead 11 Dec with item 9 "Several days" and "None": the notice names item 9; a later reference-form session with item 9 0 and no evidence removes it', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await firstTwo(api, p);
    await addSession(api, p, { date: '2026-12-11', items: itemsSumming(9, 1), evidence: 'none' });
    await open(page, p);
    await ready(page);
    const notice = riskNotice(page);
    await expect(notice).toBeVisible();
    await expect(notice).toHaveAttribute('data-date', '2026-12-11');
    await expect(notice).toHaveAttribute('data-item9', '1');
    await expect(notice).toHaveAttribute('data-evidence', 'none');
    await expect(notice).toContainText(/item 9/i);
    await expect(notice).toContainText(/Several days/i);

    await addSession(api, p, { date: '2026-12-15', items: itemsSumming(6, 0), referenceForm: true });
    await open(page, p);
    await ready(page);
    await expect(sessionRows(page)).toHaveCount(4);
    await expect(riskNotice(page)).toHaveCount(0);
  });
});

test.describe('8. Response and remission', () => {
  async function twoSessions(page: Page, baseline: number, latest: number): Promise<void> {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addSession(api, p, { date: '2026-11-20', items: itemsSumming(baseline), evidence: 'none' });
    await addSession(api, p, { date: '2026-12-11', items: itemsSumming(latest), evidence: 'none' });
    await open(page, p);
    await ready(page);
    await expect(scores(page)).toHaveAttribute('data-baseline', String(baseline));
    await expect(scores(page)).toHaveAttribute('data-latest', String(latest));
  }
  const attr = async (page: Page, name: string) => ((await scores(page).getAttribute(name)) ?? '').replace('−', '-');

  test('baseline 16, latest 8: −8 (−50%) and Response', async ({ page }) => {
    await twoSessions(page, 16, 8);
    expect(await attr(page, 'data-change-points')).toBe('-8');
    expect(await attr(page, 'data-change-percent')).toBe('-50');
    await expect(scores(page)).toHaveAttribute('data-outcome', 'response');
    await expect(scores(page)).toContainText(minus('−8 (−50%)'));
    await expect(scores(page)).toContainText('Response');
    await expect(scores(page)).not.toContainText('Remission');
  });
  test('baseline 16, latest 4: Remission', async ({ page }) => {
    await twoSessions(page, 16, 4);
    expect(await attr(page, 'data-change-points')).toBe('-12');
    expect(await attr(page, 'data-change-percent')).toBe('-75');
    await expect(scores(page)).toHaveAttribute('data-outcome', 'remission');
    await expect(scores(page)).toContainText('Remission');
    await expect(scores(page)).not.toContainText('Response');
  });
  test('baseline 9, latest 2: −7 (−78%) and neither', async ({ page }) => {
    await twoSessions(page, 9, 2);
    expect(await attr(page, 'data-change-points')).toBe('-7');
    expect(await attr(page, 'data-change-percent')).toBe('-78');
    await expect(scores(page)).toHaveAttribute('data-outcome', '');
    await expect(scores(page)).toContainText(minus('−7 (−78%)'));
    await expect(scores(page)).not.toContainText('Response');
    await expect(scores(page)).not.toContainText('Remission');
  });
});

test.describe('10. The next session', () => {
  async function plannedFor15Dec(page: Page, day: string): Promise<void> {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addSession(api, p, { date: '2026-12-01', items: itemsSumming(12), evidence: 'none', next: '2026-12-15' });
    await open(page, p, day);
    await ready(page);
    await expect(episodeLine(page)).toHaveAttribute('data-episode', 'open');
    await expect(episodeLine(page)).toHaveAttribute('data-next', '2026-12-15');
  }

  test('on 18 Dec 2026 the next session is overdue, naming 15 Dec 2026', async ({ page }) => {
    await plannedFor15Dec(page, '2026-12-18');
    await expect(episodeLine(page)).toHaveAttribute('data-next-due', 'overdue');
    await expect(overdueLine(page)).toBeVisible();
    await expect(overdueLine(page)).toContainText('Next session overdue');
    await expect(overdueLine(page)).toContainText(shown('2026-12-15'));
  });
  test('on 15 Dec 2026: "next session today", nothing overdue', async ({ page }) => {
    await plannedFor15Dec(page, '2026-12-15');
    await expect(episodeLine(page)).toHaveAttribute('data-next-due', 'today');
    await expect(episodeLine(page)).toContainText(/next session today/i);
    await expect(overdueLine(page)).toHaveCount(0);
  });
  test('on 14 Dec 2026: upcoming', async ({ page }) => {
    await plannedFor15Dec(page, '2026-12-14');
    await expect(episodeLine(page)).toHaveAttribute('data-next-due', 'upcoming');
    await expect(episodeLine(page)).toContainText(`next session ${shown('2026-12-15')}`);
    await expect(overdueLine(page)).toHaveCount(0);
  });
});

test('14. A session from the reference form counts', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await addSession(api, p, { date: '2026-12-10', items: [1, 1, 1, 1, 1, 1, 1, 0, 0], referenceForm: true });
  await open(page, p);
  await ready(page);
  await expect(episodeLine(page)).toHaveAttribute('data-episode', 'open');
  await expect(episodeLine(page)).toHaveAttribute('data-start', '2026-12-10');
  await expect(episodeLine(page)).toHaveAttribute('data-sessions', '1');
  await expect(sessionRows(page)).toHaveCount(1);
  const row = sessionRows(page).first();
  await expect(row).toHaveAttribute('data-kind', 'baseline');
  await expect(row).toHaveAttribute('data-score', '7');
  await expect(row).toHaveAttribute('data-band', 'mild');
  await expect(row).toHaveAttribute('data-evidence', '');
  await expect(row).toHaveAttribute('data-cgi-s', '');
  await expect(row).toHaveAttribute('data-cgi-i', '');
  await expect(row).toContainText('—');
  await expect(scores(page)).toHaveAttribute('data-latest', '7');
  await expect(scores(page)).toHaveAttribute('data-latest-band', 'mild');
  await expect(scores(page)).toHaveAttribute('data-cgi-s', '');
  await expect(scores(page)).toHaveAttribute('data-cgi-i', '');
  await expect(scores(page)).toContainText('Not assessed');
  await expect(riskNotice(page)).toHaveCount(0);
});

test.describe('15. Only a saved total', () => {
  test('a session with a saved total of 11 and no item: 11, Moderate, item 9 "—"', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addSession(api, p, { date: '2026-12-10', total: 11, evidence: 'none' });
    await open(page, p);
    await ready(page);
    const row = sessionRows(page).first();
    await expect(row).toHaveAttribute('data-score', '11');
    await expect(row).toHaveAttribute('data-band', 'moderate');
    await expect(row).toHaveAttribute('data-item9', '');
    await expect(row).toContainText('Moderate');
    await expect(row).toContainText('—');
    await expect(scores(page)).toHaveAttribute('data-latest', '11');
    await expect(points(page)).toHaveCount(1);
  });

  test('a session with no item and no total: "Not scored", left out of the chart and the change', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addSession(api, p, { date: '2026-12-01', items: itemsSumming(12), evidence: 'none' });
    await addSession(api, p, { date: '2026-12-08', items: itemsSumming(9), evidence: 'none' });
    await addSession(api, p, { date: '2026-12-15', evidence: 'none' });
    await open(page, p);
    await ready(page);
    await expect(sessionRows(page)).toHaveCount(3);
    const newest = sessionRows(page).first();
    await expect(newest).toHaveAttribute('data-score', '');
    await expect(newest).toContainText('Not scored');
    await expect(points(page)).toHaveCount(2);
    await expect(chart(page).locator('[data-mhf-point][data-date="2026-12-01"]')).toHaveAttribute('data-score', '12');
    await expect(chart(page).locator('[data-mhf-point][data-date="2026-12-08"]')).toHaveAttribute('data-score', '9');
    await expect(chart(page).locator('[data-mhf-point][data-date="2026-12-15"]')).toHaveCount(0);
    await expect(scores(page)).toHaveAttribute('data-baseline', '12');
    await expect(scores(page)).toHaveAttribute('data-latest', '9');
    expect(((await scores(page).getAttribute('data-change-points')) ?? '').replace('−', '-')).toBe('-3');
    expect(((await scores(page).getAttribute('data-change-percent')) ?? '').replace('−', '-')).toBe('-25');
  });
});
