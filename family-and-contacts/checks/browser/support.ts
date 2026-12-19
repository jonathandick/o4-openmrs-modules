// What the browser scenarios share: the site and the backend, the made-up patients and persons,
// their relationships, results and enrolments, the clock, and the steps on the page. Every name used
// on the page is from "The interface a checks session needs" of the spec, except those listed in
// ../README.md ("Shapes the checks fix"). Laid out as the mental health checks are; nothing is
// imported across modules.
//
// The backend is reached here through Playwright's request context, as test set-up, to read what
// was saved, and to void what a check made. This file is not the module's code. Never a public demo
// server. Every person, date and result is made up.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['FC_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['O4_BACKEND_URL'] ?? process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['O4_BACKEND_USER'] ?? process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['O4_BACKEND_PASSWORD'] ?? process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/family-and-contacts';
export const loginLocation = 'Outpatient Clinic';

// The browser's zone. Not UTC, so a date shown in UTC by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offset = '+03:00';

/** "Today" of the spec's scenarios and mockups. */
export const today = '2026-12-19';
export const tomorrow = '2026-12-20';
/** The patient's birth date in every scenario but 11. */
export const patientBirthdate = '1990-03-15';

/** A day and a time in the clinic's zone, as the backend takes it. */
export const at = (ymd: string, hhmm = '10:00'): string => `${ymd}T${hhmm}:00.000${offset}`;

/** "19 Dec 2026", as the spec and its mockups write a date. */
export function shown(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]!;
  return `${String(d)} ${month} ${String(y)}`;
}

/** A date as a date field may hold it: `YYYY-MM-DD`, dd/mm/yyyy or mm/dd/yyyy. */
export function asTyped(ymd: string): RegExp {
  const [y, m, d] = ymd.split('-') as [string, string, string];
  return new RegExp(`^(${y}-${m}-${d}|${d}/${m}/${y}|${m}/${d}/${y})$`);
}

/** A text with its spaces and middle dots loose: "Yes · 100X" matches "Yes  ·  100X". */
export function loose(s: string): RegExp {
  const esc = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(esc.replace(/\s+/g, '\\s*').replace(/·/g, '\\s*·\\s*'));
}

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

// ---- The site's settings ----

/** The relationship types the spec names for the test backend ("The concept for every setting"). */
export const typeIds = {
  partner: '5e3c8f1a-2b7d-4f60-9c1e-8a4d3b2f6c07',
  parentChild: '8d91a210-c2cc-11de-8d13-0010c6dffd0f',
  sibling: '8d91a01c-c2cc-11de-8d13-0010c6dffd0f',
  auntUncle: '8d91a3dc-c2cc-11de-8d13-0010c6dffd0f',
  other: '057de23f-3d9c-4314-9391-4452970739c6',
};

/**
 * The settings the spec fixes for the test backend. The module's own
 * `test-backend/site-settings.json` is read instead when it is there (FC_SETTINGS names another
 * file); the spec's ids are the fallback.
 */
const specSettings = {
  relationshipTypes: [typeIds.partner, typeIds.parentChild, typeIds.sibling, typeIds.auntUncle, typeIds.other],
  partnerRelationshipTypes: [typeIds.partner],
  parentChildRelationshipType: typeIds.parentChild,
  siblingRelationshipType: typeIds.sibling,
  programUuid: '64f950e6-1b07-4ac0-8e7e-f3e148f3463f',
  retestIntervalMonths: 12,
  concepts: {
    hivTestResult: ciel(159427),
    positive: ciel(703),
    negative: ciel(664),
    inconclusive: ciel(1138),
  },
};
export type Settings = typeof specSettings & Record<string, unknown>;

/** FC_SETTINGS, else the module's own file, found from the folder the checks are run in, upwards. */
function settingsFile(): string | null {
  if (process.env['FC_SETTINGS']) return process.env['FC_SETTINGS'];
  for (let dir = process.cwd(); dirname(dir) !== dir; dir = dirname(dir)) {
    for (const f of [join(dir, 'family-and-contacts', 'test-backend', 'site-settings.json'), join(dir, 'test-backend', 'site-settings.json')]) {
      if (existsSync(f) && (f.includes('family-and-contacts') || dir.endsWith('family-and-contacts'))) return f;
    }
  }
  return null;
}

