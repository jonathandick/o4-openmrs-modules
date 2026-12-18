// What the browser scenarios share: the site and the backend, the made-up patients, the clock, and
// the steps on the page. Every name used on the page is from "The interface a checks session needs"
// of the spec, except those listed in ../README.md, "Shapes the checks assume". Adapted from the
// Labour Care Guide's checks (labour-care-guide/checks/browser/support.ts), copied, not imported.
//
// The backend is reached here through Playwright's request context, as test set-up and to read what
// was saved. This file is not the module's code. Never the public dev3 server.
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { ANSWERS } from '../clinical/expected.mts';

export { expect, test };

export const siteUrl = process.env['CCC_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
/** The site's settings file for this module (the builder's try-it.sh serves test-backend/critical-care-chart/site-settings.json). */
export const settingsUrl = process.env['CCC_SETTINGS_URL'] ?? `${siteUrl}critical-care-chart.config.json`;
const backendUrl = process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/critical-care-chart';
const loginLocation = 'Outpatient Clinic';
const wardLocation = 'Inpatient Ward';

// The browser's zone. Not UTC, so a time shown in UTC by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offset = '+03:00';
const zoneMs = 3 * 3_600_000;

/** The first day of every admission: three days before today, so no time is in the backend's future. */
export const day = (() => {
  const d = new Date(Date.now() + zoneMs);
  d.setUTCDate(d.getUTCDate() - 3);
  return d.toISOString().slice(0, 10);
})();

/** "08:20" on the day (or `plusDays` after it), as milliseconds. */
export const at = (hhmm: string, plusDays = 0): number => Date.parse(`${day}T${hhmm}:00${offset}`) + plusDays * 86_400_000;
/** A time as the interface writes it in attributes: YYYY-MM-DDTHH:MM, local. */
export const stamp = (ms: number): string => new Date(ms + zoneMs).toISOString().slice(0, 16);
/** The interface's column name for the clock hour holding `ms`: YYYY-MM-DDTHH:00. */
export const column = (ms: number): string => `${stamp(ms).slice(0, 13)}:00`;

// ---- The backend, for set-up and for reading what was saved ----

export async function backend(user = adminUser, password = adminPassword): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: `${backendUrl}/ws/rest/v1/`,
    httpCredentials: { username: user, password, send: 'always' },
  });
}

async function json<T>(r: Awaited<ReturnType<APIRequestContext['get']>>, what: string): Promise<T> {
  if (!r.ok()) throw new Error(`${what}: HTTP ${String(r.status())} ${(await r.text()).slice(0, 400)}`);
  return (await r.json()) as T;
}
export const get = async <T>(api: APIRequestContext, path: string): Promise<T> => json<T>(await api.get(path), `GET ${path}`);
export const post = async <T>(api: APIRequestContext, path: string, data: unknown): Promise<T> =>
  json<T>(await api.post(path, { data }), `POST ${path}`);

type Uuid = { uuid: string };
type Results<T> = { results: T[] };

export interface Settings {
  encounterTypeUuid: string;
  admissionEncounterTypeUuid: string;
  dischargeEncounterTypeUuid: string;
  encounterRoleUuid?: string;
  fluidDayStartsAt?: string;
  concepts: Record<string, string>;
}

/** The module's settings as the site serves them (the test site's settings file). */
export async function settings(api: APIRequestContext): Promise<Settings> {
  const all = await json<Record<string, Settings>>(await api.get(settingsUrl), 'settings');
  const s = all[moduleName];
  if (!s) throw new Error(`${settingsUrl} has no "${moduleName}"`);
  return s;
}

const letters = (n: number): string =>
  Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

const locationUuid = async (api: APIRequestContext, name: string): Promise<string> => {
  const l = (await get<Results<Uuid & { display: string }>>(api, `location?q=${encodeURIComponent(name)}&v=default`)).results.find(
    (r) => r.display === name,
  );
  if (!l) throw new Error(`no location "${name}"`);
  return l.uuid;
};

export interface Patient {
  uuid: string;
  visitUuid?: string;
  /** Given and family name, as the backend has them. */
  name: string;
}

/**
 * A made-up adult (born 1968, family name `Ccccheck` and six random letters). Unless told otherwise:
 * an active visit at "Inpatient Ward" from 00:01 on the day, and an "Admission" encounter in it at 06:00.
 */
