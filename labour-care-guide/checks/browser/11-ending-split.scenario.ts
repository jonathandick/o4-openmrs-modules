// Amendment 3, scenarios 66 to 69: the ending is split. A birth is saved as a method of delivery
// (`labourRecordEnded`) with its time (`birthRecorded`); a transfer as `disposition` with the answer
// of `recordEndedTransferred`, `transferredAt` holding the date, `transferredTo` the place, each with
// the time she left as its time of observation. Read from the backend by the settings' names.
// Planted faults 71 to 75 must turn these red.
import type { Page } from '@playwright/test';
import {
  backend,
  day,
  endForm,
  endRecord,
  ended,
  endedInError,
  field,
  fill,
  lc,
  liveObs,
  logIn,
  madeUpMidwife,
  madeUpPatient,
  markEnteredInError,
  obsNow,
  open,
  openEnd,
  sameTime,
  settings,
  siteUrl,
  stamp,
  startRecord,
  test,
  expect,
  type Woman,
} from './support.ts';
import { answerId, dayAndMonth, womanWithRecord } from './amendment-3.ts';

const recordOffered = (page: Page) => lc(page).locator('[data-labour-care-record]');

test('66. A birth is saved as a method of delivery', async ({ page }) => {
  await logIn(page);
  const w = await womanWithRecord(page, '14:45');
  await endRecord(page, 'caesareanBirth', { at: '14:20' });
  // The header reads as scenario 34.
  await expect(ended(page)).toHaveAttribute('data-value', 'caesareanBirth');
  await expect(ended(page)).toContainText('Record ended: caesarean birth');
  await expect(ended(page)).toContainText('14:20');
  await expect(ended(page)).toContainText('Recorded by');

  const api = await backend();
  const s = await settings(api);
  const how = await liveObs(api, w, 'labourRecordEnded');
  expect(how, 'one method of delivery').toHaveLength(1);
  expect(answerId(how[0]!), 'the answer of recordEndedCaesareanBirth').toBe(s.concepts['recordEndedCaesareanBirth']);
  const birth = await liveObs(api, w, 'birthRecorded');
  expect(birth).toHaveLength(1);
  expect(sameTime(birth[0]!.value, '14:20'), 'birthRecorded holds 14:20').toBe(true);
  expect(await liveObs(api, w, 'disposition'), 'a birth saves no disposition').toHaveLength(0);
  expect(await liveObs(api, w, 'transferredAt')).toHaveLength(0);
});

/** Scenario 67's transfer, read back; gives the three observations. */
async function transferred(page: Page): Promise<{ w: Woman; uuids: string[] }> {
  const w = await womanWithRecord(page, '11:20');
  await endRecord(page, 'transferred', { at: '11:10', to: 'District hospital (made up)' });
  const api = await backend();
  const s = await settings(api);
  const disposition = await liveObs(api, w, 'disposition');
  expect(disposition, 'one disposition').toHaveLength(1);
  expect(answerId(disposition[0]!), 'the answer of recordEndedTransferred').toBe(s.concepts['recordEndedTransferred']);
  expect(sameTime(disposition[0]!.obsDatetime, '11:10'), 'its time of observation is 11:10').toBe(true);
  const left = await liveObs(api, w, 'transferredAt');
  expect(left).toHaveLength(1);
  expect(String(left[0]!.value).slice(0, 10), "transferredAt holds that day's date").toBe(day);
  expect(sameTime(left[0]!.obsDatetime, '11:10'), 'its time of observation is 11:10').toBe(true);
  const to = await liveObs(api, w, 'transferredTo');
  expect(to.map((o) => o.value)).toEqual(['District hospital (made up)']);
  expect(sameTime(to[0]!.obsDatetime, '11:10'), 'its time of observation is 11:10').toBe(true);
  expect(await liveObs(api, w, 'labourRecordEnded'), 'no method of delivery').toHaveLength(0);
  expect(await liveObs(api, w, 'birthRecorded'), 'no time of birth').toHaveLength(0);
  return { w, uuids: [disposition[0]!.uuid, left[0]!.uuid, to[0]!.uuid] };
}