let settingsCache: Settings | null = null;
/** The module's settings: its test set-up's file, keyed by the module's name, or the spec's. */
export function settings(): Settings {
  if (settingsCache) return settingsCache;
  const f = settingsFile();
  if (!f) return (settingsCache = specSettings as Settings);
  const all = JSON.parse(readFileSync(f, 'utf8')) as Record<string, unknown>;
  const s = (all[moduleName] ?? all) as Partial<Settings> & Record<string, unknown>;
  const flat = (k: string): string | undefined => (typeof s[`concepts.${k}`] === 'string' ? (s[`concepts.${k}`] as string) : undefined);
  const concepts = { ...specSettings.concepts, ...(s.concepts ?? {}) };
  for (const k of Object.keys(concepts) as (keyof typeof concepts)[]) concepts[k] = flat(k) ?? concepts[k];
  return (settingsCache = { ...specSettings, ...s, concepts } as Settings);
}
export const c = (): Settings['concepts'] => settings().concepts;

/** Sets a setting by its spec name (`relationshipTypes`, `concepts.hivTestResult`), nested or flat. */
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
export const get = async <T>(api: APIRequestContext, path: string): Promise<T> => json<T>(await api.get(path), `GET ${path}`);
export const post = async <T>(api: APIRequestContext, path: string, data: unknown): Promise<T> =>
  json<T>(await api.post(path, { data }), `POST ${path}`);

type Uuid = { uuid: string };
type Named = Uuid & { display: string };
type Results<T> = { results: T[] };

const letters = (n: number): string =>
  Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');
/** A made-up family name: "Fc", a word, six random letters ("Fcpartnerqzkvmw"). */
export const familyName = (word: string): string => `Fc${word.toLowerCase()}${letters(6)}`;

const cache = new Map<string, unknown>();
async function once<T>(key: string, f: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, await f());
  return cache.get(key) as T;
}

/** The login location, "Outpatient Clinic". */
export const location = (api: APIRequestContext): Promise<Uuid> =>
  once('location', async () => {
    const l = (await get<Results<Uuid>>(api, `location?q=${encodeURIComponent(loginLocation)}&v=default`)).results[0];
    if (!l) throw new Error(`no location "${loginLocation}"`);
    return l;
  });

export interface RelType {
  uuid: string;
  aIsToB: string;
  bIsToA: string;
}
/** A relationship type of the test backend, by id. */
export const relType = (api: APIRequestContext, id: string): Promise<RelType> =>
  once(`type-${id}`, () => get<RelType>(api, `relationshiptype/${id}?v=custom:(uuid,aIsToB,bIsToA)`));
/** The test backend's Doctor/Patient type, found by its labels. */
export const doctorType = (api: APIRequestContext): Promise<RelType> =>
  once('type-doctor', async () => {
    const all = (await get<Results<RelType>>(api, 'relationshiptype?v=custom:(uuid,aIsToB,bIsToA)')).results;
    const t = all.find((x) => x.aIsToB === 'Doctor' && x.bIsToA === 'Patient');
    if (!t) throw new Error('no Doctor/Patient relationship type on the test backend');
    return t;
  });

export interface Person {
  uuid: string;
  name: string; // "Given Family", as the backend gives the preferred name
  familyName: string;
  isPatient: boolean;
  identifier: string | null;
  birthdate: string | null;
}

/** What this worker made, voided by `voidMadeUp` after each test. */
const made = { persons: [] as Person[], relationships: [] as string[], obs: [] as string[], enrolments: [] as string[] };

export interface PersonSpec {
  given?: string; // "Demo" unless told
  family?: string; // a made-up one unless told
  word?: string; // the word in a made-up family name
  sex?: 'F' | 'M' | 'O' | 'U';
  birthdate?: string | null;
  estimated?: boolean;
  dead?: boolean;
}

function personBody(s: PersonSpec, family: string): Record<string, unknown> {
  return {
    gender: s.sex ?? 'F',
    names: [{ givenName: s.given ?? 'Demo', familyName: family }],
    ...(s.birthdate ? { birthdate: s.birthdate, birthdateEstimated: s.estimated ?? false } : {}),
  };
}

