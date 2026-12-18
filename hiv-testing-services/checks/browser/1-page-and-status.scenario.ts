// Scenarios 1, 2 and 12 to 15: the entry, the page for a client never tested, linked by
// enrolment, the retest dates, the latest test against a positive one, and the tests list. Each
// makes its own made-up client; tests and enrolments are added through the backend first.
import {
  addTest,
  backend,
  chartEntry,
  chartUrl,
  ciel,
  conflictingNotice,
  enrol,
  enrolmentLine,
  expect,
  hts,
  logIn,
  madeUpPatient,
  open,
  recordButton,
  recordLinkageButton,
  settled,
  shown,
  statusLine,
  test,
  testRows,
  testsEmpty,
  testsTable,
  withSettings,
} from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));

test('1. The entry is there', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await page.goto(chartUrl(p, ''));
  await expect(chartEntry(page)).toBeVisible({ timeout: 60_000 });
  await chartEntry(page).click();
  await expect(page).toHaveURL(new RegExp(`/openmrs/spa/patient/${p.uuid}/chart/hiv-testing$`));
  await settled(page);
});

test('2. Never tested', async ({ page }) => {
  const p = await madeUpPatient(await backend());
  await open(page, p);
  await expect(hts(page)).toHaveAttribute('data-state', 'ready');
  await expect(statusLine(page)).toHaveAttribute('data-status', 'neverTested');
  await expect(statusLine(page)).toContainText('No HIV test recorded');
  await expect(testsEmpty(page)).toBeVisible();
  await expect(testsEmpty(page)).toContainText('No HIV test has been recorded for this client.');
  await expect(testsTable(page)).toHaveCount(0);
  await expect(recordButton(page)).toBeVisible();
  await expect(recordButton(page)).toContainText('Record a test');
  await expect(recordLinkageButton(page)).toHaveCount(0);
  await expect(conflictingNotice(page)).toHaveCount(0);
});

test.describe('12. Linked by enrolment', () => {
  test('an active enrolment: linked, the "since" line, and the link to HIV care', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addTest(api, p, { date: '2026-12-11', final: 'positive' });
    await enrol(api, p, '2026-12-16');
    await open(page, p);
    const s = statusLine(page);
    await expect(s).toHaveAttribute('data-status', 'positiveLinked');
    await expect(s).toHaveAttribute('data-test-date', '2026-12-11');
    await expect(s).toHaveAttribute('data-linked-on', '2026-12-16');
    await expect(s).toHaveAttribute('data-linked-by', 'enrolment');
    await expect(s).toContainText(`Enrolled in HIV care on ${shown('2026-12-16')}`);
    await expect(recordLinkageButton(page)).toHaveCount(0);

    await expect(enrolmentLine(page)).toHaveAttribute('data-enrolled', '2026-12-16');
    await expect(enrolmentLine(page)).toContainText(`Enrolled in HIV Care and Treatment since ${shown('2026-12-16')}`);
    const link = enrolmentLine(page).locator('a[data-hts-hiv-care-link]');
    await expect(link).toHaveCount(1);
    const href = await link.getAttribute('href');
    expect(new URL(href ?? '', page.url()).pathname, 'the HIV care page of this client').toBe(`/openmrs/spa/patient/${p.uuid}/chart/hiv-care`);
  });

  test('with hivCarePagePath empty: the "since" line, no link', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addTest(api, p, { date: '2026-12-11', final: 'positive' });
    await enrol(api, p, '2026-12-16');
    await withSettings(page, (s) => ({ ...s, hivCarePagePath: '' }));
    await open(page, p);
    await expect(statusLine(page)).toHaveAttribute('data-status', 'positiveLinked');
    await expect(enrolmentLine(page)).toHaveAttribute('data-enrolled', '2026-12-16');
    await expect(enrolmentLine(page).locator('a[data-hts-hiv-care-link]')).toHaveCount(0);
    await expect(hts(page).locator('a[data-hts-hiv-care-link]')).toHaveCount(0);
  });

  test('with the enrolment ended: still linked, no "since" line', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addTest(api, p, { date: '2026-12-11', final: 'positive' });
    await enrol(api, p, '2026-12-16', '2026-12-17');
    await open(page, p);
    const s = statusLine(page);
    await expect(s).toHaveAttribute('data-status', 'positiveLinked');
    await expect(s).toHaveAttribute('data-linked-on', '2026-12-16');
    await expect(s).toHaveAttribute('data-linked-by', 'enrolment');
    await expect(enrolmentLine(page)).toHaveCount(0);
  });
});

