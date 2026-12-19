// What the browser scenarios share: the site and the backend, the one made-up user the checks make
// records as, the made-up patients and their records, the clock, and the steps on the page. Every
// name used on the page is from "The interface a checks session needs" of the spec, except those
// listed in ../README.md ("Shapes the checks fix"). Laid out as the procedures and imaging
// worklist's and the medication administration record's checks are; nothing is imported across
// modules.
//
// The backend is reached here through Playwright's request context, as test set-up: to make the
// made-up user once (looking first), to make records as that user and as the admin, to read back
// the times and users the backend kept, and to void what a check made. This file is not the
// module's code. Never a public demo server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type APIResponse, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['AUDIT_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
/** The backend, as `check:module` names it (with or without `/openmrs` at its end). */
const backendRoot = (process.env['O4_BACKEND_URL'] ?? process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs').replace(/\/+$/, '');
const backendUrl = backendRoot.endsWith('/openmrs') ? backendRoot : `${backendRoot}/openmrs`;
export const adminUser = process.env['O4_BACKEND_USER'] ?? process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['O4_BACKEND_PASSWORD'] ?? process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/audit-trail';
export const loginLocation = 'Outpatient Clinic';
export const pagePath = 'audit-trail';
/** The test backend's admin, as the spec names the person. */
export const adminName = 'Super User';

/**
 * The made-up user the test set-up adds (spec, "Test set-up"). Its password is the module's set-up
 * script's; the spec does not give it, so the checks use AUDIT_REGISTRAR_PASSWORD, else their own
 * made-up one, and set it on the user when the user is there and the password does not work (see
 * `registrar()`).
 */
export const registrarUsername = 'mock.registrar.e';
export const registrarName = 'Registrar Mock E';
const registrarPassword = process.env['AUDIT_REGISTRAR_PASSWORD'] ?? 'MadeUp-Registrar-2026';

// ---- The clock ----

// The browser's zone: the clinic's clock. Not UTC (the test backend's server is on UTC), so a time
// shown in the server's zone by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offsetHours = 3;

/** "Load" of the spec's scenarios 1 to 10: Saturday 19 Dec 2026, 10:30:00 on the clinic's clock. */
export const load = '2026-12-19T10:30:00';

/** A clinic time (`YYYY-MM-DDTHH:MM:SS`) as a moment. */
export const clinic = (t: string): Date => new Date(`${t}.000+03:00`);

/** A moment as `YYYY-MM-DDTHH:MM:SS` on the clinic's clock. */
export const clinicTime = (d: Date): string => new Date(d.getTime() + offsetHours * 3_600_000).toISOString().slice(0, 19);

/** A time the backend gave back (`…+0000`) as `YYYY-MM-DDTHH:MM:SS` on the clinic's clock. */
export function fromBackend(saved: string): string {
  const ms = Date.parse(saved.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  if (Number.isNaN(ms)) throw new Error(`not a time: ${saved}`);
  return clinicTime(new Date(ms));
}

/** A moment as the backend takes it. */
const forBackend = (d: Date): string => d.toISOString().replace('Z', '+0000');

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A clinic time as the screen writes a time to the minute: "19 Dec 2026 09:05" (a day below 10 with or without its 0). */
export function onScreenToMinute(t: string): RegExp {
  const [y, mo, d, h, mi] = [t.slice(0, 4), +t.slice(5, 7), +t.slice(8, 10), t.slice(11, 13), t.slice(14, 16)];
  return new RegExp(`0?${String(d)} ${months[mo - 1]!} ${y},? ${h}:${mi}`);
}

/** A day `n` days after a clinic day. */
export function dayAfter(day: string, n = 1): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

// ---- The module's settings ----

/** AUDIT_SETTINGS, else the module's own test-backend/site-settings.json, found from the folder run in, upwards. */
function settingsFile(): string | null {
  if (process.env['AUDIT_SETTINGS']) return process.env['AUDIT_SETTINGS'];
  for (let dir = process.cwd(); dirname(dir) !== dir; dir = dirname(dir)) {
    const inside = join(dir, 'audit-trail', 'test-backend', 'site-settings.json');
    if (existsSync(inside)) return inside;
    const here = join(dir, 'test-backend', 'site-settings.json');
    if (dir.endsWith('audit-trail') && existsSync(here)) return here;
  }
  return null;
}

/** `pageSize` as the site is built with it: the settings file's, else the spec's default, 25. */
export function pageSizeSetting(): number {
  const f = settingsFile();
  if (!f) return 25;
  const all = JSON.parse(readFileSync(f, 'utf8')) as Record<string, { pageSize?: unknown } | undefined>;
  const n = all[moduleName]?.pageSize;
  return typeof n === 'number' ? n : 25;
}

/**
 * Gives the page other values for the module's settings, two ways at once, before the page is
 * loaded: any settings file the site serves (`*config.json` or `*settings.json`) that holds the
 * module's settings is served with them changed; and the same values are put in O3's temporary
 * settings in the browser's storage (`openmrs:temporaryConfig`), which O3's settings system lays
 * over the rest. Gives back whether a served file held the module's settings, to say in a failure.
 */
export async function withSettings(page: Page, change: Record<string, unknown>): Promise<() => boolean> {
  let served = false;
  await page.route(/(config|settings)\.json(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    let all: Record<string, unknown>;
    try {
      all = (await response.json()) as Record<string, unknown>;
    } catch {
      return route.fulfill({ response });
    }
    if (all[moduleName] && typeof all[moduleName] === 'object') {
      served = true;
      all[moduleName] = { ...(all[moduleName] as object), ...change };
    }
    await route.fulfill({ response, json: all });
  });
  await page.addInitScript(
    ([name, values]) => {
      try {
        const key = 'openmrs:temporaryConfig';
        const now = JSON.parse(window.localStorage.getItem(key) ?? '{}') as Record<string, Record<string, unknown>>;
        now[name] = { ...(now[name] ?? {}), ...values };
        window.localStorage.setItem(key, JSON.stringify(now));
      } catch {
        // no storage: the served file alone
      }
    },
    [moduleName, change] as const,
  );
  return () => served;
}

// ---- The backend: set-up, reading back, voiding ----

export async function backend(as: { username: string; password: string } = { username: adminUser, password: adminPassword }): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: `${backendUrl}/ws/rest/v1/`,
    httpCredentials: { username: as.username, password: as.password, send: 'always' },
  });
}

