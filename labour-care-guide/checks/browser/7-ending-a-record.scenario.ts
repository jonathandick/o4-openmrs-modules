// Amendment 1, scenarios 33 to 37 and 39 to 43 (rules E1 to E8): ending a record. Each also reads
// the backend afterwards, to see what was saved and what was voided. Scenario 38 is a test of the
// pure second-stage rule (../clinical/second-stage.test.mts).
// Planted faults 26 to 31 and 33 to 38 must turn these red.
import type { Page } from '@playwright/test';
import {
  adminPassword,
  adminUser,
  alertItems,
  backend,
  cellAt,
  clockTo,
  col,
  day,
  endForm,
  endReasons,
  endRecord,
  ended,
  endedInError,
  field,
  fill,
  fillEnd,
  get,
  settings,
  initialsOf,
  labourEncounters,
  lc,
  liveObs,
  logIn,
  madeUpMidwife,
  madeUpPatient,
  markEnteredInError,
  obsNow,
  open,
  openEnd,
  pushingBegan,
  record,
  red,
  sameTime,
  siteUrl,
  startRecord,
  test,
  expect,
  type Woman,
} from './support.ts';

let w: Woman;
async function started(page: Page, now: string, diagnosedAt = '06:00', parity = '1'): Promise<void> {
  w = await madeUpPatient(await backend());
  await open(page, w, now);
  await startRecord(page, { diagnosedAt, dilatation: '5', parity });
}
const offered = {
  record: (page: Page) => lc(page).locator('[data-labour-care-record]'),
  plan: (page: Page) => lc(page).locator('[data-labour-care-plan]'),
  end: (page: Page) => lc(page).locator('[data-labour-care-end]'),
};
const reasonInputs = (form: ReturnType<typeof endForm>) =>
  form.locator('input[data-labour-care-field="endReason"], [data-labour-care-field="endReason"] input');
const shown = (page: Page, row: number, value: string, time: string) =>
  lc(page).locator(`td[data-labour-care-cell][data-row="${String(row)}"] [data-labour-care-value="${value}"][data-time="${col(time)}"]`);

/** The woman's chart, "Vitals & Biometrics", once O3 has drawn it. */
async function vitalsPage(page: Page): Promise<ReturnType<Page['locator']>> {
  await page.goto(`${siteUrl}patient/${w.uuid}/chart/Vitals & Biometrics`);
  const main = page.locator('main, [role="main"]').first();
  await expect(main).toContainText(/vitals/i, { timeout: 30_000 });
  await page.waitForLoadState('networkidle');
  return main;
}

