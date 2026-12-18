// What the browser scenarios share: the site and the backend, the made-up women, the clock, and
// the steps on the page. Every name used on the page is from "The slice's interface" of the spec,
// except those listed in ../README.md, "Names the checks fix for what is not built yet".
//
// The backend is reached here through Playwright's request context, as test set-up and to read
// what was saved. This file is not the module's code. Never the public dev3 server.
import { expect, request, test as base, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export const siteUrl = process.env['LCG_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/labour-care';
const loginLocation = 'Outpatient Clinic';

// The browser's zone. Not UTC, so a time shown in UTC by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offset = '+03:00';
const zoneMs = 3 * 3_600_000;

/** The day every labour happens on: two days before today, so no time is in the backend's future. */
export const day = (() => {
  const d = new Date(Date.now() + zoneMs);
  d.setUTCDate(d.getUTCDate() - 2);
  return d.toISOString().slice(0, 10);
})();

/** "06:00" on the day, as milliseconds. */
export const at = (hhmm: string): number => Date.parse(`${day}T${hhmm}:00${offset}`);
/** A time as the interface writes it in attributes: YYYY-MM-DDTHH:MM, local. */
export const stamp = (ms: number): string => new Date(ms + zoneMs).toISOString().slice(0, 16);
/** The interface's column name for "06:00". */
export const col = (hhmm: string): string => stamp(at(hhmm));

// ---- The backend, for set-up and for reading what was saved ----

export async function backend(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: `${backendUrl}/ws/rest/v1/`,
    httpCredentials: { username: adminUser, password: adminPassword, send: 'always' },
  });
}

async function json<T>(r: Awaited<ReturnType<APIRequestContext['get']>>, what: string): Promise<T> {
  if (!r.ok()) throw new Error(`${what}: HTTP ${String(r.status())} ${(await r.text()).slice(0, 400)}`);
  return (await r.json()) as T;
}
export const get = async <T>(api: APIRequestContext, path: string): Promise<T> =>
  json<T>(await api.get(path), `GET ${path}`);
export const post = async <T>(api: APIRequestContext, path: string, data: unknown): Promise<T> =>
  json<T>(await api.post(path, { data }), `POST ${path}`);

type Uuid = { uuid: string };
type Results<T> = { results: T[] };

/** The module's settings as the site serves them (the test site's settings file). */
export async function settings(api: APIRequestContext): Promise<{
  encounterTypeUuid: string;
  concepts: Record<string, string>;
}> {
  const all = await json<Record<string, never>>(await api.get(`${siteUrl}labour-care.config.json`), 'settings');
  return all[moduleName];
}

const letters = (n: number): string =>
  Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

export interface Woman {
  uuid: string;
  visitUuid?: string;
}