test.describe('13. Retest after a negative, and its edge', () => {
  test('negative on 18 Dec 2025: suggested on 17 Dec 2026, due on 18 Dec 2026', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addTest(api, p, { date: '2025-12-18', final: 'negative' });

    await open(page, p, '2026-12-17');
    let s = statusLine(page);
    await expect(s).toHaveAttribute('data-status', 'negative');
    await expect(s).toHaveAttribute('data-test-date', '2025-12-18');
    await expect(s).toHaveAttribute('data-retest-from', '2026-12-18');
    await expect(s).toHaveAttribute('data-retest-due', 'false');
    await expect(s).toContainText(`Retest suggested from ${shown('2026-12-18')}`);

    await open(page, p, '2026-12-18');
    s = statusLine(page);
    await expect(s).toHaveAttribute('data-retest-due', 'true');
    await expect(s).toContainText(`Retest due since ${shown('2026-12-18')}`);
  });

  test('retestIntervalMonths 6 and a negative on 31 Aug 2026: retest from 28 Feb 2027', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addTest(api, p, { date: '2026-08-31', final: 'negative' });
    await withSettings(page, (s) => ({ ...s, retestIntervalMonths: 6 }));
    await open(page, p);
    await expect(statusLine(page)).toHaveAttribute('data-retest-from', '2027-02-28');
    await expect(statusLine(page)).toHaveAttribute('data-retest-due', 'false');
    await expect(statusLine(page)).toContainText(shown('2027-02-28'));
  });
});

test.describe('14. The latest test decides, unless one was positive', () => {
  test('negative, then inconclusive: inconclusive, retest from 17 Jun 2026, due', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addTest(api, p, { date: '2025-02-14', final: 'negative' });
    await addTest(api, p, { date: '2026-06-03', final: 'inconclusive' });
    await open(page, p);
    const s = statusLine(page);
    await expect(s).toHaveAttribute('data-status', 'inconclusive');
    await expect(s).toHaveAttribute('data-test-date', '2026-06-03');
    await expect(s).toHaveAttribute('data-retest-from', '2026-06-17');
    await expect(s).toHaveAttribute('data-retest-due', 'true');
    await expect(s).toContainText(`Retest due since ${shown('2026-06-17')}`);
    await expect(conflictingNotice(page)).toHaveCount(0);
  });

  test('positive, then negative: positive from 2 Sep 2026, and the conflicting notice names both dates', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await addTest(api, p, { date: '2026-09-02', final: 'positive' });
    await addTest(api, p, { date: '2026-12-10', final: 'negative' });
    await open(page, p);
    const s = statusLine(page);
    await expect(s).toHaveAttribute('data-status', 'positiveNotLinked');
    await expect(s).toHaveAttribute('data-test-date', '2026-09-02');
    await expect(s).toContainText(`HIV positive on ${shown('2026-09-02')}`);
    const n = conflictingNotice(page);
    await expect(n).toHaveAttribute('data-positive-date', '2026-09-02');
    await expect(n).toHaveAttribute('data-later-date', '2026-12-10');
    await expect(n).toContainText(shown('2026-09-02'));
    await expect(n).toContainText(shown('2026-12-10'));
    await expect(testRows(page), 'neither test is hidden').toHaveCount(2);
  });
});

test('15. The tests list', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await addTest(api, p, { date: '2025-03-10', time: '10:00', final: 'negative', testingPoint: ciel(159940) });
  await addTest(api, p, { date: '2025-09-15', time: '11:30', final: 'inconclusive', testingPoint: ciel(160542), resultGiven: 'no' });
  await addTest(api, p, { date: '2026-10-05', time: '14:15', final: 'positive', testingPoint: ciel(5485), linked: { yes: '2026-10-06' } });
  await open(page, p);

  await expect(testsEmpty(page)).toHaveCount(0);
  const rows = testRows(page);
  await expect(rows).toHaveCount(3);
  const expected = [
    { datetime: '2026-10-05T14:15', point: ciel(5485), screening: 'reactive', confirmatory: 'reactive', final: 'positive', given: 'yes', linked: 'yes', linkage: '2026-10-06' },
    { datetime: '2025-09-15T11:30', point: ciel(160542), screening: 'reactive', confirmatory: 'nonReactive', final: 'inconclusive', given: 'no', linked: '', linkage: '' },
    { datetime: '2025-03-10T10:00', point: ciel(159940), screening: 'nonReactive', confirmatory: '', final: 'negative', given: 'yes', linked: '', linkage: '' },
  ];
  for (const [i, e] of expected.entries()) {
    const r = rows.nth(i);
    await expect(r, `row ${String(i + 1)}: newest first`).toHaveAttribute('data-datetime', e.datetime);
    await expect(r).toHaveAttribute('data-testing-point', e.point);
    await expect(r).toHaveAttribute('data-screening', e.screening);
    await expect(r).toHaveAttribute('data-confirmatory', e.confirmatory);
    await expect(r).toHaveAttribute('data-final', e.final);
    await expect(r).toHaveAttribute('data-result-given', e.given);
    await expect(r).toHaveAttribute('data-linked', e.linked);
    await expect(r).toHaveAttribute('data-linkage-date', e.linkage);
    await expect(r).toContainText(shown(e.datetime.slice(0, 10)));
    await expect(r).toContainText(e.datetime.slice(11));
  }
  await expect(rows.nth(2), 'the negative test had no confirmatory test').toContainText('Not done');
  await expect(rows.nth(0)).toContainText(`Yes, ${shown('2026-10-06')}`);
  await expect(rows.nth(0)).toContainText('Positive');
  await expect(rows.nth(1)).toContainText('Inconclusive');
  await expect(rows.nth(2)).toContainText('Negative');
});
