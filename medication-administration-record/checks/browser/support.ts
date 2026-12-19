// What the browser scenarios share: the site and the backend, the made-up patients, their orders
// and dose records, the clock, and the steps on the page. Every name used on the page is from "The
// interface a checks session needs" of the spec, except those listed in ../README.md ("Shapes the
// checks fix"). Laid out as the mental health follow-up checks are; nothing is imported across
// modules.
//
// The backend is reached here through Playwright's request context, as test set-up, to read what
// was saved, and to void what a check made. This file is not the module's code. Never a public
// demo server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['MAR_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['O4_BACKEND_URL'] ?? process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['O4_BACKEND_USER'] ?? process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['O4_BACKEND_PASSWORD'] ?? process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/medication-administration-record';
/** The ward the scenarios log in at, and where orders and records are made. */
export const loginLocation = 'Inpatient Ward';
/** The test backend's admin, as the scenarios name the person recording. */
export const adminName = 'Super User';

// The browser's zone: the clinic's clock. Not UTC (the test backend's server is on UTC), so a time
// shown in the server's zone by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offsetHours = 3;

/** "Today" and "now" of the spec's scenarios: Friday 18 Dec 2026, 11:20. */
export const today = '2026-12-18';
export const yesterday = '2026-12-17';
export const nowTime = '11:20';

/** A clinic time as JavaScript reads it. */
export const iso = (ymd: string, hhmm: string): string => `${ymd}T${hhmm}:00.000+03:00`;
/** A clinic time as the backend takes it. */
export const forBackend = (ymd: string, hhmm: string): string => `${ymd}T${hhmm}:00.000+0300`;
/** A clinic time as the spec's interface writes it: `YYYY-MM-DDTHH:MM`. */
export const t = (ymd: string, hhmm: string): string => `${ymd}T${hhmm}`;

/** A time the backend gave back, as `YYYY-MM-DDTHH:MM` on the clinic's clock. */
export function clinic(saved: string): string {
  const ms = Date.parse(saved.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  if (Number.isNaN(ms)) return saved;
  return new Date(ms + offsetHours * 3_600_000).toISOString().slice(0, 16);
}

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

// ---- The site's settings ----

/**
 * The settings the spec fixes for the test backend ("The concept for every setting"). The module's
 * own `test-backend/site-settings.json` is read instead when it is there (MAR_SETTINGS names
 * another file); the spec's ids are the fallback.
 */
const specSettings = {
  careSettingUuid: 'c365e560-c3ec-11e3-9c1a-0800200c9a66',
  encounterTypeUuid: '7d3a4c61-2b8e-4f0a-9c55-0e1f6a2b3c4d',
  encounterRoleUuid: 'a0b03050-c99b-11e0-9572-0800200c9a66',
  notGivenReasons: [127750, 1899, 1754, 122983, 5622].map(ciel),
  heldReasons: [170412, 168097, 168096, 5622].map(ciel),
  concepts: {
    administrationStatus: '9b1f2e64-5a0c-4d7e-8f31-6c2a7e9d0b15',
    given: ciel(1267),
    notGiven: ciel(1118),
    held: ciel(167154),
    scheduledTime: '3c8e5f20-7b1d-4a96-a2e4-5d0f9c1b7e38',
    reason: '5e2d7a93-1c4f-4b08-9e6a-8f3b2c0d1a57',
    otherReason: ciel(5622),
    note: ciel(161011),
  },
};
export type Settings = typeof specSettings;

/** MAR_SETTINGS, else the module's own file, found from the folder the checks are run in, upwards. */
function settingsFile(): string | null {
  if (process.env['MAR_SETTINGS']) return process.env['MAR_SETTINGS'];
  for (let dir = process.cwd(); dirname(dir) !== dir; dir = dirname(dir)) {
    const inside = join(dir, 'medication-administration-record', 'test-backend', 'site-settings.json');
    if (existsSync(inside)) return inside;
    const here = join(dir, 'test-backend', 'site-settings.json');
    if (dir.endsWith('medication-administration-record') && existsSync(here)) return here;
  }
  return null;
}

/** The module's settings: its test set-up's file, keyed by the module's name, nested or flat; or the spec's. */
export function settings(): Settings {
  const f = settingsFile();
  if (!f) return specSettings;
  const all = JSON.parse(readFileSync(f, 'utf8')) as Record<string, unknown>;
  const s = (all[moduleName] ?? all) as Record<string, unknown>;
  const concepts = { ...specSettings.concepts, ...((s['concepts'] as Record<string, string> | undefined) ?? {}) };
  for (const name of Object.keys(specSettings.concepts)) {
    const flat = s[`concepts.${name}`];
    if (typeof flat === 'string') (concepts as Record<string, string>)[name] = flat;
  }
  return { ...specSettings, ...(s as Partial<Settings>), concepts };
}
export const c = (): Settings['concepts'] => settings().concepts;

/** Sets a setting by its spec name (`heldReasons`, `concepts.scheduledTime`), nested or flat. */
export function setSetting(s: Record<string, unknown>, name: string, value: unknown): Record<string, unknown> {
  const [head, tail] = name.split('.') as [string, string | undefined];
  if (tail !== undefined && s[head] && typeof s[head] === 'object') {
    return { ...s, [head]: { ...(s[head] as Record<string, unknown>), [tail]: value } };
  }
  return { ...s, [name]: value };
}

/**
 * Gives the site other values for the module's settings: any JSON settings file the site serves
 * (`*config.json` or `*settings.json`) that holds the module's settings is served with them
 * changed, so the same build serves. Call before the page is loaded.
 */
export async function withSettings(page: Page, change: (s: Record<string, unknown>) => Record<string, unknown>): Promise<void> {
  await page.route(/(config|settings)\.json(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    let all: Record<string, unknown>;
    try {
      all = (await response.json()) as Record<string, unknown>;
    } catch {
      return route.fulfill({ response });
    }
    if (all[moduleName]) all[moduleName] = change(structuredClone(all[moduleName]) as Record<string, unknown>);
    await route.fulfill({ response, json: all });
  });
}

// ---- The backend, for set-up, for reading what was saved, and for voiding what was made ----

export async function backend(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: `${backendUrl}/ws/rest/v1/`,
    httpCredentials: { username: adminUser, password: adminPassword, send: 'always' },
  });
}

