// What amendment 3's browser scenarios share (scenarios 61 to 71). Names from the amendment's
// "Interface names": the answer settings, `disposition`, `[data-labour-care-field-error]` with
// `data-reason="dictionary"`, `data-low` and `data-high`, and an answer shown by rule D2 as
// `span[data-labour-care-value]` with `data-unknown="true"`, `data-alert="false"` and the
// dictionary's name as its `data-value`. The backend is read by the settings' names, through the
// site's settings file. This file is not the module's code.
import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { EXPECTED_ANSWERS, CODED_ROWS, type CodedKey } from '../clinical/answers.mts';
import {
  backend,
  discardChanges,
  expect,
  get,
  labourEncounters,
  liveObs,
  madeUpPatient,
  open,
  settings,
  startRecord,
  type SavedObs,
  type Woman,
} from './support.ts';

export { EXPECTED_ANSWERS, CODED_ROWS, type CodedKey };

/** A made-up woman with an open record, diagnosed at 06:00, the page open at `now`. */
export async function womanWithRecord(page: Page, now: string, diagnosedAt = '06:00'): Promise<Woman> {
  const w = await madeUpPatient(await backend());
  await open(page, w, now);
  await startRecord(page, { diagnosedAt, dilatation: '5', parity: '1' });
  return w;
}

/** The id of the concept a coded observation holds as its answer. */
export const answerId = (o: SavedObs): string | undefined =>
  typeof o.value === 'object' && o.value !== null ? (o.value as { uuid?: string }).uuid : undefined;

/** The codes a field offers: a `select`'s option values (an empty first choice left out), or its radio buttons' values. */
export async function offeredCodes(scope: Locator, name: string): Promise<string[]> {
  const f = scope.locator(`[data-labour-care-field="${name}"]`);
  await expect(f.first()).toBeAttached();
  const tag = await f.first().evaluate((e) => e.tagName);
  if (tag === 'SELECT') {
    return (await f.first().locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value))).filter((v) => v !== '');
  }
  return scope
    .locator(`input[data-labour-care-field="${name}"], [data-labour-care-field="${name}"] input`)
    .evaluateAll((es) => es.map((e) => (e as HTMLInputElement).value));
}

/** Every live observation of her labour care encounters. */
export async function allLiveObs(api: APIRequestContext, w: Woman): Promise<SavedObs[]> {
  return (await labourEncounters(api, w)).flatMap((e) => e.obs).filter((o) => !o.voided);
}

/** The concept's absolute limits as the backend has them. */
export async function limitsOf(api: APIRequestContext, setting: string): Promise<{ uuid: string; low: number | null; high: number | null }> {
  const s = await settings(api);
  const uuid = s.concepts[setting];
  expect(uuid, `the site sets concepts.${setting}`).toBeTruthy();
  const c = await get<{ lowAbsolute?: number | null; hiAbsolute?: number | null }>(api, `concept/${uuid!}?v=full`);
  return { uuid: uuid!, low: c.lowAbsolute ?? null, high: c.hiAbsolute ?? null };
}

/** Closes the entry form without saving: "Cancel", and "Discard changes" if O3's warning asks. */
export async function cancelEntry(page: Page, p: Locator): Promise<void> {
  await p.locator('[data-labour-care-cancel]').click();
  await discardChanges(page)
    .click({ timeout: 5_000 })
    .catch(() => undefined);
  await expect(p).toBeHidden();
}

/** "DD Mon", as an en-GB page writes a date ("19 Dec"). */
export const dayAndMonth = (isoDay: string): string =>
  new Date(`${isoDay}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