/** Marks a person dead (a death date in 2024); with a cause of death when the backend asks for one. */
async function markDead(api: APIRequestContext, uuid: string): Promise<void> {
  const r = await api.post(`person/${uuid}`, { data: { dead: true, deathDate: '2024-05-01' } });
  if (r.ok()) return;
  await post(api, `person/${uuid}`, { dead: true, deathDate: '2024-05-01', causeOfDeath: ciel(5622) });
}

/** A made-up patient here, with an "OpenMRS ID". Female, born 15 Mar 1990, unless told. */
export async function madeUpPatient(api: APIRequestContext, s: PersonSpec = {}): Promise<Person> {
  const idType = (await get<Results<Named>>(api, 'patientidentifiertype?v=default')).results.find((t) => t.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((x) => x.identifierType.uuid === idType.uuid && x.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const family = s.family ?? familyName(s.word ?? 'index');
  const birthdate = s.birthdate === undefined ? patientBirthdate : s.birthdate;
  const patient = await post<Uuid>(api, 'patient', {
    person: personBody({ ...s, birthdate }, family),
    identifiers: [{ identifier, identifierType: idType.uuid, location: (await location(api)).uuid, preferred: true }],
  });
  const p: Person = { uuid: patient.uuid, name: `${s.given ?? 'Demo'} ${family}`, familyName: family, isPatient: true, identifier, birthdate };
  made.persons.push(p);
  if (s.dead) await markDead(api, p.uuid);
  return p;
}

/** A made-up person who is not a patient here. Female, no birth date, unless told. */
export async function madeUpPerson(api: APIRequestContext, s: PersonSpec = {}): Promise<Person> {
  const family = s.family ?? familyName(s.word ?? 'person');
  const birthdate = s.birthdate ?? null;
  const person = await post<Uuid>(api, 'person', personBody({ ...s, birthdate }, family));
  const p: Person = { uuid: person.uuid, name: `${s.given ?? 'Demo'} ${family}`, familyName: family, isPatient: false, identifier: null, birthdate };
  made.persons.push(p);
  if (s.dead) await markDead(api, p.uuid);
  return p;
}

/** A relationship between two people: `a` is person A, `b` person B. */
export async function relate(
  api: APIRequestContext,
  type: string,
  a: Person,
  b: Person,
  o: { start?: string; end?: string } = {},
): Promise<string> {
  const r = await post<Uuid>(api, 'relationship', {
    relationshipType: type,
    personA: a.uuid,
    personB: b.uuid,
    ...(o.start ? { startDate: o.start } : {}),
    ...(o.end ? { endDate: o.end } : {}),
  });
  made.relationships.push(r.uuid);
  return r.uuid;
}

export type Answer = 'positive' | 'negative' | 'inconclusive' | number;
/** A test result on a person: an observation of the result question, no encounter (as the spec's set-up). */
export async function addResult(api: APIRequestContext, p: Person, date: string, answer: Answer, time = '10:00'): Promise<string> {
  const value = typeof answer === 'number' ? ciel(answer) : c()[answer];
  const o = await post<Uuid>(api, 'obs', { person: p.uuid, concept: c().hivTestResult, obsDatetime: at(date, time), value });
  made.obs.push(o.uuid);
  return o.uuid;
}

/** An enrolment in the site's HIV programme. */
export async function enrol(api: APIRequestContext, p: Person, dateEnrolled: string, dateCompleted?: string): Promise<string> {
  const e = await post<Uuid>(api, 'programenrollment', {
    patient: p.uuid,
    program: settings().programUuid,
    dateEnrolled,
    ...(dateCompleted ? { dateCompleted } : {}),
  });
  made.enrolments.push(e.uuid);
  return e.uuid;
}

export interface SavedRelationship {
  uuid: string;
  startDate: string | null;
  endDate: string | null;
  voided?: boolean;
  relationshipType: Uuid;
  personA: Uuid;
  personB: Uuid;
}
/** A person's relationships as the backend lists them (not voided). */
export async function savedRelationships(api: APIRequestContext, p: Person | string): Promise<SavedRelationship[]> {
  const id = typeof p === 'string' ? p : p.uuid;
  const v = 'custom:(uuid,startDate,endDate,voided,relationshipType:(uuid),personA:(uuid),personB:(uuid))';
  return (await get<Results<SavedRelationship>>(api, `relationship?person=${id}&v=${v}&limit=100`)).results;
}

export interface SavedPerson {
  uuid: string;
  gender: string;
  birthdate: string | null;
  birthdateEstimated: boolean;
  voided: boolean;
  preferredName?: { display: string };
}
export const savedPerson = (api: APIRequestContext, id: string): Promise<SavedPerson> =>
  get<SavedPerson>(api, `person/${id}?v=full`);

/** A date the backend gave back, as the day in the clinic's zone (as written when it carries no time). */
export function savedDay(saved: string | null | undefined): string | null {
  if (!saved) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(saved)) return saved;
  const t = Date.parse(saved);
  if (Number.isNaN(t)) return saved;
  return new Date(t + 3 * 3_600_000).toISOString().slice(0, 10);
}
/** A date the backend gave back is this day: as written, or as that day in the clinic's zone. */
export function sameDay(saved: string | null | undefined, ymd: string): boolean {
  if (!saved) return false;
  return saved.slice(0, 10) === ymd || savedDay(saved) === ymd;
}

const reason = encodeURIComponent('made-up, by a check');
/**
 * Voids what the checks made (test set-up: "void them afterwards"): every relationship of the
 * people made, the people the module made on the other side of them (made-up "Fc" family names
 * only), the results and enrolments, then the patients and persons.
 */
export async function voidMadeUp(): Promise<void> {
  const api = await backend();
  const persons = made.persons.splice(0);
  const extra = new Set<string>();
  const known = new Set(persons.map((p) => p.uuid));
  for (const p of persons) {
    for (const r of await savedRelationships(api, p).catch(() => [])) {
      for (const other of [r.personA.uuid, r.personB.uuid]) if (!known.has(other)) extra.add(other);
      await api.delete(`relationship/${r.uuid}?reason=${reason}`);
    }
  }
  for (const r of made.relationships.splice(0)) await api.delete(`relationship/${r}?reason=${reason}`);
  for (const o of made.obs.splice(0)) await api.delete(`obs/${o}?reason=${reason}`);
  for (const e of made.enrolments.splice(0)) await api.delete(`programenrollment/${e}?reason=${reason}`);
  for (const id of extra) {
    const p = await savedPerson(api, id).catch(() => null);
    const name = p?.preferredName?.display ?? '';
    if (p && !p.voided && /\bFc[a-z]+$/.test(name)) await api.delete(`person/${id}?reason=${reason}`);
  }
  for (const p of persons) await api.delete(`${p.isPatient ? 'patient' : 'person'}/${p.uuid}?reason=${reason}`);
  await api.dispose();
}

// ---- The page ----

/** Logs in through O3's login screens. */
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

export const fc = (page: Page): Locator => page.locator('[data-fc]');
export const testingLine = (page: Page): Locator => fc(page).locator('[data-fc-testing]');
export const testingOff = (page: Page): Locator => fc(page).locator('[data-fc-testing-off]');
export const contactsTable = (page: Page): Locator => fc(page).locator('table[data-fc-contacts]');
export const contactRows = (page: Page): Locator => contactsTable(page).locator('tr[data-fc-contact]');
export const contactsEmpty = (page: Page): Locator => fc(page).locator('[data-fc-contacts-empty]');
export const endedTable = (page: Page): Locator => fc(page).locator('table[data-fc-ended]');
export const endedRows = (page: Page): Locator => endedTable(page).locator('tr[data-fc-ended-contact]');
export const othersLine = (page: Page): Locator => fc(page).locator('[data-fc-others]');
export const addButton = (page: Page): Locator => fc(page).locator('[data-fc-add]');
/** A current row by its relationship's id. */
export const row = (page: Page, relationship: string): Locator => contactRows(page).and(page.locator(`[data-relationship="${relationship}"]`));
/** An ended row by its relationship's id. */
export const endedRow = (page: Page, relationship: string): Locator => endedRows(page).and(page.locator(`[data-relationship="${relationship}"]`));
/** Current rows of a person. */
export const rowsOf = (page: Page, p: Person): Locator => contactRows(page).and(page.locator(`[data-person="${p.uuid}"]`));

export const addForm = (page: Page): Locator => page.locator('[data-fc-add-form]');
export const endForm = (page: Page): Locator => page.locator('[data-fc-end-form]');
export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-fc-field="${name}"]`);
export const fieldError = (scope: Locator, name: string): Locator => scope.locator(`[data-fc-field-error="${name}"]`);
export const results = (form: Locator): Locator => form.locator('[data-fc-result]');
export const resultFor = (form: Locator, p: Person): Locator => form.locator(`[data-fc-result][data-person="${p.uuid}"]`);
export const searchShort = (form: Locator): Locator => form.locator('[data-fc-search-short]');
export const estimatedBirthdate = (form: Locator): Locator => form.locator('[data-fc-estimated-birthdate]');
export const saveButton = (form: Locator): Locator => form.locator('[data-fc-save]');
export const cancelButton = (form: Locator): Locator => form.locator('[data-fc-cancel]');
export const endSaveButton = (form: Locator): Locator => form.locator('[data-fc-end-save]');
export const saveFailed = (page: Page): Locator => page.locator('[data-fc-save-failed]');

/** The chart's address for a page of it. */
export const chartUrl = (p: Person, path = 'family-and-contacts'): string => `${siteUrl}patient/${p.uuid}/chart/${path}`;

/** Sets the clock to a day of the clinic's calendar (09:00) and opens the patient's family and contacts page. */
export async function open(page: Page, p: Person, day = today): Promise<void> {
  await page.clock.setFixedTime(new Date(at(day, '09:00')));
  await page.goto(chartUrl(p));
  await settled(page);
}

/** The page has read what it reads. */
export async function settled(page: Page): Promise<void> {
  await expect(fc(page)).toBeVisible({ timeout: 60_000 });
  await expect(fc(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
}

/** The page is ready, read from the backend. */
export async function ready(page: Page): Promise<void> {
  await settled(page);
  await expect(fc(page)).toHaveAttribute('data-state', 'ready');
}

/** The input inside a field (the attribute may be on the input or on what holds it). */
export async function inputOf(f: Locator): Promise<Locator> {
  const tag = await f.first().evaluate((e) => e.tagName);
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) ? f.first() : f.locator('input, select, textarea').first();
}

/**
 * Types a date into a date field, as a user would: a browser date field takes `YYYY-MM-DD`; a
 * typed one is given the format its placeholder shows (dd/mm/yyyy, mm/dd/yyyy), else `YYYY-MM-DD`.
 * An empty date clears the field.
 */
export async function typeDate(f: Locator, ymd: string): Promise<void> {
  const input = await inputOf(f);
  const type = await input.getAttribute('type');
  let text = ymd;
  if (ymd && type !== 'date') {
    const [y, m, d] = ymd.split('-') as [string, string, string];
    const ph = (await input.getAttribute('placeholder')) ?? '';
    if (/^d{1,2}\/m{1,2}\/y{4}$/i.test(ph)) text = `${d}/${m}/${y}`;
    else if (/^m{1,2}\/d{1,2}\/y{4}$/i.test(ph)) text = `${m}/${d}/${y}`;
  }
  await input.fill('');
  if (text) await input.fill(text);
  await input.press('Tab');
}

/** Types a text into a text field (an empty text clears it). */
export async function typeText(f: Locator, text: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill(text);
}

/**
 * Chooses a value in a field whose values the spec names (`F`, `age`, `<type id>:A` ...): a radio
 * button with that `value`, else an element with `data-value`, else an option of a `select`, else
 * (a list box) the option shown with `label`.
 */
export async function pick(f: Locator, value: string, label?: string): Promise<void> {
  const input = f.locator(`input[type="radio"][value="${value}"]`);
  if ((await input.count()) > 0) {
    const id = await input.first().getAttribute('id');
    const forLabel = id ? f.locator(`label[for="${id}"]`) : null;
    if (forLabel && (await forLabel.count()) > 0) await forLabel.first().click();
    else await input.first().check({ force: true });
    await expect(input.first()).toBeChecked();
    return;
  }
  const button = f.locator(`[data-value="${value}"]`);
  if ((await button.count()) > 0) {
    await button.first().click();
    return;
  }
  const control = await inputOf(f);
  if ((await control.evaluate((e) => e.tagName)) === 'SELECT') {
    await control.selectOption({ value });
    return;
  }
  if (!label) throw new Error(`no way to choose "${value}" in this field`);
  await f.first().click();
  await f.page().getByRole('option', { name: label, exact: true }).first().click();
}

/** Whether a field's value is chosen: the radio with that value checked, or the select/element holding it. */
export async function expectPicked(f: Locator, value: string): Promise<void> {
  const input = f.locator(`input[type="radio"][value="${value}"]`);
  if ((await input.count()) > 0) return expect(input.first()).toBeChecked();
  const button = f.locator(`[data-value="${value}"]`);
  if ((await button.count()) > 0) return expect(button.first()).toHaveAttribute('aria-pressed', 'true');
  return expect(await inputOf(f)).toHaveValue(value);
}

/** Opens "Add a contact" and gives its form, in the chart's side panel. */
export async function openAdd(page: Page): Promise<Locator> {
  await addButton(page).click();
  await expect(addForm(page)).toBeVisible({ timeout: 30_000 });
  return addForm(page);
}

/** Switches the add panel's mode. */
export async function mode(form: Locator, m: 'registered' | 'notRegistered'): Promise<void> {
  await form.locator(`[data-fc-mode="${m}"]`).click();
  await expect(form).toHaveAttribute('data-mode', m);
}

/** Searches in "Registered here" and chooses a patient. */
export async function searchAndChoose(form: Locator, text: string, p: Person): Promise<void> {
  await typeText(field(form, 'search'), text);
  await expect(resultFor(form, p)).toBeVisible({ timeout: 30_000 });
  await resultFor(form, p).click();
  await expect(resultFor(form, p)).toHaveAttribute('data-selected', 'true');
}

/** Opens "End" on a current row and gives the end panel. */
export async function openEnd(page: Page, relationship: string): Promise<Locator> {
  await row(page, relationship).locator('[data-fc-end-action]').click();
  await expect(endForm(page)).toBeVisible({ timeout: 30_000 });
  await expect(endForm(page)).toHaveAttribute('data-relationship', relationship);
  return endForm(page);
}

/** Saves the add panel and waits for it to close and the page to read the backend again. */
export async function saveAdd(page: Page, form: Locator): Promise<void> {
  await expect(saveButton(form)).toBeEnabled();
  await saveButton(form).click();
  await expect(addForm(page)).toBeHidden({ timeout: 30_000 });
  await ready(page);
}

/** Every input's value and tick in a form, to compare before and after. */
export async function formValues(form: Locator): Promise<string[]> {
  return form
    .locator('input, select, textarea')
    .evaluateAll((is) => is.map((i) => `${(i as HTMLInputElement).name}|${(i as HTMLInputElement).value}|${String((i as HTMLInputElement).checked)}`));
}

/** A field shows this refusal (`required`, `future`, `beforeStart`, `invalidAge`, `alreadyListed`). */
export async function expectRefused(form: Locator, name: string, why: string, save: Locator = saveButton(form)): Promise<void> {
  await expect(fieldError(form, name), `${name}: ${why}`).toBeVisible();
  await expect(fieldError(form, name)).toHaveAttribute('data-reason', why);
  await expect(save, `Save is off while ${name} is ${why}`).toBeDisabled();
}

/** A field shows no refusal. */
export async function expectAccepted(form: Locator, name: string): Promise<void> {
  await expect(fieldError(form, name), `${name} accepted`).toHaveCount(0);
}

/** The chart's left menu. */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });
/** The chart's left-menu entry, "Family & contacts". */
export const chartEntry = (page: Page): Locator => leftMenu(page).getByRole('link', { name: 'Family & contacts', exact: true });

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

/** Every backend request the page makes from now on, by its address. */
export function recordRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (r) => urls.push(decodeURIComponent(r.url())));
  return urls;
}
/** The reads of a person's results or enrolments among recorded requests. */
export const readsOf = (urls: string[], p: Person): string[] =>
  urls.filter((u) => /\/ws\/rest\/v1\/(obs|programenrollment)\?/.test(u) && u.includes(`patient=${p.uuid}`));