async function json<T>(r: Awaited<ReturnType<APIRequestContext['get']>>, what: string): Promise<T> {
  if (!r.ok()) throw new Error(`${what}: HTTP ${String(r.status())} ${(await r.text()).slice(0, 400)}`);
  const text = await r.text();
  return (text ? JSON.parse(text) : {}) as T;
}
export const get = async <T,>(api: APIRequestContext, path: string): Promise<T> => json<T>(await api.get(path), `GET ${path}`);
export const post = async <T,>(api: APIRequestContext, path: string, data: unknown): Promise<T> =>
  json<T>(await api.post(path, { data }), `POST ${path}`);

type Uuid = { uuid: string };
type Named = Uuid & { display: string };
type Results<T> = { results: T[] };

const letters = (n: number): string =>
  Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

const cache = new Map<string, unknown>();
async function once<T>(key: string, f: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, await f());
  return cache.get(key) as T;
}

/** The ward, "Inpatient Ward". */
export const location = (api: APIRequestContext): Promise<Uuid> =>
  once('location', async () => {
    const l = (await get<Results<Named>>(api, `location?q=${encodeURIComponent(loginLocation)}&v=default`)).results.find((x) => x.display === loginLocation);
    if (!l) throw new Error(`no location "${loginLocation}"`);
    return l;
  });

/** The test backend's encounter type "Order", for the encounter each order is made in. */
const orderEncounterType = (api: APIRequestContext): Promise<Uuid> =>
  once('orderType', async () => {
    const e = (await get<Results<Named>>(api, 'encountertype?q=Order&v=default')).results.find((x) => x.display === 'Order');
    if (!e) throw new Error('no encounter type "Order"');
    return e;
  });

/** The care setting "Outpatient", for scenario 2's outpatient order. */
const outpatient = (api: APIRequestContext): Promise<Uuid> =>
  once('outpatient', async () => {
    const s = (await get<Results<Named>>(api, 'caresetting?v=default')).results.find((x) => x.display === 'Outpatient');
    if (!s) throw new Error('no care setting "Outpatient"');
    return s;
  });

/** The admin's provider: the session's, else the provider whose person is the admin's. */
export const adminProvider = (api: APIRequestContext): Promise<Uuid> =>
  once('provider', async () => {
    const s = await get<{ currentProvider?: Uuid | null; user?: { person?: Named } }>(api, 'session');
    if (s.currentProvider?.uuid) return { uuid: s.currentProvider.uuid };
    const person = s.user?.person;
    if (!person) throw new Error('no session user');
    const p = (await get<Results<Uuid & { person?: Uuid }>>(api, `provider?q=${encodeURIComponent(person.display)}&v=custom:(uuid,person:(uuid))`)).results.find(
      (x) => x.person?.uuid === person.uuid,
    );
    if (!p) throw new Error(`no provider for ${person.display}`);
    return { uuid: p.uuid };
  });