async function expectTransferHeader(page: Page): Promise<string> {
  await expect(ended(page)).toHaveAttribute('data-value', 'transferred');
  await expect(ended(page)).toContainText('Record ended: transferred to District hospital (made up)');
  await expect(ended(page)).toContainText('11:10');
  await expect(recordOffered(page), '"Record observations" is not offered').toHaveCount(0);
  return (await ended(page).innerText()).trim();
}

test('67. A transfer is saved apart', async ({ page }) => {
  await logIn(page);
  const { w } = await transferred(page);
  const header = await expectTransferHeader(page);
  await open(page, w, '11:30');
  expect(await expectTransferHeader(page), 'read back from the backend, the same').toBe(header);

  const midwife = await madeUpMidwife(await backend());
  await page.context().clearCookies();
  await logIn(page, midwife.username, midwife.password);
  await open(page, w, '11:40');
  await expect(lc(page)).toHaveAttribute('data-state', 'record');
  await expectTransferHeader(page);
  expect((await ended(page).innerText()).trim(), 'a second user sees the same header').toBe(header);
});

test('68. A transfer just after midnight keeps its day', async ({ page }) => {
  await logIn(page);
  // "19 Dec" of the scenario is the day after the checks' day; the clock at 00:40 on it.
  const next = new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const atNext = (hhmm: string) => Date.parse(`${next}T${hhmm}:00+03:00`);
  const w = await madeUpPatient(await backend());
  await page.clock.setFixedTime(new Date(atNext('00:40')));
  await page.goto(`${siteUrl}patient/${w.uuid}/chart/labour-care`);
  await expect(lc(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 60_000 });
  await startRecord(page, { diagnosedAt: '22:00', dilatation: '5', parity: '1' });

  await openEnd(page);
  const form = endForm(page);
  await fill(form, 'endReason', 'transferred');
  await field(form, 'endedAt').fill(stamp(atNext('00:20')));
  await field(form, 'transferredTo').fill('District hospital (made up)');
  await form.locator('[data-labour-care-end-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });

  await expect(ended(page)).toHaveAttribute('data-time', stamp(atNext('00:20')));
  await expect(ended(page)).toContainText('00:20');
  await expect(ended(page), `the header reads ${dayAndMonth(next)}`).toContainText(dayAndMonth(next));
  const api = await backend();
  const left = await liveObs(api, w, 'transferredAt');
  expect(left).toHaveLength(1);
  expect(String(left[0]!.value).slice(0, 10), `transferredAt reads ${next}, the clinic's date`).toBe(next);
  const disposition = await liveObs(api, w, 'disposition');
  expect(disposition).toHaveLength(1);
  expect(Date.parse(disposition[0]!.obsDatetime), 'the time she left, 00:20').toBe(atNext('00:20'));
});

test('69. A wrong transfer is corrected', async ({ page }) => {
  await logIn(page);
  const { w, uuids } = await transferred(page);
  const reason = 'Made-up reason: she was not transferred';
  await markEnteredInError(page, ended(page), reason);
  const api = await backend();
  for (const [name, uuid] of [['disposition', uuids[0]!], ['transferredAt', uuids[1]!], ['transferredTo', uuids[2]!]] as const) {
    const now = await obsNow(api, uuid);
    expect(now.voided, `${name} is voided`).toBe(true);
    expect(now.auditInfo?.voidReason, `${name}: with the reason`).toBe(reason);
  }
  await expect(recordOffered(page), 'the record is open').toBeVisible();
  await expect(ended(page)).toHaveCount(0);
  await expect(endedInError(page)).toHaveAttribute('data-value', 'transferred');

  await endRecord(page, 'spontaneousVaginalBirth', { at: '11:15' });
  await expect(ended(page)).toHaveAttribute('data-value', 'spontaneousVaginalBirth');
  const s = await settings(api);
  const how = await liveObs(api, w, 'labourRecordEnded');
  expect(how, 'one live method of delivery').toHaveLength(1);
  expect(answerId(how[0]!)).toBe(s.concepts['recordEndedSpontaneousVaginalBirth']);
  expect(await liveObs(api, w, 'disposition'), 'no live disposition').toHaveLength(0);
});
