// Scenarios 7 to 11: index testing, worked out from results and enrolments added through the REST
// API before the page is opened, "today" 19 Dec 2026 on the browser's clock. Each makes its own
// made-up patient and people and voids them after. Every result is made up.
import {
  addResult,
  backend,
  contactsTable,
  endedRow,
  enrol,
  expect,
  logIn,
  loose,
  madeUpPatient,
  madeUpPerson,
  open,
  readsOf,
  ready,
  recordRequests,
  relate,
  row,
  shown,
  test,
  testingLine,
  testingOff,
  typeIds,
  voidMadeUp,
} from './support.ts';
import type { Locator } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));
test.afterEach(async () => voidMadeUp());

/** A counted row's testing attributes, as the interface names them; empty where it says empty. */
async function expectStatus(
  r: Locator,
  s: { status: string; resultDate?: string; inCareSince?: string; dueFrom?: string; due: boolean },
): Promise<void> {
  await expect(r).toHaveAttribute('data-counted', 'true');
  await expect(r).toHaveAttribute('data-status', s.status);
  await expect(r).toHaveAttribute('data-result-date', s.resultDate ?? '');
  await expect(r).toHaveAttribute('data-in-care-since', s.inCareSince ?? '');
  await expect(r).toHaveAttribute('data-due-from', s.dueFrom ?? '');
  await expect(r).toHaveAttribute('data-due', String(s.due));
}

async function expectNotCounted(r: Locator): Promise<void> {
  await expect(r).toHaveAttribute('data-counted', 'false');
  await expect(r).not.toHaveAttribute('data-status');
  await expect(r).toContainText('Not counted for testing');
}

test('7. Not in care: no testing', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p, '2025-03-03', '2026-12-01');
  const partner = await madeUpPatient(api, { word: 'partner', sex: 'M', birthdate: '1987-06-02' });
  const r = await relate(api, typeIds.partner, partner, p, { start: '2020-05-01' });
  await open(page, p);
  await ready(page);
  await expect(testingLine(page), 'no testing line').toHaveCount(0);
  await expect(contactsTable(page).locator('th', { hasText: 'HIV testing' }), 'no HIV testing column').toHaveCount(0);
  await expect(row(page, r)).not.toHaveAttribute('data-counted');
  await expect(row(page, r)).not.toHaveAttribute('data-status');
  await expect(testingOff(page)).toBeVisible();
  await expect(testingOff(page)).toContainText('HIV testing of contacts is shown when this patient is in HIV care');
  await expect(testingOff(page)).toContainText('HIV Care and Treatment');
});