interface OrderConfig {
  drugRoutes: Named[];
  drugDosingUnits: Named[];
  drugDispensingUnits: Named[];
  orderFrequencies: Named[];
}
const orderConfig = (api: APIRequestContext): Promise<OrderConfig> => once('orderConfig', () => get<OrderConfig>(api, 'orderentryconfig'));
async function fromConfig(api: APIRequestContext, list: keyof OrderConfig, match: RegExp): Promise<string> {
  const found = (await orderConfig(api))[list].find((x) => match.test(x.display));
  if (!found) throw new Error(`no ${list} matching ${String(match)}`);
  return found.uuid;
}

/** A drug of the test backend by its name: the exact name, else the first whose name starts with it. */
const drug = (api: APIRequestContext, name: string): Promise<Uuid & { concept: Uuid }> =>
  once(`drug:${name}`, async () => {
    type Drug = Uuid & { name?: string; display: string; concept: Uuid };
    const ds = (await get<Results<Drug>>(api, `drug?q=${encodeURIComponent(name.split(' ')[0]!)}&v=custom:(uuid,display,name,concept:(uuid))`)).results;
    const n = (d: Drug) => (d.name ?? d.display).toLowerCase();
    const d = ds.find((x) => n(x) === name.toLowerCase()) ?? ds.find((x) => n(x).startsWith(name.toLowerCase()));
    if (!d) throw new Error(`no drug "${name}" on the test backend (found ${ds.map(n).join(', ')})`);
    return d;
  });

export interface Patient {
  uuid: string;
  name: string;
}

/** Patients this worker made, voided by `voidMadeUp` after each test. */
const made: Patient[] = [];
/** Each patient's encounter of type "Order", dated before every order. */
const orderEncounters = new Map<string, string>();