export async function madeUpPatient(
  api: APIRequestContext,
  o: { visit?: boolean; admittedAt?: number | null } = {},
): Promise<Patient> {
  const idType = (await get<Results<Uuid & { display: string }>>(api, 'patientidentifiertype?v=default')).results.find(
    (t) => t.display === 'OpenMRS ID',
  );
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((s) => s.identifierType.uuid === idType.uuid && s.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const familyName = `Ccccheck${letters(6)}`;
  const patient = await post<Uuid>(api, 'patient', {
    person: { gender: 'M', birthdate: '1968-09-14', names: [{ givenName: 'Tomas', familyName }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location: await locationUuid(api, loginLocation), preferred: true }],
  });
  const p: Patient = { uuid: patient.uuid, name: `Tomas ${familyName}` };
  if (o.visit === false) return p;
  const visitType = (await get<Results<Uuid & { display: string }>>(api, 'visittype?v=default')).results.find(
    (t) => t.display === 'Facility Visit',
  );
  if (!visitType) throw new Error('no visit type "Facility Visit"');
  const visit = await post<Uuid>(api, 'visit', {
    patient: patient.uuid,
    visitType: visitType.uuid,
    location: await locationUuid(api, wardLocation),
    startDatetime: new Date(at('00:01')).toISOString(),
  });
  p.visitUuid = visit.uuid;
  const admittedAt = o.admittedAt === undefined ? at('06:00') : o.admittedAt;
  if (admittedAt !== null) await encounterOf(api, p, 'admissionEncounterTypeUuid', admittedAt);
  return p;
}

/** An encounter of one of the site's types (admission, discharge) in the patient's visit. */
export async function encounterOf(
  api: APIRequestContext,
  p: Patient,
  type: 'admissionEncounterTypeUuid' | 'dischargeEncounterTypeUuid',
  time: number,
): Promise<void> {
  const s = await settings(api);
  await post(api, 'encounter', {
    patient: p.uuid,
    visit: p.visitUuid,
    encounterType: s[type],
    encounterDatetime: new Date(time).toISOString(),
    location: await locationUuid(api, wardLocation),
  });
}
export const discharge = (api: APIRequestContext, p: Patient, time: number): Promise<void> =>
  encounterOf(api, p, 'dischargeEncounterTypeUuid', time);

/** The provider of the user `api` logs in as, if the backend says. */
async function currentProvider(api: APIRequestContext): Promise<string | undefined> {
  const s = await get<{ currentProvider?: Uuid | null }>(api, 'session?v=custom:(currentProvider:(uuid))');
  return s.currentProvider?.uuid;
}

/**
 * Saves through the backend what the module would save (spec, "What is saved"), for scenarios whose
 * subject is the grid and not the form: one encounter of the chart's type, one observation per value
 * at the time of observation. Coded values are given as their codes (A, V, P, U; Air, NC, ...) or,
 * with `raw`, as a concept's id. With `start`, it is the chart's start instead (the weight only).
 */
export async function saveThroughBackend(
  api: APIRequestContext,
  p: Patient,
  time: number,
  values: Record<string, number | string>,
  o: { raw?: boolean } = {},
): Promise<void> {
  const s = await settings(api);
  const provider = await currentProvider(api);
  const obs = Object.entries(values).map(([key, v]) => {
    const concept = s.concepts[key];
    if (!concept) throw new Error(`the site sets no concepts.${key}`);
    const answer = ANSWERS[key]?.[String(v)];
    const value = !o.raw && answer ? s.concepts[answer] : v;
    return { concept, value, obsDatetime: new Date(time).toISOString() };
  });
  await post(api, 'encounter', {
    patient: p.uuid,
    visit: p.visitUuid,
    encounterType: s.encounterTypeUuid,
    encounterDatetime: new Date(time).toISOString(),
    location: await locationUuid(api, wardLocation),
    obs,
    ...(provider && s.encounterRoleUuid ? { encounterProviders: [{ provider, encounterRole: s.encounterRoleUuid }] } : {}),
  });
}
/** Starts the chart through the backend, as "Start chart" saves it. */
export const startThroughBackend = (api: APIRequestContext, p: Patient, time: number, weight?: number): Promise<void> =>
  saveThroughBackend(api, p, time, weight === undefined ? {} : { weight });

export interface SavedObs {
  uuid: string;
  concept: Uuid;
  value: unknown;
  obsDatetime: string;
  voided?: boolean;
}
export interface SavedEncounter {
  uuid: string;
  encounterDatetime: string;
  visit: Uuid | null;
  encounterType: Uuid;
  obs: SavedObs[];
  encounterProviders: { provider: Uuid; encounterRole: Uuid }[];
}

/** The patient's "Critical care chart" encounters, with their observations. */
export async function chartEncounters(api: APIRequestContext, p: Patient): Promise<SavedEncounter[]> {
  const s = await settings(api);
  const rep =
    'custom:(uuid,encounterDatetime,visit:(uuid),encounterType:(uuid),obs:(uuid,concept:(uuid),value,obsDatetime,voided),encounterProviders:(provider:(uuid),encounterRole:(uuid)))';
  return (await get<Results<SavedEncounter>>(api, `encounter?patient=${p.uuid}&encounterType=${s.encounterTypeUuid}&v=${rep}`)).results;
}

/** Every observation of the chart that is not voided, as [setting name, value], sorted. */
export async function savedValues(api: APIRequestContext, p: Patient): Promise<[string, unknown][]> {
  const s = await settings(api);
  const byUuid = Object.fromEntries(Object.entries(s.concepts).map(([k, v]) => [v, k]));
  return (await chartEncounters(api, p))
    .flatMap((e) => e.obs)
    .filter((o) => !o.voided)
    .map((o): [string, unknown] => [byUuid[o.concept.uuid] ?? o.concept.uuid, o.value])
    .sort((a, b) => String(a).localeCompare(String(b)));
}

/** The same time, read back from the backend. */
export const sameTime = (saved: unknown, ms: number): boolean => Date.parse(String(saved)) === ms;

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

export const cc = (page: Page): Locator => page.locator('[data-critical-care]');
export const chartAddress = (p: Patient): string => `${siteUrl}patient/${p.uuid}/chart/critical-care-chart`;

/** Sets the browser's clock ("the clock" of the spec) and opens the patient's critical care page. */
export async function open(page: Page, p: Patient, now: number): Promise<void> {
  await page.clock.setFixedTime(new Date(now));
  await page.goto(chartAddress(p));
  await expect(cc(page)).toBeVisible({ timeout: 60_000 });
  await expect(cc(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
}

export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-critical-care-field="${name}"]`);

/** Fills a field by its name: a text or time field is typed in, a choice is chosen. */
export async function fill(scope: Locator, name: string, value: string): Promise<void> {
  const first = field(scope, name).first();
  const tag = await first.evaluate((e) => `${e.tagName}:${(e as HTMLInputElement).type ?? ''}`, undefined, { timeout: 15_000 });
  if (tag.startsWith('SELECT')) {
    await first.selectOption(value);
  } else if (tag === 'INPUT:radio' || (!tag.startsWith('INPUT') && !tag.startsWith('TEXTAREA'))) {
    await scope
      .locator(`[data-critical-care-field="${name}"][value="${value}"], [data-critical-care-field="${name}"] input[value="${value}"]`)
      .check({ force: true });
  } else {
    await first.fill(value);
  }
}

/** "Start critical care chart", the start time and the weight, "Start chart"; waits for the chart. */
export async function startChart(page: Page, startAt: number, weight?: string): Promise<void> {
  await cc(page).locator('[data-critical-care-start]').click();
  const form = cc(page).locator('[data-critical-care-start-form]');
  await expect(form).toBeVisible();
  await fill(form, 'startAt', stamp(startAt));
  if (weight !== undefined) await fill(form, 'weight', weight);
  await form.locator('[data-critical-care-start-save]').click();
  await expect(cc(page)).toHaveAttribute('data-state', 'chart', { timeout: 30_000 });
}

export const panel = (page: Page): Locator => page.locator('[data-critical-care-panel]');

/** Opens "Record observations" and gives the form; sets nothing. */
export async function openEntry(page: Page): Promise<Locator> {
  await cc(page).locator('[data-critical-care-record]').click();
  await expect(panel(page)).toBeVisible();
  return panel(page);
}

/** Opens "Record observations", sets the time of observation and fills the fields. Does not save. */
export async function enter(page: Page, observedAt: number, values: Record<string, string>): Promise<Locator> {
  const p = await openEntry(page);
  await fill(p, 'observedAt', stamp(observedAt));
  for (const [name, value] of Object.entries(values)) await fill(p, name, value);
  return p;
}

/** Records observations and waits until the panel has closed. */
export async function record(page: Page, observedAt: number, values: Record<string, string>): Promise<void> {
  const p = await enter(page, observedAt, values);
  await p.locator('[data-critical-care-save]').click();
  await expect(p).toBeHidden({ timeout: 30_000 });
}

/** A row's cell for the column holding `time`. */
export const cell = (page: Page, row: number, time: number): Locator =>
  cc(page).locator(`td[data-critical-care-cell][data-row="${String(row)}"][data-column="${column(time)}"]`);

/** Every entered value shown in a row's cell for the column holding `time`. */
export const values = (page: Page, row: number, time: number): Locator => cell(page, row, time).locator('[data-critical-care-value]');

/**
 * A worked-out row's value in the column holding `time`: the cell's own `data-value`, or, where a
 * cell holds several (MAP, one for each pair, rule T2), each element inside it with `data-value`.
 */
export const worked = (page: Page, row: number, time: number): Locator =>
  cc(page).locator(
    `td[data-critical-care-cell][data-row="${String(row)}"][data-column="${column(time)}"][data-value]:not([data-value=""]), ` +
      `td[data-critical-care-cell][data-row="${String(row)}"][data-column="${column(time)}"] [data-value]:not([data-value=""])`,
  );

/** Every entered value on the page, in rows that are entered (not 4, not 17 to 21). */
export const enteredValues = (page: Page): Locator =>
  cc(page).locator(
    [1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]
      .map((r) => `td[data-critical-care-cell][data-row="${String(r)}"] [data-critical-care-value]`)
      .join(', '),
  );

/** Red, as the Labour Care Guide's checks read it: a colour whose red is high and green and blue low. */
export const red = /rgb\((1\d\d|2\d\d), \d{1,2}, \d{1,2}\)/;

/**
 * Gives the site other values for some of the module's settings: the site's settings file is served
 * changed, so the same build serves. `drop` names settings to leave out (`concepts.peep`). Call before
 * the page is loaded.
 */
export async function withSettings(page: Page, o: { set?: Record<string, unknown>; drop?: string[] }): Promise<void> {
  await page.route(
    (url) => url.href.split('?')[0] === settingsUrl,
    async (route) => {
      const response = await route.fetch();
      const all = (await response.json()) as Record<string, Record<string, unknown>>;
      const mine: Record<string, unknown> = { ...(all[moduleName] ?? {}), ...(o.set ?? {}) };
      mine['concepts'] = { ...((mine['concepts'] as Record<string, unknown> | undefined) ?? {}) };
      for (const name of o.drop ?? []) {
        if (name.startsWith('concepts.')) delete (mine['concepts'] as Record<string, unknown>)[name.slice('concepts.'.length)];
        else delete mine[name];
      }
      all[moduleName] = mine;
      await route.fulfill({ response, json: all });
    },
  );
}

// ---- O3 around the module: its menu, its side panel's warning (as the Labour Care Guide's checks) ----

export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });

/** Follows a link of the chart's left menu, inside the app (no reload). */
export async function chartPage(page: Page, name: string): Promise<void> {
  const link = leftMenu(page).getByRole('link', { name, exact: true });
  await link.click();
  const href = await link.getAttribute('href');
  if (href) await expect.poll(() => decodeURI(new URL(page.url()).pathname)).toBe(decodeURI(new URL(href, page.url()).pathname));
}

// O3 draws "Discard changes" as a danger button, whose name a screen reader hears as "danger Discard changes".
const discardName = /(^|\s)Discard changes$/;
/** O3's warning before a half-typed form is thrown away. */
export const discardWarning = (page: Page): Locator =>
  page
    .locator('[role="dialog"], [role="alertdialog"]')
    .filter({ has: page.getByRole('button', { name: discardName }) })
    .filter({ visible: true });
export const keepEditing = (page: Page): Locator => discardWarning(page).getByRole('button', { name: 'Keep editing', exact: true });
export const discardChanges = (page: Page): Locator => discardWarning(page).getByRole('button', { name: discardName });

/** A mark on this very page: a reload wipes it. */
export async function markPage(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { cccSamePage?: boolean }).cccSamePage = true;
  });
}
export async function expectSamePage(page: Page): Promise<void> {
  expect(await page.evaluate(() => (window as unknown as { cccSamePage?: boolean }).cccSamePage), 'the browser page was not reloaded').toBe(true);
}

// ---- Another user ----

/** The display name of a user's person, as the backend has it. */
export async function personName(user: string, password: string): Promise<string> {
  const s = await get<{ user: { person: { display: string } } }>(await backend(user, password), 'session?v=full');
  return s.user.person.display.trim();
}

/** A second, made-up user who is a provider: a nurse, Amani Ccnurse and six letters. */
export async function madeUpNurse(api: APIRequestContext): Promise<{ username: string; password: string; name: string }> {
  const family = `Ccnurse${letters(6)}`;
  const person = await post<Uuid>(api, 'person', { names: [{ givenName: 'Amani', familyName: family }], gender: 'F', birthdate: '1991-03-03' });
  const role = (await get<Results<Uuid & { display: string }>>(api, 'role?v=default&limit=100')).results.find(
    (r) => r.display === 'System Developer',
  );
  const username = `cccnurse${String(Date.now())}`;
  const password = 'Nurse2026xx';
  await post(api, 'user', { username, password, person: person.uuid, roles: [role?.uuid] });
  await post(api, 'provider', { person: person.uuid, identifier: username });
  return { username, password, name: `Amani ${family}` };
}
