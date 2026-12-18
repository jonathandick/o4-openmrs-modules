// Scenarios 18 to 22 and 24: correcting, the second stage and the end, another shift, "due".
import { alertItems, backend, cellAt, clockTo, col, endRecord, expectOwnLines, field, get, lc, logIn, madeUpPatient, open, panel, post, record, startRecord, test, expect, type Woman } from './support.ts';
import type { Page } from '@playwright/test';

let w: Woman;
async function started(page: Page, now: string): Promise<void> {
  w = await madeUpPatient(await backend());
  await open(page, w, now);
  await startRecord(page, { diagnosedAt: '06:00', dilatation: '5', parity: '1' });
}
const shown = (page: Page, row: number, value: string, time: string) =>
  lc(page).locator(`td[data-labour-care-cell][data-row="${String(row)}"] [data-labour-care-value="${value}"][data-time="${col(time)}"]`);

async function event(page: Page, which: 'pushing', time: string): Promise<void> {
  await lc(page).locator(`[data-labour-care-${which}]`).click();
  const form = page.locator('[data-labour-care-event-form]');
  await field(form, 'at').fill(col(time));
  await form.locator('[data-labour-care-event-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });
}

test.describe('as the admin', () => {
  test.beforeEach(async ({ page }) => logIn(page));

  test('18. Entered in error', async ({ page }) => {
    await started(page, '08:10');
    await record(page, '08:00', { baselineFhr: '104' });
    const wrong = shown(page, 5, '104', '08:00');
    await wrong.click();
    await page.locator('[data-labour-care-entered-in-error]').click();
    const form = page.locator('[data-labour-care-error-form]');
    await expect(form.locator('[data-labour-care-error-save]')).toBeDisabled();
    const reason = 'Made-up reason: read from the wrong strip';
    await field(form, 'errorReason').fill(reason);
    await form.locator('[data-labour-care-error-save]').click();
    await expect(form).toBeHidden({ timeout: 30_000 });

    await expect(wrong).toHaveAttribute('data-voided', 'true');
    await expect(wrong).toHaveCSS('text-decoration-line', /line-through/);
    await expect(alertItems(page)).toHaveCount(0);
    const api = await backend();
    const uuid = await wrong.getAttribute('data-obs');
    expect(uuid, 'a value carries its observation\'s id in data-obs').toBeTruthy();
    const obs = await get<{ voided: boolean; auditInfo?: { voidReason?: string } }>(api, `obs/${uuid!}?v=full`);
    expect(obs.voided).toBe(true);
    expect(obs.auditInfo?.voidReason).toBe(reason);

    await record(page, '08:00', { baselineFhr: '140' });
    await expect(shown(page, 5, '140', '08:00')).toHaveAttribute('data-alert', 'false');
    await expect(wrong).toBeVisible();
    // Amendment 1 (approved 18 Dec 2026): the new FHR "shows in the same cell, on its own line"
    // (it read "shows beside it").
    const cell = cellAt(page, 5, '08:00');
    await expect(cell.locator('[data-labour-care-value]'), 'the struck-through 104 and the new 140, in one cell').toHaveCount(2);
    await expect(cell.locator(`[data-labour-care-value="104"][data-time="${col('08:00')}"]`)).toHaveAttribute('data-voided', 'true');
    await expect(cell.locator(`[data-labour-care-value="140"][data-time="${col('08:00')}"]`)).toHaveAttribute('data-alert', 'false');
    await expectOwnLines(cell, cell.locator('[data-labour-care-value]'));
  });

  test('19. Nothing is edited', async ({ page }) => {
    const writes: string[] = [];
    page.on('request', (r) => {
      if (/\/ws\/rest\/v1\/obs\/[0-9a-f-]{36}$/.test(r.url()) && r.method() === 'POST' && !String(r.postData()).includes('void')) writes.push(r.url());
    });
    await started(page, '08:10');
    await record(page, '08:00', { baselineFhr: '140' });
    await shown(page, 5, '140', '08:00').click();
    // Within the module's record and its panel; O3's own top bar has "Change location".
    const mine = page.locator('[data-labour-care], [data-labour-care-panel]');
    await expect(mine.getByRole('button', { name: /edit|change/i })).toHaveCount(0);
    await expect(mine.locator('input:not([type=hidden])').and(page.locator('[value="140"]'))).toHaveCount(0);
    expect(writes).toEqual([]);
  });

  test('20. Second stage on the grid', async ({ page }) => {
    await started(page, '12:20');
    await event(page, 'pushing', '12:00');
    for (const t of ['12:00', '12:15']) {
      await expect(lc(page).locator(`th[data-labour-care-column="${col(t)}"]`)).toHaveAttribute('data-stage', 'second');
    }
    await expect(lc(page).locator(`th[data-labour-care-column="${col('11:30')}"]`)).not.toHaveAttribute('data-stage', 'second');
    await lc(page).locator('[data-labour-care-record]').click();
    await expect(panel(page)).toBeVisible();
    await expect(field(panel(page), 'cervix')).toHaveCount(0);
  });

  // Amendment 1 reads "After 'Birth recorded'" as "after the record is ended with a birth".
  test('21. Closing', async ({ page }) => {
    await started(page, '13:40');
    await record(page, '13:00', { baselineFhr: '104' });
    await event(page, 'pushing', '12:00');
    await endRecord(page, 'spontaneousVaginalBirth', { at: '13:30' });
    await expect(lc(page).locator('[data-labour-care-record]')).toHaveCount(0);
    await expect(lc(page).locator('table[data-labour-care-grid]')).toBeVisible();
    await shown(page, 5, '104', '13:00').click();
    await expect(page.locator('[data-labour-care-entered-in-error]')).toBeVisible();
  });

  test('24. Due appears and goes', async ({ page }) => {
    await started(page, '06:05');
    await record(page, '06:00', { baselineFhr: '140', pulse: '80' });
    const due = (row: number) => lc(page).locator(`td[data-labour-care-cell][data-row="${String(row)}"] [data-labour-care-due]`);
    await clockTo(page, '06:29');
    await expect(due(5)).toHaveCount(0);
    await clockTo(page, '06:31');
    await expect(lc(page).locator(`td[data-row="5"][data-column="${col('06:30')}"] [data-labour-care-due]`)).toHaveText('due');
    await record(page, '06:31', { baselineFhr: '138' });
    await expect(due(5)).toHaveCount(0);
    // The second stage: 5 minutes for FHR, 15 for contractions, nothing for "not stated" rows.
    await clockTo(page, '12:01');
    await event(page, 'pushing', '12:00');
    await record(page, '12:00', { baselineFhr: '140', contractionsPer10Min: '4' });
    await clockTo(page, '12:04');
    await expect(due(5)).toHaveCount(0);
    await clockTo(page, '12:06');
    await expect(due(5)).toHaveCount(1);
    await clockTo(page, '12:14');
    await expect(due(17)).toHaveCount(0);
    await clockTo(page, '12:16');
    await expect(due(17)).toHaveCount(1);
    await expect(due(11)).toHaveCount(0); // pulse last at 06:00; "not stated" in the second stage
  });
});

test('22. Another shift', async ({ page }) => {
  const api = await backend();
  await logIn(page);
  await started(page, '06:40');
  await record(page, '06:30', { baselineFhr: '140' });
  // A second, made-up user who is a provider: Grace Owusu, initials GO.
  const person = await post<{ uuid: string }>(api, 'person', { names: [{ givenName: 'Grace', familyName: 'Owusu' }], gender: 'F', birthdate: '1990-02-02' });
  const role = (await get<{ results: { uuid: string; display: string }[] }>(api, 'role?v=default&limit=100')).results.find((r) => r.display === 'System Developer');
  const username = `lcgmidwife${String(Date.now())}`;
  await post(api, 'user', { username, password: 'Midwife2026x', person: person.uuid, roles: [role?.uuid] });
  await post(api, 'provider', { person: person.uuid, identifier: username });
  await page.context().clearCookies();
  await logIn(page, username, 'Midwife2026x');
  await open(page, w, '07:10');
  await expect(lc(page)).toHaveAttribute('data-state', 'record');
  await expect(lc(page).locator('[data-labour-care-header-item="parity"]')).toHaveAttribute('data-value', '1');
  await expect(shown(page, 5, '140', '06:30')).toBeVisible();
  await record(page, '07:00', { baselineFhr: '135' });
  await expect(lc(page).locator(`[data-labour-care-initials][data-column="${col('07:00')}"]`)).toHaveText('GO');
});