/** A made-up patient (family name `Marcheck` and six random letters), born 2 Apr 1971. */
export async function madeUpPatient(api: APIRequestContext): Promise<Patient> {
  const idType = (await get<Results<Named>>(api, 'patientidentifiertype?v=default')).results.find((x) => x.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((s) => s.identifierType.uuid === idType.uuid && s.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const familyName = `Marcheck${letters(6)}`;
  const patient = await post<Uuid>(api, 'patient', {
    person: { gender: 'M', birthdate: '1971-04-02', names: [{ givenName: 'Madeup', familyName }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location: (await location(api)).uuid, preferred: true }],
  });
  const p = { uuid: patient.uuid, name: `Madeup ${familyName}` };
  made.push(p);
  return p;
}

/** Voids every encounter of the patients made (which voids their orders), then the patients. */
export async function voidMadeUp(): Promise<void> {
  if (made.length === 0) return;
  const api = await backend();
  const reason = encodeURIComponent('made-up, by a check');
  for (const p of made.splice(0)) {
    orderEncounters.delete(p.uuid);
    const encounters = (await get<Results<Uuid>>(api, `encounter?patient=${p.uuid}&v=custom:(uuid)`)).results;
    for (const e of encounters) await api.delete(`encounter/${e.uuid}?reason=${reason}`);
    await api.delete(`patient/${p.uuid}?reason=${reason}`);
  }
  await api.dispose();
}

/** The encounter the patient's orders are made in: type "Order", at the ward, 16 Dec 2026 10:00. */
async function orderEncounter(api: APIRequestContext, p: Patient): Promise<string> {
  const known = orderEncounters.get(p.uuid);
  if (known) return known;
  const e = await post<Uuid>(api, 'encounter', {
    patient: p.uuid,
    encounterType: (await orderEncounterType(api)).uuid,
    encounterDatetime: forBackend('2026-12-16', '10:00'),
    location: (await location(api)).uuid,
    encounterProviders: [{ provider: (await adminProvider(api)).uuid, encounterRole: settings().encounterRoleUuid }],
  });
  orderEncounters.set(p.uuid, e.uuid);
  return e.uuid;
}

/** An order as a scenario names it. Times are `YYYY-MM-DDTHH:MM` on the clinic's clock. */
export interface MadeOrder {
  drug: string;
  dose?: number;
  route?: 'oral' | 'inhalation';
  frequency?: string;
  /** Its start: the date activated, or, with `scheduled`, the scheduled date. 17 Dec 2026 07:00 unless told. */
  start?: string;
  /** Start on a scheduled date (ON_SCHEDULED_DATE), activated 17 Dec 2026 07:00. */
  scheduled?: boolean;
  autoExpire?: string;
  /** As needed, with this condition. */
  asNeeded?: string;
  /** Free-text dosing, with these instructions (no dose, route or frequency). */
  freeText?: string;
  /** An outpatient order, with a quantity and refills. */
  outpatient?: boolean;
}

/** The scenarios' orders ("Unless the scenario says otherwise"). */
export const ORDERS = {
  A: { drug: 'Amoxicillin 500mg', dose: 500, route: 'oral', frequency: 'Every six hours' },
  B: { drug: 'Amlodipine 5mg', dose: 5, route: 'oral', frequency: 'Once daily' },
  C: { drug: 'Atenolol 50mg', dose: 50, route: 'oral', frequency: 'Twice daily' },
  D: { drug: 'Acetaminophen 325 mg', dose: 650, route: 'oral', frequency: 'Every six hours', asNeeded: 'pain' },
  E: { drug: 'Advil 400mg', dose: 400, route: 'oral', frequency: 'Every six hours', start: t(today, '09:00') },
  F: { drug: 'Allegra 180mg', dose: 180, route: 'oral', frequency: 'Every six hours', autoExpire: t(today, '12:00') },
  G: { drug: 'Azithromycin', dose: 500, route: 'oral', frequency: 'Once daily', start: t('2026-12-19', '08:00'), scheduled: true },
  H: { drug: 'Aspirin 325mg', freeText: '325 mg by mouth at night' },
  J: { drug: 'Albuterol Inhalation 2.5mg/3ml', dose: 2.5, route: 'inhalation', frequency: 'Every hour', start: t(today, '07:00') },
} satisfies Record<string, MadeOrder>;

const split = (ymdhm: string): [string, string] => [ymdhm.slice(0, 10), ymdhm.slice(11, 16)];

/** Makes an order through the REST API, in the patient's "Order" encounter dated before it. Gives its id. */
export async function addOrder(api: APIRequestContext, p: Patient, o: MadeOrder): Promise<string> {
  const d = await drug(api, o.drug);
  const start = o.start ?? t(yesterday, '07:00');
  const activated = o.scheduled ? t(yesterday, '07:00') : start;
  const body: Record<string, unknown> = {
    type: 'drugorder',
    action: 'NEW',
    patient: p.uuid,
    encounter: await orderEncounter(api, p),
    careSetting: o.outpatient ? (await outpatient(api)).uuid : settings().careSettingUuid,
    orderer: (await adminProvider(api)).uuid,
    drug: d.uuid,
    concept: d.concept.uuid,
    dateActivated: forBackend(...split(activated)),
    urgency: o.scheduled ? 'ON_SCHEDULED_DATE' : 'ROUTINE',
    ...(o.scheduled ? { scheduledDate: forBackend(...split(start)) } : {}),
    ...(o.autoExpire ? { autoExpireDate: forBackend(...split(o.autoExpire)) } : {}),
  };
  if (o.freeText) {
    Object.assign(body, { dosingType: 'org.openmrs.FreeTextDosingInstructions', dosingInstructions: o.freeText });
  } else {
    Object.assign(body, {
      dosingType: 'org.openmrs.SimpleDosingInstructions',
      dose: o.dose,
      doseUnits: await fromConfig(api, 'drugDosingUnits', /^(mg|milligrams?)$/i),
      route: await fromConfig(api, 'drugRoutes', o.route === 'inhalation' ? /inhal/i : /^oral(ly)?$/i),
      frequency: await fromConfig(api, 'orderFrequencies', new RegExp(`^${o.frequency ?? ''}$`, 'i')),
      asNeeded: o.asNeeded !== undefined,
      ...(o.asNeeded ? { asNeededCondition: o.asNeeded } : {}),
    });
  }
  if (o.outpatient) {
    Object.assign(body, { quantity: 30, quantityUnits: await fromConfig(api, 'drugDispensingUnits', /^tablets?$/i), numRefills: 1 });
  }
  return (await post<Uuid>(api, 'order', body)).uuid;
}

/** A, B and C, each started 17 Dec 2026 07:00 with no end, then the others given. Gives their ids. */
export async function withOrders<K extends string = never>(
  api: APIRequestContext,
  p: Patient,
  extra: Record<K, MadeOrder> = {} as Record<K, MadeOrder>,
): Promise<Record<'A' | 'B' | 'C' | K, string>> {
  const ids: Record<string, string> = {};
  for (const k of ['A', 'B', 'C'] as const) ids[k] = await addOrder(api, p, ORDERS[k]);
  for (const [k, o] of Object.entries(extra) as [K, MadeOrder][]) ids[k] = await addOrder(api, p, o);
  return ids as Record<'A' | 'B' | 'C' | K, string>;
}

/** A dose record made through the REST API, as the spec says the module saves one. */
export interface MadeRecord {
  order: string;
  /** The record's time, `YYYY-MM-DDTHH:MM`. */
  at: string;
  /** The due time it names, `YYYY-MM-DDTHH:MM`; none for as needed. */
  scheduled?: string;
  /** `given`, `notGiven`, `held`, or a concept id of the backend's own (scenario 16). */
  status: 'given' | 'notGiven' | 'held' | { concept: string };
  reason?: string;
  note?: string;
}

/** Adds a dose record: one encounter of `encounterTypeUuid` at the ward, by the admin, each observation naming the order. */
export async function addRecord(api: APIRequestContext, p: Patient, r: MadeRecord): Promise<string> {
  const k = c();
  const when = forBackend(...split(r.at));
  const status = typeof r.status === 'string' ? k[r.status] : r.status.concept;
  const obs: { concept: string; value: unknown }[] = [{ concept: k.administrationStatus, value: status }];
  if (r.scheduled) obs.push({ concept: k.scheduledTime, value: forBackend(...split(r.scheduled)) });
  if (r.reason) obs.push({ concept: k.reason, value: r.reason });
  if (r.note) obs.push({ concept: k.note, value: r.note });
  const e = await post<Uuid>(api, 'encounter', {
    patient: p.uuid,
    encounterType: settings().encounterTypeUuid,
    encounterDatetime: when,
    location: (await location(api)).uuid,
    encounterProviders: [{ provider: (await adminProvider(api)).uuid, encounterRole: settings().encounterRoleUuid }],
    obs: obs.map((o) => ({ ...o, person: p.uuid, obsDatetime: when, order: r.order })),
  });
  return e.uuid;
}

export interface SavedObs {
  uuid: string;
  concept: Uuid;
  value: unknown;
  order: Uuid | null;
  obsDatetime: string;
}
export interface SavedEncounter {
  uuid: string;
  encounterDatetime: string;
  location: Uuid | null;
  visit: Uuid | null;
  form: Uuid | null;
  encounterProviders: { provider: Uuid & { person?: { display: string } }; encounterRole: Uuid }[];
  obs: SavedObs[];
}

/** The patient's dose records (encounters of `encounterTypeUuid`) as the backend has them, oldest first. */
export async function savedRecords(api: APIRequestContext, p: Patient): Promise<SavedEncounter[]> {
  const v =
    'custom:(uuid,encounterDatetime,location:(uuid),visit:(uuid),form:(uuid),encounterProviders:(provider:(uuid,person:(display)),encounterRole:(uuid)),obs:(uuid,concept:(uuid),value,order:(uuid),obsDatetime))';
  const all = (await get<Results<SavedEncounter>>(api, `encounter?patient=${p.uuid}&encounterType=${settings().encounterTypeUuid}&v=${v}`)).results;
  return [...all].sort((a, b) => Date.parse(clinic(a.encounterDatetime)) - Date.parse(clinic(b.encounterDatetime)));
}

/**
 * A saved record's observations, each as `[name, value]`, sorted: `status`, `scheduled`, `reason`
 * and `note` by the setting each concept is; a coded answer as its concept id, a date and time as
 * `YYYY-MM-DDTHH:MM` on the clinic's clock, a text as itself.
 */
export function observations(e: SavedEncounter): [string, unknown][] {
  const k = c();
  const names = new Map<string, string>([
    [k.administrationStatus, 'status'],
    [k.scheduledTime, 'scheduled'],
    [k.reason, 'reason'],
    [k.note, 'note'],
  ]);
  return e.obs
    .map((o): [string, unknown] => {
      const name = names.get(o.concept.uuid) ?? o.concept.uuid;
      const v = o.value as unknown;
      if (v && typeof v === 'object' && 'uuid' in v) return [name, (v as Uuid).uuid];
      if (name === 'scheduled') return [name, clinic(String(v))];
      return [name, v];
    })
    .sort((a, b) => a[0].localeCompare(b[0]));
}

/** The one new record, after checking how many there are, that each observation names the order and is dated as the encounter. */
export async function newRecord(api: APIRequestContext, p: Patient, count: number, order: string): Promise<SavedEncounter> {
  const saved = await savedRecords(api, p);
  expect(saved, `${String(count)} record(s) of the encounter type`).toHaveLength(count);
  const e = saved[saved.length - 1]!;
  for (const o of e.obs) {
    expect(o.order?.uuid, 'each observation names the order').toBe(order);
    expect(Date.parse(clinic(o.obsDatetime)), 'each observation dated as its encounter').toBe(Date.parse(clinic(e.encounterDatetime)));
  }
  return e;
}

// ---- The page ----

/** Logs in through O3's login screens, at the ward. */
export async function logIn(page: Page): Promise<void> {
  await page.goto(`${siteUrl}login`);
  await page.getByLabel('Username', { exact: true }).fill(adminUser);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(adminPassword);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login\/location$/);
  await page.getByText(loginLocation, { exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page).toHaveURL(/\/home(\/|$)/);
}

export const mar = (page: Page): Locator => page.locator('[data-mar]');
export const dayLine = (page: Page): Locator => mar(page).locator('[data-mar-day]');
export const previousDay = (page: Page): Locator => mar(page).locator('[data-mar-previous]');
export const nextDay = (page: Page): Locator => mar(page).locator('[data-mar-next]');
export const empty = (page: Page): Locator => mar(page).locator('[data-mar-empty]');
export const summary = (page: Page): Locator => mar(page).locator('[data-mar-summary]');
export const grid = (page: Page): Locator => mar(page).locator('table[data-mar-grid]');
export const rows = (page: Page): Locator => grid(page).locator('tr[data-mar-order]');
export const row = (page: Page, order: string): Locator => grid(page).locator(`tr[data-mar-order][data-order="${order}"]`);
export const dose = (page: Page, order: string, due: string): Locator => row(page, order).locator(`[data-mar-dose][data-due="${due}"]`);
export const doses = (page: Page, order: string): Locator => row(page, order).locator('[data-mar-dose]');
export const others = (page: Page, order: string): Locator => row(page, order).locator('[data-mar-other]');
export const recordNew = (page: Page, order: string): Locator => row(page, order).locator('[data-mar-record-new]');
export const missingSetting = (page: Page): Locator => mar(page).locator('[data-mar-missing-setting]');

export const doseForm = (page: Page): Locator => page.locator('[data-mar-dose-form]');
export const field = (form: Locator, name: string): Locator => form.locator(`[data-mar-field="${name}"]`);
export const fieldError = (form: Locator, name: string): Locator => form.locator(`[data-mar-field-error="${name}"]`);
export const givenBy = (form: Locator): Locator => form.locator('[data-mar-given-by]');
export const noProvider = (form: Locator): Locator => form.locator('[data-mar-no-provider]');
export const saveButton = (form: Locator): Locator => form.locator('[data-mar-save]');
export const cancelButton = (form: Locator): Locator => form.locator('[data-mar-cancel]');
export const saveFailed = (page: Page): Locator => page.locator('[data-mar-save-failed]');

/** The chart's address for a page of it. */
export const chartUrl = (p: Patient, path = 'medication-administration'): string => `${siteUrl}patient/${p.uuid}/chart/${path}`;

/** Fixes the browser's clock at a clinic time (18 Dec 2026 11:20 unless told). */
export async function clockAt(page: Page, ymd = today, hhmm = nowTime): Promise<void> {
  await page.clock.setFixedTime(new Date(iso(ymd, hhmm)));
}

/** Fixes the clock (18 Dec 2026 11:20 unless told) and opens the patient's medication administration page. */
export async function open(page: Page, p: Patient, o: { day?: string; time?: string } = {}): Promise<void> {
  await clockAt(page, o.day ?? today, o.time ?? nowTime);
  await page.goto(chartUrl(p));
  await settled(page);
}

/** The page has read what it reads. */
export async function settled(page: Page): Promise<void> {
  await expect(mar(page)).toBeVisible({ timeout: 60_000 });
  await expect(mar(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
}

/** The page is ready, read from the backend. */
export async function ready(page: Page): Promise<void> {
  await settled(page);
  await expect(mar(page)).toHaveAttribute('data-state', 'ready');
}

/** The day's counts on the summary line: every one, 0 unless given. */
export async function expectSummary(
  page: Page,
  n: Partial<Record<'missed' | 'due' | 'upcoming' | 'givenOnTime' | 'givenLate' | 'notGiven' | 'held' | 'otherGiven', number>>,
): Promise<void> {
  const attrs = {
    missed: 'data-missed',
    due: 'data-due',
    upcoming: 'data-upcoming',
    givenOnTime: 'data-given-on-time',
    givenLate: 'data-given-late',
    notGiven: 'data-not-given',
    held: 'data-held',
    otherGiven: 'data-other-given',
  } as const;
  for (const [k, a] of Object.entries(attrs)) {
    await expect(summary(page), `summary ${k}`).toHaveAttribute(a, String(n[k as keyof typeof attrs] ?? 0));
  }
}

/** A dose's state, and its hour's column. */
export async function expectDose(page: Page, order: string, due: string, state: string): Promise<void> {
  const d = dose(page, order, due);
  await expect(d, `a dose of ${order} due ${due}`).toHaveCount(1);
  await expect(d).toHaveAttribute('data-dose-state', state);
  const hour = await d.evaluate((e) => e.closest('td[data-hour]')?.getAttribute('data-hour') ?? null);
  expect(hour, `the dose due ${due} in its hour's column`).toBe(due.slice(11, 13));
}

/** Whether an element is a button, or holds one (D1: a dose that can be recorded is a button). */
export const isButton = (l: Locator): Promise<boolean> =>
  l.first().evaluate(
    (e) =>
      e.tagName === 'BUTTON' ||
      e.getAttribute('role') === 'button' ||
      e.querySelector('button, [role="button"]') !== null,
  );

/** Clicks the button a dose is, or holds. */
export async function clickDose(l: Locator): Promise<void> {
  const tag = await l.first().evaluate((e) => (e.tagName === 'BUTTON' || e.getAttribute('role') === 'button' ? 'self' : 'inner'));
  if (tag === 'self') await l.first().click();
  else await l.first().locator('button, [role="button"]').first().click();
}

/**
 * What hovering or focusing a recorded dose shows: its title and labels, what it is described by,
 * and any tooltip or popover then on the page.
 */
export async function detailsOf(page: Page, l: Locator): Promise<string> {
  await l.first().hover();
  await l.first().focus().catch(() => undefined);
  const own = await l.first().evaluate((e) => {
    const ids = (e.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
    const inner = e.querySelector('[aria-describedby]');
    if (inner) ids.push(...(inner.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean));
    const described = ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
    const labels = [e, ...Array.from(e.querySelectorAll('*'))].map((x) => `${x.getAttribute('title') ?? ''} ${x.getAttribute('aria-label') ?? ''}`).join(' ');
    return `${labels} ${described}`;
  });
  const shown = await page
    .locator('[role="tooltip"], [class*="tooltip"], [class*="popover"], [class*="Tooltip"], [class*="Popover"]')
    .filter({ visible: true })
    .allTextContents();
  return `${own} ${shown.join(' ')}`;
}

/** The input inside a field (the attribute may be on the input or on what holds it). */
async function inputOf(f: Locator): Promise<Locator> {
  const tag = await f.first().evaluate((e) => e.tagName);
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) ? f.first() : f.locator('input, select, textarea').first();
}

/** Types into a text, date or time field, as a user would, and leaves it. */
export async function typeInto(f: Locator, text: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill('');
  if (text !== '') await input.fill(text);
  await input.press('Tab');
}

/** A field's value as its input holds it. */
export const valueOf = async (f: Locator): Promise<string> => (await inputOf(f)).inputValue();

/**
 * Chooses a value in a field whose values the spec names (`given`, `notGiven`, `held`): a radio
 * button or other input with that `value`, else an element with `data-value`, else an option of a
 * `select`.
 */
export async function pick(f: Locator, value: string): Promise<void> {
  const input = f.locator(`input[value="${value}"]`);
  if ((await input.count()) > 0) {
    const id = await input.first().getAttribute('id');
    const label = id ? f.locator(`label[for="${id}"]`) : null;
    if (label && (await label.count()) > 0) await label.first().click();
    else await input.first().check({ force: true });
    await expect(input.first()).toBeChecked();
    return;
  }
  const button = f.locator(`[data-value="${value}"]`);
  if ((await button.count()) > 0) {
    await button.first().click();
    return;
  }
  await (await inputOf(f)).selectOption({ value });
}

/** The values a choice field offers: its inputs' values, its `data-value`s, or its options. */
export async function offered(f: Locator): Promise<string[]> {
  const inputs = await f.locator('input[value]').evaluateAll((is) => is.map((i) => (i as HTMLInputElement).value));
  if (inputs.length > 0) return inputs.sort();
  const buttons = await f.locator('[data-value]').evaluateAll((bs) => bs.map((b) => b.getAttribute('data-value') ?? ''));
  if (buttons.length > 0) return buttons.sort();
  return (await f.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value))).filter((v) => v !== '').sort();
}

/** Whether a field's value is chosen: the input with that value checked, or the select/element holding it. */
export async function expectPicked(f: Locator, value: string): Promise<void> {
  const input = f.locator(`input[value="${value}"]`);
  if ((await input.count()) > 0) return expect(input.first()).toBeChecked();
  const button = f.locator(`[data-value="${value}"]`);
  if ((await button.count()) > 0) return expect(button.first()).toHaveAttribute('aria-pressed', 'true');
  return expect(await inputOf(f)).toHaveValue(value);
}

/** Chooses a reason by its concept id or, failing that, by its words. */
export async function chooseReason(form: Locator, id: string, label: string): Promise<void> {
  const f = field(form, 'reason');
  const input = await inputOf(f);
  if ((await input.evaluate((e) => e.tagName)) === 'SELECT') {
    const values = await input.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
    await input.selectOption(values.includes(id) ? { value: id } : { label });
    return;
  }
  if ((await f.locator(`input[value="${id}"]`).count()) > 0) return pick(f, id);
  await f.first().click();
  await f.page().getByRole('option', { name: label }).first().click();
}

/** Whether a reason is chosen: by its concept id, or its words shown in the field. */
export async function expectReason(form: Locator, id: string, label: string): Promise<void> {
  const f = field(form, 'reason');
  if ((await f.locator(`input[value="${id}"]`).count()) > 0) return expectPicked(f, id);
  const input = await inputOf(f);
  if ((await input.evaluate((e) => e.tagName)) === 'SELECT') {
    const v = await input.inputValue();
    if (v === id) return;
    return expect(input.locator('option:checked')).toHaveText(label);
  }
  await expect(f).toContainText(label);
}

/** Opens the side panel from a dose, and gives it. */
export async function openDose(page: Page, order: string, due: string): Promise<Locator> {
  await clickDose(dose(page, order, due));
  const form = doseForm(page);
  await expect(form).toBeVisible({ timeout: 30_000 });
  await expect(form).toHaveAttribute('data-order', order);
  await expect(form).toHaveAttribute('data-due', due);
  return form;
}

/** Opens the side panel from "Record a dose" of an as-needed or no-set-times row, and gives it. */
export async function openNew(page: Page, order: string): Promise<Locator> {
  await recordNew(page, order).click();
  const form = doseForm(page);
  await expect(form).toBeVisible({ timeout: 30_000 });
  await expect(form).toHaveAttribute('data-order', order);
  await expect(form).toHaveAttribute('data-due', '');
  return form;
}

/** Chooses Given and types the time given (the date left as it starts, today). */
export async function given(form: Locator, hhmm: string): Promise<void> {
  await pick(field(form, 'outcome'), 'given');
  await typeInto(field(form, 'time'), hhmm);
}

/** Saves the side panel and waits for it to close and the page to read the backend again. */
export async function save(page: Page, form: Locator): Promise<void> {
  await expect(saveButton(form)).toBeEnabled();
  await saveButton(form).click();
  await expect(doseForm(page)).toBeHidden({ timeout: 30_000 });
  await ready(page);
}

/** A time refused as typed: Save is off and the panel names the time and why. */
export async function expectTimeRefused(form: Locator, reason: 'required' | 'future' | 'beforeStart' | 'tooEarly'): Promise<void> {
  await expect(fieldError(form, 'time'), `the time refused as ${reason}`).toBeVisible();
  await expect(fieldError(form, 'time')).toHaveAttribute('data-reason', reason);
  await expect(saveButton(form)).toBeDisabled();
}

/** A time accepted: no refusal, Save on (Given needs nothing else). */
export async function expectTimeAccepted(form: Locator): Promise<void> {
  await expect(fieldError(form, 'time')).toHaveCount(0);
  await expect(saveButton(form)).toBeEnabled();
}

/** Every input's value and tick in a form, to compare before and after. */
export async function formValues(form: Locator): Promise<string[]> {
  return form
    .locator('input, select, textarea')
    .evaluateAll((is) => is.map((i) => `${(i as HTMLInputElement).name}|${(i as HTMLInputElement).value}|${String((i as HTMLInputElement).checked)}`));
}

/** The chart's left menu. */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });
/** The chart's left-menu entry, "Medication administration". */
export const chartEntry = (page: Page): Locator => leftMenu(page).getByRole('link', { name: 'Medication administration', exact: true });

/** Moves to another page of the chart through its left menu, inside the app (no reload). */
export async function chartPage(page: Page, name: string): Promise<void> {
  const link = leftMenu(page).getByRole('link', { name, exact: true });
  await link.click();
  const href = await link.getAttribute('href');
  if (href) await expect.poll(() => decodeURI(new URL(page.url()).pathname)).toBe(decodeURI(new URL(href, page.url()).pathname));
}

// O3's warning before a half-filled side panel is thrown away (as the Labour Care checks find it).
const discardName = /(^|\s)Discard changes$/;
export const discardWarning = (page: Page): Locator =>
  page
    .locator('[role="dialog"], [role="alertdialog"]')
    .filter({ has: page.getByRole('button', { name: discardName }) })
    .filter({ visible: true });
export const discardChanges = (page: Page): Locator => discardWarning(page).getByRole('button', { name: discardName });
