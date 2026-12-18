// Scenarios 11 to 15: when the next viral load is due (V2), overdue (V3), and nothing worked out
// without enrolment or an ART start date (V4).
import { addObs, backend, enrol, expect, field, grouped, hc, logIn, madeUpPatient, notice, open, shown, test, type Patient } from './support.ts';
import type { APIRequestContext, Page } from '@playwright/test';

test.beforeEach(async ({ page }) => logIn(page));

/** Enrolled since `enrolled`, ART started `art`, and viral loads (number) on dates. */
async function onArt(api: APIRequestContext, art: string, results: [string, number][], enrolled = art): Promise<Patient> {
  const p = await madeUpPatient(api);
  await enrol(api, p, enrolled);
  await addObs(api, p, 'artStartDate', art, art);
  for (const [date, value] of results) await addObs(api, p, 'viralLoad', value, date);
  return p;
}

async function expectDue(page: Page, due: string, overdue: boolean): Promise<void> {
  const f = field(hc(page), 'viralLoadDue');
  await expect(f).toHaveAttribute('data-value', due);
  await expect(f).toContainText(shown(due));
  await expect(f).toHaveAttribute('data-overdue', String(overdue));
  if (overdue) {
    await expect(f).toContainText('Overdue');
    await expect(notice(page, 'overdue')).toBeVisible();
    await expect(notice(page, 'overdue')).toContainText(`due ${shown(due)}`);
  } else {
    await expect(notice(page, 'overdue')).toHaveCount(0);
  }
}

test('11. Due 6 months after ART start', async ({ page }) => {
  const p = await onArt(await backend(), '2026-06-18', []);
  await open(page, p, '2026-12-18');
  await expectDue(page, '2026-12-18', false);
  await open(page, p, '2026-12-19');
  await expectDue(page, '2026-12-18', true);
});

test('12. Then 12 months after start, then every 12 months', async ({ page }) => {
  const api = await backend();
  await open(page, await onArt(api, '2025-01-01', [['2025-07-01', 300]]));
  await expectDue(page, '2026-01-01', true);
  await open(page, await onArt(api, '2025-01-01', [['2025-07-01', 300], ['2026-01-02', 200]]));
  await expectDue(page, '2027-01-02', false);
});

test('13. Not suppressed brings it forward', async ({ page }) => {
  const api = await backend();
  await open(page, await onArt(api, '2024-01-01', [['2025-01-01', 900], ['2026-11-02', 12_400]]));
  await expectDue(page, '2027-02-02', false);
  const red = notice(page, 'notSuppressed');
  await expect(red).toBeVisible();
  await expect(red).toContainText(grouped(12_400));
  await expect(red).toContainText(shown('2026-11-02'));
  await expect(red).toContainText(shown('2027-02-02'));

  // 12 400 before ART started does not bring it forward: 6 months after the start (V2a).
  await open(page, await onArt(api, '2024-01-01', [['2023-11-02', 12_400]], '2023-10-01'));
  await expect(field(hc(page), 'viralLoadDue')).toHaveAttribute('data-value', '2024-07-01');
});

test('14. Overdue and not suppressed together', async ({ page }) => {
  await open(page, await onArt(await backend(), '2024-01-01', [['2026-01-01', 5000]]), '2026-12-18');
  await expectDue(page, '2026-04-01', true);
  await expect(notice(page, 'notSuppressed')).toBeVisible();
  await expect(notice(page, 'notSuppressed')).toContainText(grouped(5000));
});

test('15. Nothing due without enrolment or ART start', async ({ page }) => {
  const api = await backend();
  const notEnrolled = await madeUpPatient(api);
  await addObs(api, notEnrolled, 'artStartDate', '2024-01-01', '2024-01-01');
  await addObs(api, notEnrolled, 'viralLoad', 5000, '2026-01-01');
  await open(page, notEnrolled);
  await expect(field(hc(page), 'viralLoadDue')).toHaveAttribute('data-reason', 'notEnrolled');
  await expect(field(hc(page), 'viralLoadDue')).toContainText('Not worked out: not enrolled');
  await expect(notice(page, 'overdue')).toHaveCount(0);
  await expect(field(hc(page), 'viralLoad'), 'the reading is still shown').toHaveAttribute('data-reading', 'notSuppressed');

  const noArt = await madeUpPatient(api);
  await enrol(api, noArt, '2024-01-01');
  await addObs(api, noArt, 'viralLoad', 5000, '2026-01-01');
  await open(page, noArt);
  await expect(field(hc(page), 'viralLoadDue')).toHaveAttribute('data-reason', 'noArtStart');
  await expect(field(hc(page), 'viralLoadDue')).toContainText('Not worked out: no ART start date recorded');
  await expect(notice(page, 'overdue')).toHaveCount(0);
  await expect(field(hc(page), 'viralLoad')).toHaveAttribute('data-reading', 'notSuppressed');
});