test('8. In care: who is counted and their status', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p, '2025-03-03');
  const a = await madeUpPatient(api, { word: 'partnera', sex: 'M', birthdate: '1987-06-02' });
  const b = await madeUpPerson(api, { word: 'childb', sex: 'F', birthdate: '2016-01-01', estimated: true });
  const cc = await madeUpPatient(api, { word: 'childc', sex: 'M', birthdate: '2022-02-02' });
  const e = await madeUpPatient(api, { word: 'partnere', sex: 'M', birthdate: '1985-04-04' });
  const f = await madeUpPatient(api, { word: 'siblingf', sex: 'F', birthdate: '1993-06-02' });
  const g = await madeUpPatient(api, { word: 'partnerg', sex: 'M', birthdate: '1981-01-01' });
  const rA = await relate(api, typeIds.partner, a, p, { start: '2020-05-01' });
  const rB = await relate(api, typeIds.parentChild, p, b);
  const rC = await relate(api, typeIds.parentChild, p, cc, { start: '2022-02-02' });
  const rE = await relate(api, typeIds.partner, e, p, { start: '2023-08-12' });
  const rF = await relate(api, typeIds.sibling, f, p);
  const rG = await relate(api, typeIds.partner, g, p, { start: '2012-03-03', end: '2019-06-30' });
  await addResult(api, a, '2026-09-04', 'negative');
  await addResult(api, e, '2024-01-10', 'positive');
  await enrol(api, e, '2024-02-01');
  await addResult(api, f, '2026-01-15', 'negative');
  await addResult(api, g, '2018-01-01', 'negative');

  const urls = recordRequests(page);
  await open(page, p);
  await ready(page);

  const line = testingLine(page);
  await expect(line).toHaveAttribute('data-in-care-since', '2025-03-03');
  await expect(line).toHaveAttribute('data-counted', '4');
  await expect(line).toHaveAttribute('data-due', '2');
  await expect(line).toContainText('2 contacts due for an HIV test');
  await expect(line).toContainText(loose('In HIV care since 3 Mar 2025 · 4 contacts counted'));
  await expect(line).toContainText('partners and children of any age');
  await expect(line, 'an adult patient: parents and siblings not named').not.toContainText('parents and siblings');
  await expect(testingOff(page)).toHaveCount(0);

  await expectStatus(row(page, rA), { status: 'negative', resultDate: '2026-09-04', dueFrom: '2027-09-04', due: false });
  await expect(row(page, rA)).toContainText(loose(`Negative ${shown('2026-09-04')} · Next test from ${shown('2027-09-04')}`));
  await expect(row(page, rA)).not.toContainText('Due');

  await expectStatus(row(page, rB), { status: 'notRegistered', dueFrom: '2026-12-19', due: true });
  await expect(row(page, rB)).toContainText('Due');
  await expect(row(page, rB)).toContainText('Not registered here');

  await expectStatus(row(page, rC), { status: 'neverTested', dueFrom: '2026-12-19', due: true });
  await expect(row(page, rC)).toContainText('Due');
  await expect(row(page, rC)).toContainText('Never tested');

  await expectStatus(row(page, rE), { status: 'positive', resultDate: '2024-01-10', inCareSince: '2024-02-01', due: false });
  await expect(row(page, rE)).toContainText(`Positive ${shown('2024-01-10')}`);
  await expect(row(page, rE)).toContainText('In HIV care');

  await expectNotCounted(row(page, rF));

  await expect(endedRow(page, rG)).toHaveCount(1);
  await expect(row(page, rG)).toHaveCount(0);
  await expect(endedRow(page, rG)).not.toHaveAttribute('data-counted');
  await expect(endedRow(page, rG)).not.toHaveAttribute('data-status');

  expect(readsOf(urls, f), 'no request for F’s results or enrolments (T0)').toEqual([]);
  expect(readsOf(urls, b), 'none for B, who is not a patient here (T0)').toEqual([]);
  expect(readsOf(urls, g), 'none for G, ended (T0)').toEqual([]);
});

test.describe('9. The next test, and its edge', () => {
  test('Negative 19 Dec 2025: test due since 19 Dec 2026, due', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await enrol(api, p, '2025-03-03');
    const partner = await madeUpPatient(api, { word: 'partner', sex: 'M', birthdate: '1987-06-02' });
    const r = await relate(api, typeIds.partner, partner, p);
    await addResult(api, partner, '2025-12-19', 'negative');
    await open(page, p);
    await ready(page);
    await expectStatus(row(page, r), { status: 'negative', resultDate: '2025-12-19', dueFrom: '2026-12-19', due: true });
    await expect(row(page, r)).toContainText('Due');
    await expect(row(page, r)).toContainText(loose(`Negative ${shown('2025-12-19')} · Test due since ${shown('2026-12-19')}`));
    await expect(testingLine(page)).toHaveAttribute('data-due', '1');
    await expect(testingLine(page)).toContainText('1 contact due for an HIV test');
  });

  test('Negative 20 Dec 2025: next test from 20 Dec 2026, not due', async ({ page }) => {
    const api = await backend();
    const p = await madeUpPatient(api);
    await enrol(api, p, '2025-03-03');
    const partner = await madeUpPatient(api, { word: 'partner', sex: 'M', birthdate: '1987-06-02' });
    const r = await relate(api, typeIds.partner, partner, p);
    await addResult(api, partner, '2025-12-20', 'negative');
    await open(page, p);
    await ready(page);
    await expectStatus(row(page, r), { status: 'negative', resultDate: '2025-12-20', dueFrom: '2026-12-20', due: false });
    await expect(row(page, r)).toContainText(loose(`Negative ${shown('2025-12-20')} · Next test from ${shown('2026-12-20')}`));
    await expect(testingLine(page)).toHaveAttribute('data-due', '0');
    await expect(testingLine(page)).toContainText('No contact due for an HIV test');
  });
});