/** A made-up patient, female unless told otherwise, with an active visit unless told otherwise. */
export async function madeUpPatient(
  api: APIRequestContext,
  o: { gender?: 'F' | 'M'; visit?: boolean } = {},
): Promise<Woman> {
  const idType = (await get<Results<Uuid & { display: string }>>(api, 'patientidentifiertype?v=default')).results.find(
    (t) => t.display === 'OpenMRS ID',
  );
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((s) => s.identifierType.uuid === idType.uuid && s.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const location = (await get<Results<Uuid>>(api, `location?q=${encodeURIComponent(loginLocation)}&v=default`)).results[0];
  if (!location) throw new Error(`no location "${loginLocation}"`);
  const patient = await post<Uuid>(api, 'patient', {
    person: {
      gender: o.gender ?? 'F',
      birthdate: '1997-05-11',
      names: [{ givenName: 'Abena', familyName: `Lcgcheck${letters(6)}` }],
    },
    identifiers: [{ identifier, identifierType: idType.uuid, location: location.uuid, preferred: true }],
  });
  if (o.visit === false) return { uuid: patient.uuid };
  const visitType = (await get<Results<Uuid & { display: string }>>(api, 'visittype?v=default')).results.find(
    (t) => t.display === 'Facility Visit',
  );
  if (!visitType) throw new Error('no visit type "Facility Visit"');
  const visit = await post<Uuid>(api, 'visit', {
    patient: patient.uuid,
    visitType: visitType.uuid,
    location: location.uuid,
    startDatetime: new Date(at('00:01')).toISOString(),
  });
  return { uuid: patient.uuid, visitUuid: visit.uuid };
}

export interface SavedObs {
  uuid: string;
  concept: Uuid;
  value: unknown;
  obsDatetime: string;
  voided?: boolean;
}
export interface SavedEncounter {
  uuid: string;
  visit: Uuid | null;
  encounterType: Uuid;
  obs: SavedObs[];
}

/** The woman's "Labour care" encounters, with their observations. */
export async function labourEncounters(api: APIRequestContext, w: Woman): Promise<SavedEncounter[]> {
  const s = await settings(api);
  const rep = 'custom:(uuid,visit:(uuid),encounterType:(uuid),obs:(uuid,concept:(uuid),value,obsDatetime,voided))';
  return (
    await get<Results<SavedEncounter>>(api, `encounter?patient=${w.uuid}&encounterType=${s.encounterTypeUuid}&v=${rep}`)
  ).results;
}

// ---- The page ----

/** Logs in through O3's login screens. */
export async function logIn(page: Page, user = adminUser, password = adminPassword): Promise<void> {
  await page.goto(`${siteUrl}login`);
  await page.getByLabel('Username', { exact: true }).fill(user);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login\/location$/);
  await page.getByText(loginLocation, { exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page).toHaveURL(/\/home(\/|$)/);
}

export const lc = (page: Page): Locator => page.locator('[data-labour-care]');

/** Sets the browser's clock ("the clock" of the spec) and opens the woman's labour care page. */
export async function open(page: Page, w: Woman, now: string): Promise<void> {
  await page.clock.setFixedTime(new Date(at(now)));
  await page.goto(`${siteUrl}patient/${w.uuid}/chart/labour-care`);
  await expect(lc(page)).toBeVisible({ timeout: 60_000 });
  await expect(lc(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
}

/** Moves the clock and shows the page again. */
export async function clockTo(page: Page, now: string): Promise<void> {
  await page.clock.setFixedTime(new Date(at(now)));
  await page.reload();
  await expect(lc(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
}

export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-labour-care-field="${name}"]`);

/** Fills a field by its name: a text or time field is typed in, a choice is chosen. */
export async function fill(scope: Locator, name: string, value: string): Promise<void> {
  const f = field(scope, name);
  const first = f.first();
  const tag = await first.evaluate((e) => `${e.tagName}:${(e as HTMLInputElement).type ?? ''}`, undefined, {
    timeout: 15_000,
  });
  if (tag.startsWith('SELECT')) {
    await first.selectOption(value);
  } else if (tag === 'INPUT:radio' || !tag.startsWith('INPUT') && !tag.startsWith('TEXTAREA')) {
    const choice = scope.locator(
      `[data-labour-care-field="${name}"][value="${value}"], [data-labour-care-field="${name}"] input[value="${value}"]`,
    );
    await choice.check({ force: true });
  } else {
    await first.fill(value);
  }
}

export interface Start {
  diagnosedAt: string;
  dilatation: string;
  parity: string;
  onset?: 'spontaneous' | 'induced';
  membranes?: 'notRuptured' | 'ruptured' | 'unknown';
}

/** Starts the record as a midwife would, and waits for the record. */
export async function startRecord(page: Page, s: Start): Promise<void> {
  await lc(page).locator('[data-labour-care-start]').click();
  const form = lc(page).locator('[data-labour-care-start-form]');
  await expect(form).toBeVisible();
  await fill(form, 'diagnosedAt', col(s.diagnosedAt));
  await fill(form, 'dilatation', s.dilatation);
  await fill(form, 'parity', s.parity);
  await fill(form, 'onset', s.onset ?? 'spontaneous');
  await fill(form, 'membranes', s.membranes ?? 'notRuptured');
  await form.locator('[data-labour-care-start-save]').click();
  await expect(lc(page)).toHaveAttribute('data-state', 'record', { timeout: 30_000 });
}

export const panel = (page: Page): Locator => page.locator('[data-labour-care-panel]');

/** Opens "Record observations", sets the time of observation and fills the fields. Does not save. */
export async function enter(page: Page, observedAt: string, values: Record<string, string>): Promise<Locator> {
  await lc(page).locator('[data-labour-care-record]').click();
  const p = panel(page);
  await expect(p).toBeVisible();
  await fill(p, 'observedAt', col(observedAt));
  for (const [name, value] of Object.entries(values)) await fill(p, name, value);
  return p;
}

/** Records observations and waits until the panel has closed. */
export async function record(page: Page, observedAt: string, values: Record<string, string>): Promise<void> {
  const p = await enter(page, observedAt, values);
  await p.locator('[data-labour-care-save]').click();
  await expect(p).toBeHidden({ timeout: 30_000 });
}

/** Every value shown in a row's cell for a column. */
export const values = (page: Page, row: number | string, column: string): Locator =>
  lc(page).locator(`td[data-labour-care-cell][data-row="${String(row)}"][data-column="${column}"] [data-labour-care-value]`);

/** The value shown at a row and a time, wherever its column is. */
export const valueAt = (page: Page, row: number | string, value: string, time: string): Locator =>
  lc(page).locator(
    `td[data-labour-care-cell][data-row="${String(row)}"] [data-labour-care-value="${value}"][data-time="${col(time)}"]`,
  );

export const alertItems = (page: Page): Locator => lc(page).locator('[data-labour-care-alerts] [data-labour-care-alert-item]');

// ---- Amendment 1: several values in a cell, and ending a record ----

/** A row's cell for a column ("06:00"), within the record (or within `scope`). */
export const cellAt = (page: Page, row: number | string, hhmm: string, scope?: Locator): Locator =>
  (scope ?? lc(page)).locator(`td[data-labour-care-cell][data-row="${String(row)}"][data-column="${col(hhmm)}"]`);

/** Red, as the existing checks read it: a colour whose red is high and green and blue low. */
export const red = /rgb\((1\d\d|2\d\d), \d{1,2}, \d{1,2}\)/;

/**
 * Rules M2 and M4 on screen: the values are on lines of their own, each below the one before it in
 * the page's order, each wholly inside its cell, and the cell does not scroll.
 */
export async function expectOwnLines(cell: Locator, values: Locator): Promise<void> {
  await cell.scrollIntoViewIfNeeded();
  const c = await cell.boundingBox();
  expect(c, 'the cell is drawn').toBeTruthy();
  let bottom = -Infinity;
  const n = await values.count();
  for (let i = 0; i < n; i++) {
    const v = values.nth(i);
    await expect(v, `value ${String(i + 1)} is visible`).toBeVisible();
    const b = (await v.boundingBox())!;
    const text = (await v.textContent()) ?? '';
    expect(b.y, `value ${String(i + 1)} ("${text}") starts below value ${String(i)}, on a line of its own`).toBeGreaterThanOrEqual(bottom - 1);
    expect(b.x, `value ${String(i + 1)} is not cut off on the left`).toBeGreaterThanOrEqual(c!.x - 1);
    expect(b.y, `value ${String(i + 1)} is not cut off at the top`).toBeGreaterThanOrEqual(c!.y - 1);
    expect(b.x + b.width, `value ${String(i + 1)} is not cut off on the right`).toBeLessThanOrEqual(c!.x + c!.width + 1);
    expect(b.y + b.height, `value ${String(i + 1)} is not cut off at the bottom`).toBeLessThanOrEqual(c!.y + c!.height + 1);
    bottom = b.y + b.height;
  }
  const scrolls = await cell.evaluate((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
  expect(scrolls, 'the cell does not scroll; its row grows').toBe(false);
}

/** The initials of a user's person, given name then family name, as the backend has them. */
export async function initialsOf(username: string, password: string): Promise<string> {
  const api = await request.newContext({
    baseURL: `${backendUrl}/ws/rest/v1/`,
    httpCredentials: { username, password, send: 'always' },
  });
  const s = await get<{ user: { person: { display: string } } }>(api, 'session?v=full');
  const words = s.user.person.display.trim().split(/\s+/);
  return `${words[0]?.[0] ?? ''}${words[words.length - 1]?.[0] ?? ''}`.toUpperCase();
}

/** A second, made-up user who is a provider: Grace Owusu, initials GO. */
export async function madeUpMidwife(api: APIRequestContext): Promise<{ username: string; password: string }> {
  const person = await post<{ uuid: string }>(api, 'person', {
    names: [{ givenName: 'Grace', familyName: 'Owusu' }],
    gender: 'F',
    birthdate: '1990-02-02',
  });
  const role = (await get<{ results: { uuid: string; display: string }[] }>(api, 'role?v=default&limit=100')).results.find(
    (r) => r.display === 'System Developer',
  );
  const username = `lcgmidwife${String(Date.now())}`;
  const password = 'Midwife2026x';
  await post(api, 'user', { username, password, person: person.uuid, roles: [role?.uuid] });
  await post(api, 'provider', { person: person.uuid, identifier: username });
  return { username, password };
}

/** Records "pushing began" with its time (names in ../README.md). */
export async function pushingBegan(page: Page, time: string): Promise<void> {
  await lc(page).locator('[data-labour-care-pushing]').click();
  const form = page.locator('[data-labour-care-event-form]');
  await field(form, 'at').fill(col(time));
  await form.locator('[data-labour-care-event-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });
}

/** The five reasons of the ending panel, as the checks name them (../README.md). */
export const endReasons = {
  spontaneousVaginalBirth: { label: 'Spontaneous vaginal birth', words: 'spontaneous vaginal birth', answer: 'recordEndedSpontaneousVaginalBirth' },
  assistedVaginalBirth: { label: 'Assisted vaginal birth (vacuum or forceps)', words: 'assisted vaginal birth', answer: 'recordEndedAssistedVaginalBirth' },
  caesareanBirth: { label: 'Caesarean birth', words: 'caesarean birth', answer: 'recordEndedCaesareanBirth' },
  transferred: { label: 'Transferred to another facility', words: 'transferred', answer: 'recordEndedTransferred' },
  startedInError: { label: 'Started in error', words: 'started in error', answer: '' },
} as const;
export type EndReason = keyof typeof endReasons;

export const endForm = (page: Page): Locator => page.locator('[data-labour-care-end-form]');

/** Opens "End the record" and gives its panel. */
export async function openEnd(page: Page): Promise<Locator> {
  await lc(page).locator('[data-labour-care-end]').click();
  await expect(endForm(page)).toBeVisible();
  return endForm(page);
}

/** Fills the open ending panel: the reason, then what it asks. Does not save. */
export async function fillEnd(
  page: Page,
  reason: EndReason,
  o: { at?: string; to?: string; why?: string } = {},
): Promise<Locator> {
  const form = endForm(page);
  await fill(form, 'endReason', reason);
  if (o.at !== undefined) await field(form, 'endedAt').fill(col(o.at));
  if (o.to !== undefined) await field(form, 'transferredTo').fill(o.to);
  if (o.why !== undefined) await field(form, 'errorReason').fill(o.why);
  return form;
}

/** Ends the record and waits for the panel to close. */
export async function endRecord(
  page: Page,
  reason: EndReason,
  o: { at?: string; to?: string; why?: string } = {},
): Promise<void> {
  await openEnd(page);
  const form = await fillEnd(page, reason, o);
  await form.locator('[data-labour-care-end-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });
}

/** The header's line saying how the record ended; the one in force, or one marked entered in error. */
export const ended = (page: Page): Locator =>
  lc(page).locator('[data-labour-care-header-item="ended"]:not([data-voided="true"])');
export const endedInError = (page: Page): Locator =>
  lc(page).locator('[data-labour-care-header-item="ended"][data-voided="true"]');

/** Marks something on the record entered in error, with a reason; checks the reason is required. */
export async function markEnteredInError(page: Page, target: Locator, reason: string): Promise<void> {
  await target.click();
  await page.locator('[data-labour-care-entered-in-error]').click();
  const form = page.locator('[data-labour-care-error-form]');
  await expect(form.locator('[data-labour-care-error-save]'), 'not without a reason').toBeDisabled();
  await field(form, 'errorReason').fill(reason);
  await form.locator('[data-labour-care-error-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });
}

/** The labour care observations of the woman's encounters that are not voided, by setting name. */
export async function liveObs(api: APIRequestContext, w: Woman, name: string): Promise<SavedObs[]> {
  const s = await settings(api);
  const uuid = s.concepts[name];
  expect(uuid, `the site sets concepts.${name}`).toBeTruthy();
  return (await labourEncounters(api, w)).flatMap((e) => e.obs).filter((o) => o.concept.uuid === uuid && !o.voided);
}

/** An observation as the backend now has it, with why it was voided. */
export const obsNow = (api: APIRequestContext, uuid: string) =>
  get<{ voided: boolean; auditInfo?: { voidReason?: string } }>(api, `obs/${uuid}?v=full`);

/** The same time, read back from the backend (a date-and-time value or obsDatetime). */
export const sameTime = (saved: unknown, hhmm: string): boolean => Date.parse(String(saved)) === at(hhmm);

/** A planted fault in the browser, for showing the checks go red (../faults/README). */
export const test = base.extend<{ plant: void }>({
  plant: [
    async ({ page }, use) => {
      const plant = process.env['LCG_PLANT'] ?? '';
      if (['26', '27', '28'].includes(plant)) {
        // Amendment 1's faults 26 to 28, planted in what the module sends to the backend.
        const s = (await (await page.request.get(`${siteUrl}labour-care.config.json`)).json())[moduleName] as {
          concepts: Record<string, string>;
        };
        await page.route(/\/ws\/rest\/v1\/encounter$/, async (route) => {
          const req = route.request();
          if (req.method() !== 'POST') return route.continue();
          const body = req.postDataJSON() as { obs?: { concept?: string | { uuid: string }; value?: unknown }[] };
          const id = (c: unknown) => (typeof c === 'string' ? c : (c as { uuid?: string } | undefined)?.uuid);
          const ofConcept = (o: { concept?: unknown }, name: string) => id(o.concept) === s.concepts[name];
          if (plant === '26') {
            // 26. Ending saves the time and no reason.
            body.obs = (body.obs ?? []).filter((o) => !ofConcept(o, 'labourRecordEnded'));
          }
          for (const o of body.obs ?? []) {
            // 27. A caesarean birth is saved as a vaginal birth.
            if (plant === '27' && ofConcept(o, 'labourRecordEnded') && id(o.value) === s.concepts['recordEndedCaesareanBirth']) {
              o.value = s.concepts['recordEndedSpontaneousVaginalBirth'];
            }
            // 28. A transfer saves its time as a time of birth.
            if (plant === '28' && ofConcept(o, 'transferredAt')) o.concept = s.concepts['birthRecorded'];
          }
          return route.continue({ postData: JSON.stringify(body) });
        });
      }
      if (plant === '35') {
        // 35, its backend half: started in error leaves the record's observations unvoided. Every
        // void the page asks for is answered as done and never reaches the backend.
        await page.route(/\/ws\/rest\/v1\/(obs|encounter)\/[0-9a-f-]{36}/, async (route) => {
          const req = route.request();
          if (req.method() === 'DELETE') return route.fulfill({ status: 204 });
          if (req.method() === 'POST' && /void/i.test(req.postData() ?? '')) return route.fulfill({ status: 200, json: { voided: true } });
          return route.continue();
        });
      }
      if (process.env['LCG_PLANT'] === '14') {
        // Fault 14: the time of observation is ignored and the time of saving is used.
        await page.route(/\/ws\/rest\/v1\/encounter$/, async (route) => {
          const req = route.request();
          if (req.method() !== 'POST') return route.continue();
          const body = req.postDataJSON() as { obs?: { obsDatetime?: string }[] };
          const saving = await page.evaluate(() => new Date().toISOString());
          for (const o of body.obs ?? []) if (o.obsDatetime) o.obsDatetime = saving;
          return route.continue({ postData: JSON.stringify(body) });
        });
      }
      await use();
    },
    { auto: true },
  ],
});
export { expect };