async function json<T>(r: APIResponse, what: string): Promise<T> {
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

/** The test backend's admin: its user id, as the audit fields name it. */
export const adminUserId = (): Promise<string> =>
  once('adminUser', async () => {
    const api = await backend();
    const s = await get<{ user?: Uuid }>(api, 'session?v=custom:(user:(uuid))');
    await api.dispose();
    if (!s.user?.uuid) throw new Error('the session names no user');
    return s.user.uuid;
  });

/** Whether a user can log in with a password: the backend's session says authenticated. */
async function canLogIn(username: string, password: string): Promise<boolean> {
  const api = await backend({ username, password });
  const r = await api.get('session');
  const ok = r.ok() && ((await r.json()) as { authenticated?: boolean }).authenticated === true;
  await api.dispose();
  return ok;
}

/**
 * The one made-up user, "Registrar Mock E" (`mock.registrar.e`, role System Developer), made once
 * and reused: a user that has made records cannot be purged from the backend (spec, tried), so it
 * is never removed, and never made twice. Looks first (retired users too):
 * - not there: made, with the checks' made-up password;
 * - there but retired: brought back (`retired: false`);
 * - there and the checks' password does not work (the module's set-up made it with its own): the
 *   password is set to the checks' as the admin, first through `POST password/<id>`, else through
 *   `POST user/<id>`. Nothing else of the user is changed.
 * Gives the user's id and a request context logged in as it.
 */
export const registrar = (): Promise<{ id: string; api: APIRequestContext }> =>
  once('registrar', async () => {
    const admin = await backend();
    type U = Uuid & { username?: string; retired?: boolean };
    const found = (
      await get<Results<U>>(admin, `user?q=${encodeURIComponent(registrarUsername)}&includeAll=true&v=custom:(uuid,username,retired)`)
    ).results.find((u) => u.username === registrarUsername);
    let id: string;
    if (!found) {
      const role = (await get<Results<Named>>(admin, 'role?v=custom:(uuid,display)&limit=100')).results.find((r) => r.display === 'System Developer');
      if (!role) throw new Error('no role "System Developer" on the backend');
      const made = await post<Uuid>(admin, 'user', {
        username: registrarUsername,
        password: registrarPassword,
        person: { gender: 'F', names: [{ givenName: 'Registrar', middleName: 'Mock', familyName: 'E' }] },
        roles: [role.uuid],
      });
      id = made.uuid;
    } else {
      id = found.uuid;
      if (found.retired) await post(admin, `user/${id}`, { retired: false });
      if (!(await canLogIn(registrarUsername, registrarPassword))) {
        const r = await admin.post(`password/${id}`, { data: { newPassword: registrarPassword } });
        if (!r.ok()) await post(admin, `user/${id}`, { password: registrarPassword });
      }
    }
    await admin.dispose();
    if (!(await canLogIn(registrarUsername, registrarPassword))) {
      throw new Error(`cannot log in as ${registrarUsername}: set AUDIT_REGISTRAR_PASSWORD to the password the module's set-up gave it`);
    }
    return { id, api: await backend({ username: registrarUsername, password: registrarPassword }) };
  });

const location = (api: APIRequestContext): Promise<Uuid> =>
  once('location', async () => {
    const l = (await get<Results<Named>>(api, `location?q=${encodeURIComponent(loginLocation)}&v=default`)).results.find((x) => x.display === loginLocation);
    if (!l) throw new Error(`no location "${loginLocation}"`);
    return l;
  });

const encounterType = (api: APIRequestContext, name: 'Vitals' | 'Consultation'): Promise<Uuid> =>
  once(`encounterType:${name}`, async () => {
    const e = (await get<Results<Named>>(api, `encountertype?q=${name}&v=default`)).results.find((x) => x.display === name);
    if (!e) throw new Error(`no encounter type "${name}"`);
    return e;
  });

/** A concept's name as the backend gives it (the label's concept part). */
export const conceptName = (api: APIRequestContext, uuid: string): Promise<string> =>
  once(`concept:${uuid}`, async () => (await get<Named>(api, `concept/${uuid}?v=custom:(uuid,display)`)).display);

export const WEIGHT = ciel(5089);
export const TEMPERATURE = ciel(5088);

/** The admin's provider: the session's, else the provider whose person is the admin's. */
const adminProvider = (api: APIRequestContext): Promise<Uuid> =>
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

const inpatient = (api: APIRequestContext): Promise<Uuid> =>
  once('inpatient', async () => {
    const s = (await get<Results<Named>>(api, 'caresetting?v=default')).results.find((x) => x.display === 'Inpatient');
    if (!s) throw new Error('no care setting "Inpatient"');
    return s;
  });

/** A drug of the test backend for the free-text order: an amoxicillin, else the first drug. */
const aDrug = (api: APIRequestContext): Promise<Uuid & { concept: Uuid }> =>
  once('drug', async () => {
    type D = Uuid & { concept: Uuid };
    const v = 'v=custom:(uuid,display,concept:(uuid))';
    const d = (await get<Results<D>>(api, `drug?q=Amoxicillin&${v}`)).results[0] ?? (await get<Results<D>>(api, `drug?limit=1&${v}`)).results[0];
    if (!d) throw new Error('no drug on the test backend');
    return d;
  });

export interface Patient {
  uuid: string;
  name: string;
  identifier: string;
  person: string;
}

/** Patients this worker made, voided by `voidMadeUp` after each test. */
const made: Patient[] = [];

/**
 * A made-up patient (given name `Madeup`, family name `Audcheck` and six random letters), made
 * through the REST API as whoever `api` is logged in as, so that user is its creator.
 */
export async function madeUpPatient(api: APIRequestContext): Promise<Patient> {
  const idType = (await get<Results<Named>>(api, 'patientidentifiertype?v=default')).results.find((x) => x.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((s) => s.identifierType.uuid === idType.uuid && s.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const familyName = `Audcheck${letters(6)}`;
  const patient = await post<Uuid & { person: Uuid }>(api, 'patient', {
    person: { gender: 'F', birthdate: '1979-03-04', names: [{ givenName: 'Madeup', familyName }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location: (await location(api)).uuid, preferred: true }],
  });
  const p = { uuid: patient.uuid, name: `Madeup ${familyName}`, identifier, person: patient.person?.uuid ?? patient.uuid };
  made.push(p);
  return p;
}

/** An encounter of the patient at the real time (a minute ago: the backend refuses the future), with observations. */
export async function addEncounter(
  api: APIRequestContext,
  p: Patient,
  type: 'Vitals' | 'Consultation',
  obs: { concept: string; value: number }[],
): Promise<string> {
  const e = await post<Uuid>(api, 'encounter', {
    patient: p.uuid,
    encounterType: (await encounterType(api, type)).uuid,
    encounterDatetime: forBackend(new Date(Date.now() - 60_000)),
    location: (await location(api)).uuid,
    obs: obs.map((o) => ({ concept: o.concept, value: o.value })),
  });
  return e.uuid;
}

/** A free-text drug order in the Inpatient care setting, in the encounter, with the admin's provider as orderer. */
export async function addFreeTextOrder(api: APIRequestContext, p: Patient, encounter: string): Promise<string> {
  const admin = await backend();
  const orderer = (await adminProvider(admin)).uuid;
  const careSetting = (await inpatient(admin)).uuid;
  const drug = await aDrug(admin);
  await admin.dispose();
  const o = await post<Uuid>(api, 'order', {
    type: 'drugorder',
    action: 'NEW',
    patient: p.uuid,
    encounter,
    careSetting,
    orderer,
    drug: drug.uuid,
    concept: drug.concept.uuid,
    dosingType: 'org.openmrs.FreeTextDosingInstructions',
    dosingInstructions: 'Made-up: one tablet, for a check',
  });
  return o.uuid;
}

/** The observations of an encounter, voided ones too. */
export async function observationsOf(api: APIRequestContext, encounter: string): Promise<(Uuid & { value: unknown; voided: boolean; previousVersion: Uuid | null })[]> {
  return (
    await get<Results<Uuid & { value: unknown; voided: boolean; previousVersion: Uuid | null }>>(
      api,
      `obs?encounter=${encounter}&includeAll=true&v=custom:(uuid,value,voided,previousVersion:(uuid))`,
    )
  ).results;
}

/** A record's audit fields as the backend kept them: times on the clinic's clock, users by id. */
export interface Kept {
  creator: string | null;
  dateCreated: string | null;
  changedBy: string | null;
  dateChanged: string | null;
  voidedBy: string | null;
  dateVoided: string | null;
}
export async function kept(api: APIRequestContext, resource: 'patient' | 'encounter' | 'obs' | 'order', uuid: string): Promise<Kept> {
  type A = { creator?: Uuid | null; dateCreated?: string | null; changedBy?: Uuid | null; dateChanged?: string | null; voidedBy?: Uuid | null; dateVoided?: string | null };
  const r = await get<{ auditInfo?: A }>(api, `${resource}/${uuid}?v=custom:(uuid,auditInfo)`);
  const a = r.auditInfo ?? {};
  const t = (x: string | null | undefined): string | null => (x ? fromBackend(x) : null);
  return {
    creator: a.creator?.uuid ?? null,
    dateCreated: t(a.dateCreated),
    changedBy: a.changedBy?.uuid ?? null,
    dateChanged: t(a.dateChanged),
    voidedBy: a.voidedBy?.uuid ?? null,
    dateVoided: t(a.dateVoided),
  };
}

/** Voids a record through the REST API as the admin, with a reason. */
export async function voidRecord(resource: 'patient' | 'encounter', uuid: string, reason: string): Promise<void> {
  const api = await backend();
  const r = await api.delete(`${resource}/${uuid}?reason=${encodeURIComponent(reason)}`);
  if (!r.ok()) throw new Error(`DELETE ${resource}/${uuid}: HTTP ${String(r.status())} ${(await r.text()).slice(0, 400)}`);
  await api.dispose();
}

/** Voids every encounter of the patients made (which voids their observations and orders), then the patients. */
export async function voidMadeUp(): Promise<void> {
  if (made.length === 0) return;
  const api = await backend();
  const reason = encodeURIComponent('Made-up: made by a check');
  for (const p of made.splice(0)) {
    const r = await api.get(`encounter?patient=${p.uuid}&v=custom:(uuid)`);
    if (r.ok()) for (const e of ((await r.json()) as Results<Uuid>).results) await api.delete(`encounter/${e.uuid}?reason=${reason}`);
    await api.delete(`patient/${p.uuid}?reason=${reason}`);
  }
  await api.dispose();
}

/** One expected event: E8's id, and what its row carries. */
export interface Expected {
  id: string;
  at: string;
  user: string;
  action: 'created' | 'changed' | 'voided';
  kind: 'patient' | 'encounter' | 'observation' | 'order';
  record: string;
}
export const expectedEvent = (
  kind: Expected['kind'],
  record: string,
  action: Expected['action'],
  at: string | null,
  user: string | null,
): Expected => {
  if (!at) throw new Error(`the backend kept no time for ${kind} ${record} ${action}`);
  return { id: `${kind}:${record}:${action}`, at, user: user ?? '', action, kind, record };
};
/** L1: newest first; the same second by event id, A to Z. */
export const inL1Order = (es: Expected[]): Expected[] =>
  [...es].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

// ---- The page ----

/** Logs in through O3's login screens, at Outpatient Clinic. */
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

/**
 * Fixes the browser's clock (at load, Saturday 19 Dec 2026 10:30:00, unless told: the patient
 * scenarios give the real time), logs in, and opens the page fresh. The clock is set before the
 * login, so the module's data folder is first read at that time however early the site loads it.
 */
export async function open(page: Page, at: Date = clinic(load)): Promise<void> {
  await page.clock.setFixedTime(at);
  await logIn(page);
  await page.goto(`${siteUrl}${pagePath}`);
  await settled(page);
}

/** The page is there and shows a list or its empty line. */
export async function settled(page: Page): Promise<void> {
  await expect(audit(page)).toBeVisible({ timeout: 60_000 });
  await expect(band(page)).toBeVisible();
}

export type Tab = 'all' | 'patient';
export type FilterName = 'user' | 'patient' | 'action' | 'from' | 'to';

export const audit = (page: Page): Locator => page.locator('[data-audit]');
export const band = (page: Page): Locator => audit(page).locator('[data-audit-band]');
export const tab = (page: Page, t: Tab): Locator => audit(page).locator(`[data-audit-tab="${t}"]`);
export const filter = (page: Page, name: FilterName): Locator => audit(page).locator(`[data-audit-filter="${name}"]`);
export const filterError = (page: Page): Locator => audit(page).locator('[data-audit-filter-error="to"]');
export const clearButton = (page: Page): Locator => audit(page).locator('[data-audit-clear]');
export const list = (page: Page): Locator => audit(page).locator('table[data-audit-list]');
export const rows = (page: Page): Locator => list(page).locator('tr[data-audit-event]');
export const row = (page: Page, id: string): Locator => list(page).locator(`tr[data-audit-event][data-id="${id}"]`);
export const empty = (page: Page): Locator => audit(page).locator('[data-audit-empty]');
export const count = (page: Page): Locator => audit(page).locator('[data-audit-count]');
export const previous = (page: Page): Locator => audit(page).locator('[data-audit-previous]');
export const next = (page: Page): Locator => audit(page).locator('[data-audit-next]');

export const patientBox = (page: Page): Locator => audit(page).locator('[data-audit-patient]');
export const patientSearch = (page: Page): Locator => audit(page).locator('input[data-audit-patient-search]');
export const patientGo = (page: Page): Locator => audit(page).locator('[data-audit-patient-search-go]');
export const patientResults = (page: Page): Locator => audit(page).locator('[data-audit-patient-result]');
export const patientResult = (page: Page, uuid: string): Locator => audit(page).locator(`[data-audit-patient-result][data-patient="${uuid}"]`);
export const patientMore = (page: Page): Locator => audit(page).locator('[data-audit-patient-more]');
export const patientChosen = (page: Page): Locator => audit(page).locator('[data-audit-patient-chosen]');
export const patientChange = (page: Page): Locator => patientChosen(page).locator('[data-audit-patient-change]');
export const noId = (page: Page): Locator => audit(page).locator('[data-audit-patient-no-id]');
export const failed = (page: Page): Locator => audit(page).locator('[data-audit-failed]');

export const detail = (page: Page): Locator => audit(page).locator('[data-audit-detail]');
export type DetailField = 'when' | 'who' | 'action' | 'record' | 'patient' | 'value' | 'whatChanged' | 'reason' | 'folded' | 'where' | 'source';
export const detailField = (page: Page, name: DetailField): Locator => detail(page).locator(`[data-audit-detail-field="${name}"]`);
export const openChart = (page: Page): Locator => detail(page).locator('[data-audit-open-chart]');
export const detailClose = (page: Page): Locator => detail(page).locator('[data-audit-detail-close]');

/** Moves to a tab. */
export async function openTab(page: Page, t: Tab): Promise<void> {
  await tab(page, t).click();
  await expect(tab(page, t)).toHaveAttribute('aria-selected', 'true');
  await expect(audit(page)).toHaveAttribute('data-tab', t);
}

/** The rows of the list shown, by `data-id`, in the order shown. */
export async function expectIds(page: Page, ids: string[]): Promise<void> {
  if (ids.length === 0) {
    await expect(rows(page)).toHaveCount(0);
    return;
  }
  await expect(rows(page)).toHaveCount(ids.length);
  await expect.poll(() => rows(page).evaluateAll((rs) => rs.map((r) => r.getAttribute('data-id')))).toEqual(ids);
}

/** "Showing <first>–<last> of <total> events", by its attributes and its words (an en dash or a hyphen). */
export async function expectCount(page: Page, first: number, last: number, total: number): Promise<void> {
  await expect(count(page)).toHaveAttribute('data-first', String(first));
  await expect(count(page)).toHaveAttribute('data-last', String(last));
  await expect(count(page)).toHaveAttribute('data-total', String(total));
  await expect(count(page)).toContainText(new RegExp(`Showing ${String(first)}\\s*[–-]\\s*${String(last)} of ${String(total)} events`));
}

/** The options of a filter's list: value and words. */
export async function options(page: Page, name: 'user' | 'action'): Promise<{ value: string; text: string }[]> {
  return filter(page, name)
    .locator('option')
    .evaluateAll((os) => os.map((o) => ({ value: (o as HTMLOptionElement).value, text: (o.textContent ?? '').trim() })));
}

/** Chooses a user by name ("" for all users): the option whose words begin with the name. */
export async function chooseUser(page: Page, name: string): Promise<string> {
  if (name === '') {
    await filter(page, 'user').selectOption({ value: '' });
    return '';
  }
  const o = (await options(page, 'user')).find((x) => x.text.startsWith(name));
  if (!o) throw new Error(`no user "${name}" offered`);
  await filter(page, 'user').selectOption({ value: o.value });
  return o.value;
}

export async function chooseAction(page: Page, value: '' | 'created' | 'changed' | 'voided' | 'loggedIn' | 'loginFailed'): Promise<void> {
  await filter(page, 'action').selectOption({ value });
}

export async function typePatient(page: Page, text: string): Promise<void> {
  await filter(page, 'patient').fill(text);
}

export async function setDate(page: Page, name: 'from' | 'to', day: string): Promise<void> {
  await filter(page, name).fill(day);
  await filter(page, name).dispatchEvent('change');
}

/** Every filter at its start. */
export async function expectNoFilter(page: Page, t: Tab): Promise<void> {
  await expect(filter(page, 'user')).toHaveValue('');
  if (t === 'all') await expect(filter(page, 'patient')).toHaveValue('');
  await expect(filter(page, 'action')).toHaveValue('');
  await expect(filter(page, 'from')).toHaveValue('');
  await expect(filter(page, 'to')).toHaveValue('');
  await expect(clearButton(page)).toHaveCount(0);
}

/** Opens a row in the side panel. */
export async function openEvent(page: Page, id: string): Promise<void> {
  await row(page, id).click();
  await expect(detail(page)).toBeVisible();
  await expect(detail(page)).toHaveAttribute('data-id', id);
}

/** Searches the patient tab, and waits for the search to end. */
export async function searchPatient(page: Page, text: string): Promise<void> {
  await patientSearch(page).fill(text);
  await patientGo(page).click();
  await expect(patientBox(page)).not.toHaveAttribute('data-state', /^(search|searching)$/, { timeout: 30_000 });
}

/** Finds the made-up patient by their ID and chooses them, and waits for the record to be read. */
export async function choosePatient(page: Page, p: Patient): Promise<void> {
  await openTab(page, 'patient');
  await searchPatient(page, p.identifier);
  await expect(patientResult(page, p.uuid)).toHaveCount(1);
  await patientResult(page, p.uuid).locator('[data-audit-patient-choose]').click();
  await expect(patientBox(page)).not.toHaveAttribute('data-state', /^(results|loading)$/, { timeout: 60_000 });
}

/** The band's words (item 1 of the spec), sentence by sentence; quotes and apostrophes straight or curly. */
export const bandSentences: RegExp[] = [
  /^\s*Partly mocked\./,
  /["“]All activity["”] is made up: this site['’]s backend keeps no log of events across patients and none of logins, so every event in that tab is invented, about made-up users and patients\./,
  /["“]One patient['’]s record["”] is read from the backend\./,
];
export async function expectBand(page: Page): Promise<void> {
  await expect(band(page)).toBeVisible();
  for (const s of bandSentences) await expect(band(page)).toHaveText(s);
}

/** A quoted text: straight or curly quotes. */
export const quoted = (s: string): string => `["“]${s}["”]`;