test.describe('as the admin', () => {
  test.beforeEach(async ({ page }) => logIn(page));

  test('33. Ending needs a reason', async ({ page }) => {
    await started(page, '14:00');
    await pushingBegan(page, '12:00'); // fault 38: nothing may be chosen from the observations
    const form = await openEnd(page);
    const save = form.locator('[data-labour-care-end-save]');
    for (const r of Object.values(endReasons)) await expect(form).toContainText(r.label);
    await expect(reasonInputs(form)).toHaveCount(5);
    const values = await reasonInputs(form).evaluateAll((es) => es.map((e) => (e as HTMLInputElement).value).sort());
    expect(values).toEqual(Object.keys(endReasons).sort());
    await expect(reasonInputs(form).and(form.locator(':checked')), 'no reason is chosen beforehand').toHaveCount(0);
    await expect(save, 'off until a reason is chosen').toBeDisabled();

    // A birth asks for its date and time.
    await fill(form, 'endReason', 'caesareanBirth');
    await field(form, 'endedAt').fill('');
    await expect(save, 'off until the time of birth is filled in').toBeDisabled();
    for (const [time, why] of [['14:30', 'in the future'], ['05:30', 'before active labour was diagnosed']] as const) {
      await field(form, 'endedAt').fill(col(time));
      await expect(form.locator('[data-labour-care-field-error="endedAt"]'), `a time of birth ${why} says why`).toBeVisible();
      await expect(form.locator('[data-labour-care-field-error="endedAt"]')).not.toBeEmpty();
      if (await save.isEnabled()) await save.click();
      await expect(form, `a time of birth ${why} stops the save`).toBeVisible();
      await expect(ended(page)).toHaveCount(0);
    }
    await field(form, 'endedAt').fill(col('13:30'));
    await expect(form.locator('[data-labour-care-field-error="endedAt"]')).toHaveCount(0);
    await expect(save).toBeEnabled();

    // A transfer: its time; where to may be left empty.
    await fill(form, 'endReason', 'transferred');
    await field(form, 'endedAt').fill(col('13:30'));
    await expect(save).toBeEnabled();

    // Started in error: the reason, typed, is required; the panel says what will happen first.
    await fill(form, 'endReason', 'startedInError');
    await expect(form.locator('[data-labour-care-end-warning]'), 'the panel says what will happen').toBeVisible();
    await expect(form.locator('[data-labour-care-end-warning]')).not.toBeEmpty();
    await field(form, 'errorReason').fill('');
    await expect(save).toBeDisabled();
    await field(form, 'errorReason').fill('Made-up reason for the check');
    await expect(save).toBeEnabled();

    expect(await liveObs(await backend(), w, 'labourRecordEnded'), 'nothing was saved').toHaveLength(0);
    expect(await liveObs(await backend(), w, 'disposition'), 'nothing was saved (amendment 3)').toHaveLength(0);
  });

  for (const reason of ['caesareanBirth', 'spontaneousVaginalBirth', 'assistedVaginalBirth'] as const) {
    test(`34. A birth closes the record, and says which: ${endReasons[reason].words}`, async ({ page }) => {
      await started(page, '14:45');
      await endRecord(page, reason, { at: '14:20' });
      await expect(ended(page)).toHaveAttribute('data-value', reason);
      await expect(ended(page)).toHaveAttribute('data-time', col('14:20'));
      await expect(ended(page)).toContainText(`Record ended: ${endReasons[reason].words}`);
      await expect(ended(page)).toContainText('14:20');
      await expect(ended(page)).toContainText('Recorded by');
      for (const [name, which] of Object.entries(offered)) await expect(which(page), `"${name}" is not offered`).toHaveCount(0);

      const api = await backend();
      const s = await settings(api);
      const how = await liveObs(api, w, 'labourRecordEnded');
      expect(how, 'one coded answer: how the record ended').toHaveLength(1);
      expect((how[0]!.value as { uuid: string }).uuid).toBe(s.concepts[endReasons[reason].answer]);
      const birth = await liveObs(api, w, 'birthRecorded');
      expect(birth).toHaveLength(1);
      expect(sameTime(birth[0]!.value, '14:20'), '"Birth recorded" holds 14:20').toBe(true);
    });
  }

  test('35. A caesarean in the first stage', async ({ page }) => {
    await started(page, '09:10');
    await endRecord(page, 'caesareanBirth', { at: '09:00' });
    await expect(ended(page)).toHaveAttribute('data-value', 'caesareanBirth');
    await expect(lc(page).locator('[data-stage="second"]')).toHaveCount(0);
  });

  test('36. A closed record keeps its alerts', async ({ page }) => {
    await started(page, '10:35', '10:00');
    await record(page, '10:31', { baselineFhr: '104' });
    await clockTo(page, '11:20');
    await endRecord(page, 'caesareanBirth', { at: '11:15' });
    await expect(ended(page)).toHaveAttribute('data-value', 'caesareanBirth');
    for (const now of ['11:20', '13:00']) {
      if (now !== '11:20') await clockTo(page, now);
      await expect(shown(page, 5, '104', '10:31'), `at ${now}`).toHaveAttribute('data-alert', 'true');
      await expect(shown(page, 5, '104', '10:31')).toHaveCSS('color', red);
      const listed = alertItems(page).and(page.locator(`[data-row="5"][data-time="${col('10:31')}"]`));
      await expect(listed, `the list still names it at ${now}`).toHaveCount(1);
      await expect(lc(page).locator('[data-labour-care-plan-state="none"]'), 'and still says no plan was recorded').toBeVisible();
    }
    await expect(lc(page).locator('[data-labour-care-due]'), 'no "due" on a closed record').toHaveCount(0);
    const heads = lc(page).locator('table[data-labour-care-grid] th[data-labour-care-column]');
    await expect(heads.last(), 'the grid stops at the column of the ending').toHaveAttribute('data-labour-care-column', col('11:00'));
  });

  test('37. A transfer', async ({ page }) => {
    await started(page, '11:20');
    await openEnd(page);
    await fillEnd(page, 'transferred', { at: '11:10', to: 'District hospital (made up)' });
    await endForm(page).locator('[data-labour-care-end-save]').click();
    await expect(endForm(page)).toBeHidden({ timeout: 30_000 });
    await expect(ended(page)).toHaveAttribute('data-value', 'transferred');
    await expect(ended(page)).toContainText('Record ended: transferred to District hospital (made up)');
    await expect(ended(page)).toContainText('11:10');
    await expect(offered.record(page)).toHaveCount(0);

    const api = await backend();
    const s = await settings(api);
    // Amendment 3: the coded answer is under `disposition`, its time of observation the time she
    // left; no method of delivery; `transferredAt` holds the date.
    const how = await liveObs(api, w, 'disposition');
    expect(how).toHaveLength(1);
    expect((how[0]!.value as { uuid: string }).uuid).toBe(s.concepts['recordEndedTransferred']);
    expect(sameTime(how[0]!.obsDatetime, '11:10'), 'the time she left is 11:10').toBe(true);
    expect(await liveObs(api, w, 'labourRecordEnded'), 'a transfer saves no method of delivery').toHaveLength(0);
    const left = await liveObs(api, w, 'transferredAt');
    expect(left).toHaveLength(1);
    expect(String(left[0]!.value).slice(0, 10), 'the date she left').toBe(day);
    expect((await liveObs(api, w, 'transferredTo')).map((o) => o.value)).toEqual(['District hospital (made up)']);
    expect(await liveObs(api, w, 'birthRecorded'), 'a transfer saves no time of birth').toHaveLength(0);
  });

  test('39. A failed save ends nothing', async ({ page }) => {
    await started(page, '14:00');
    await page.route(/\/ws\/rest\/v1\/encounter$/, (route) =>
      route.request().method() === 'POST' ? route.fulfill({ status: 500, json: { error: { message: 'refused by the check' } } }) : route.continue(),
    );
    const form = await openEnd(page);
    await fillEnd(page, 'caesareanBirth', { at: '13:50' });
    await form.locator('[data-labour-care-end-save]').click();
    await expect(form.locator('[data-labour-care-end-failed]')).toBeVisible();
    await expect(form).toBeVisible();
    await expect(reasonInputs(form).and(form.locator('[value="caesareanBirth"]'))).toBeChecked();
    await expect(field(form, 'endedAt')).toHaveValue(col('13:50'));
    await expect(ended(page)).toHaveCount(0);
    await expect(offered.record(page), '"Record observations" is still offered').toHaveCount(1);
    expect(await liveObs(await backend(), w, 'labourRecordEnded')).toHaveLength(0);
    expect(await liveObs(await backend(), w, 'disposition')).toHaveLength(0);
  });

  test('40. A wrong ending is corrected', async ({ page }) => {
    await started(page, '13:40');
    await endRecord(page, 'spontaneousVaginalBirth', { at: '13:30' });
    const api = await backend();
    const ending = [...(await liveObs(api, w, 'labourRecordEnded')), ...(await liveObs(api, w, 'birthRecorded'))];
    expect(ending).toHaveLength(2);

    const reason = 'Made-up reason: it was a caesarean';
    await markEnteredInError(page, ended(page), reason);
    await expect(offered.record(page), 'the record is open again').toBeVisible();
    await expect(ended(page)).toHaveCount(0);
    await expect(endedInError(page)).toHaveAttribute('data-value', 'spontaneousVaginalBirth');
    await expect(endedInError(page)).toHaveCSS('text-decoration-line', /line-through/);
    for (const o of ending) {
      const now = await obsNow(api, o.uuid);
      expect(now.voided, 'the ending\'s observation is voided').toBe(true);
      expect(now.auditInfo?.voidReason).toBe(reason);
    }

    await endRecord(page, 'caesareanBirth', { at: '13:30' });
    await expect(ended(page)).toHaveAttribute('data-value', 'caesareanBirth');
    await expect(endedInError(page)).toHaveAttribute('data-value', 'spontaneousVaginalBirth');
  });

  /**
   * Scenario 41's record, ended as started in error; gives what was there and why it was voided.
   * With `control`, the vitals page is read once before the ending: the pulse of 96 is there.
   */
  async function startedInError(page: Page, control = false): Promise<{ obs: string[]; encounters: string[]; reason: string }> {
    await started(page, '06:40');
    await record(page, '06:30', { baselineFhr: '104', pulse: '96' });
    if (control) {
      await expect(await vitalsPage(page), 'control: the pulse of 96 is on the vitals page').toContainText(/\b96\b/);
      await open(page, w, '06:40');
    }
    const api = await backend();
    const encounters = await labourEncounters(api, w);
    const obs = encounters.flatMap((e) => e.obs.filter((o) => !o.voided).map((o) => o.uuid));
    expect(obs.length, 'the start and the entry').toBeGreaterThanOrEqual(4);
    const reason = 'Made-up reason: started on the wrong woman\'s chart';
    const form = await openEnd(page);
    await fillEnd(page, 'startedInError');
    await expect(form.locator('[data-labour-care-end-warning]'), 'the panel says what will happen').toBeVisible();
    await expect(form.locator('[data-labour-care-end-save]'), 'not without a typed reason').toBeDisabled();
    await field(form, 'errorReason').fill(reason);
    await form.locator('[data-labour-care-end-save]').click();
    await expect(form).toBeHidden({ timeout: 30_000 });
    return { obs, encounters: encounters.map((e) => e.uuid), reason };
  }

  test('41. Started in error', async ({ page }) => {
    const done = await startedInError(page, true);
    const api = await backend();

    await expect(lc(page)).toHaveAttribute('data-state', 'not-started');
    await expect(lc(page).locator('[data-labour-care-none]')).toHaveText('No labour care record for this visit');
    await expect(lc(page).locator('[data-labour-care-start]')).toHaveText('Start labour care record');
    await expect(alertItems(page)).toHaveCount(0);
    const earlier = lc(page).locator('[data-labour-care-earlier]');
    await expect(earlier).toHaveCount(1);
    await expect(earlier).toContainText('06:00');
    await expect(earlier).toContainText(/started in error/i);
    await expect(earlier).toContainText(done.reason);
    await expect(earlier).toContainText(await initialsOf(adminUser, adminPassword));

    await earlier.locator('[data-labour-care-earlier-show]').click();
    const old = lc(page).locator('[data-labour-care-earlier-record]');
    await expect(old).toBeVisible();
    const oldValues = old.locator('[data-labour-care-value]');
    await expect(oldValues.and(old.locator('[data-labour-care-value="104"]'))).toHaveCount(1);
    await expect(oldValues.and(old.locator('[data-labour-care-value="96"]'))).toHaveCount(1);
    await expect(old.locator('[data-labour-care-value]:not([data-voided="true"])'), 'every value struck through').toHaveCount(0);
    for (let i = 0; i < (await oldValues.count()); i++) {
      await expect(oldValues.nth(i)).toHaveCSS('text-decoration-line', /line-through/);
      await expect(oldValues.nth(i)).not.toHaveCSS('color', red);
    }
    await expect(old.locator('[data-alert="true"]'), 'nothing red').toHaveCount(0);
    await expect(old.locator('[data-labour-care-alerts]'), 'no list of alerts').toHaveCount(0);
    await expect(old.locator('[data-labour-care-record], [data-labour-care-plan], [data-labour-care-end]'), 'nothing to add').toHaveCount(0);
    await oldValues.and(old.locator('[data-labour-care-value="104"]')).click();
    await expect(page.locator('[data-labour-care-entered-in-error]:visible'), 'nothing to correct').toHaveCount(0);

    for (const uuid of done.obs) {
      const now = await obsNow(api, uuid);
      expect(now.voided, `observation ${uuid} is voided`).toBe(true);
      expect(now.auditInfo?.voidReason).toBe(done.reason);
    }
    for (const uuid of done.encounters) {
      expect((await get<{ voided: boolean }>(api, `encounter/${uuid}?v=full`)).voided, `encounter ${uuid} is voided`).toBe(true);
    }
    const main = await vitalsPage(page);
    await expect(main, 'the pulse of 96 is no longer on the vitals page').not.toContainText(/\b96\b/);
  });

  test('42. A new record after one started in error', async ({ page }) => {
    await startedInError(page);
    await clockTo(page, '06:50');
    await startRecord(page, { diagnosedAt: '06:45', dilatation: '5', parity: '1' });
    await expect(lc(page).locator('[data-labour-care-header-item="diagnosedAt"]')).toHaveAttribute('data-value', col('06:45'));
    await expect(lc(page).locator('[data-labour-care-value="104"]:visible'), 'the earlier FHR 104 is in no cell').toHaveCount(0);
    await expect(lc(page).locator('[data-labour-care-value="96"]:visible')).toHaveCount(0);
    await expect(alertItems(page), 'and in no list of alerts').toHaveCount(0);
    await expect(cellAt(page, 19, '06:30').locator('[data-labour-care-value]'), 'only its own cervix, 5 at 06:45').toHaveCount(1);
    await expect(cellAt(page, 19, '06:30').locator('[data-labour-care-value]')).toHaveAttribute('data-time', col('06:45'));
    const live = (await labourEncounters(await backend(), w)).filter((e) => e.obs.some((o) => !o.voided));
    expect(live, 'the new record is in the same visit').toHaveLength(1);
    expect(live[0]!.visit?.uuid).toBe(w.visitUuid);
  });
});

test('43. Another user sees the ending', async ({ page }) => {
  await logIn(page);
  await started(page, '14:45');
  await endRecord(page, 'caesareanBirth', { at: '14:20' });
  const header = (await ended(page).innerText()).trim();
  expect(header).toContain('Record ended: caesarean birth');
  const midwife = await madeUpMidwife(await backend());
  await page.context().clearCookies();
  await logIn(page, midwife.username, midwife.password);
  await open(page, w, '15:00');
  await expect(lc(page)).toHaveAttribute('data-state', 'record');
  await expect(ended(page)).toHaveAttribute('data-value', 'caesareanBirth');
  expect((await ended(page).innerText()).trim(), 'the same header').toBe(header);
  await expect(offered.record(page), '"Record observations" is not offered').toHaveCount(0);
});