test('10. Inconclusive, positive first, and results ignored', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p, '2025-03-03');
  const inconclusive = await madeUpPatient(api, { word: 'partnerinc', sex: 'M', birthdate: '1986-01-01' });
  const positiveFirst = await madeUpPatient(api, { word: 'childpos', sex: 'F', birthdate: '2012-01-01' });
  const enrolled = await madeUpPatient(api, { word: 'childenr', sex: 'M', birthdate: '2014-01-01' });
  const unknown = await madeUpPatient(api, { word: 'partnerunk', sex: 'M', birthdate: '1984-01-01' });
  const future = await madeUpPatient(api, { word: 'partnerfut', sex: 'M', birthdate: '1983-01-01' });
  const rInc = await relate(api, typeIds.partner, inconclusive, p);
  const rPos = await relate(api, typeIds.parentChild, p, positiveFirst);
  const rEnr = await relate(api, typeIds.parentChild, p, enrolled);
  const rUnk = await relate(api, typeIds.partner, unknown, p);
  const rFut = await relate(api, typeIds.partner, future, p);
  await addResult(api, inconclusive, '2026-02-01', 'negative');
  await addResult(api, inconclusive, '2026-12-10', 'inconclusive');
  await addResult(api, positiveFirst, '2025-01-02', 'positive');
  await addResult(api, positiveFirst, '2026-06-01', 'negative');
  await enrol(api, enrolled, '2025-05-05');
  await addResult(api, unknown, '2026-06-01', 1067); // CIEL 1067 "Unknown": not one of the three answers
  await addResult(api, future, '2027-01-01', 'positive'); // dated after today

  await open(page, p);
  await ready(page);

  await expectStatus(row(page, rInc), { status: 'inconclusive', resultDate: '2026-12-10', dueFrom: '2026-12-24', due: false });
  await expect(row(page, rInc)).toContainText(loose(`Inconclusive ${shown('2026-12-10')} · Retest from ${shown('2026-12-24')}`));

  await expectStatus(row(page, rPos), { status: 'positive', resultDate: '2025-01-02', due: false });
  await expect(row(page, rPos)).toContainText(`Positive ${shown('2025-01-02')}`);
  await expect(row(page, rPos)).not.toContainText('Negative');

  await expectStatus(row(page, rEnr), { status: 'positive', inCareSince: '2025-05-05', due: false });
  await expect(row(page, rEnr)).toContainText(`In HIV care since ${shown('2025-05-05')}`);

  for (const r of [rUnk, rFut]) {
    await expectStatus(row(page, r), { status: 'neverTested', dueFrom: '2026-12-19', due: true });
    await expect(row(page, r)).toContainText('Due');
    await expect(row(page, r)).toContainText('Never tested');
  }
  await expect(testingLine(page)).toHaveAttribute('data-counted', '5');
  await expect(testingLine(page)).toHaveAttribute('data-due', '2');
});

test('11. A child as the patient', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api, { birthdate: '2014-06-01' });
  await enrol(api, p, '2024-01-15');
  const parent = await madeUpPatient(api, { word: 'parent', sex: 'F', birthdate: '1988-08-08' });
  const sibling = await madeUpPatient(api, { word: 'sibling', sex: 'M', birthdate: '2010-10-10' });
  const aunt = await madeUpPatient(api, { word: 'aunt', sex: 'F', birthdate: '1984-04-04' });
  const rParent = await relate(api, typeIds.parentChild, parent, p);
  const rSibling = await relate(api, typeIds.sibling, sibling, p);
  const rAunt = await relate(api, typeIds.auntUncle, aunt, p);
  await addResult(api, sibling, '2026-03-01', 'negative');
  await open(page, p);
  await ready(page);

  await expect(row(page, rParent)).toHaveAttribute('data-label', 'Parent');
  await expectStatus(row(page, rParent), { status: 'neverTested', dueFrom: '2026-12-19', due: true });
  await expectStatus(row(page, rSibling), { status: 'negative', resultDate: '2026-03-01', dueFrom: '2027-03-01', due: false });
  await expectNotCounted(row(page, rAunt));
  await expect(testingLine(page)).toHaveAttribute('data-counted', '2');
  await expect(testingLine(page)).toHaveAttribute('data-due', '1');
  await expect(testingLine(page)).toContainText('parents and siblings while the patient is under 15');
});
