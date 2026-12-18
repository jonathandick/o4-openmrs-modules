// What the browser scenarios share: the site and the backend, the made-up patients, their
// sessions and closures, the clock, and the steps on the page. Every name used on the page is from
// "The interface a checks session needs" of the spec, except those listed in ../README.md ("Shapes
// the checks fix"). Laid out as the HIV testing checks are; nothing is imported across modules.
//
// The backend is reached here through Playwright's request context, as test set-up, to read what
// was saved, and to void what a check made. This file is not the module's code. Never a public
// demo server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['MHF_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['O4_BACKEND_URL'] ?? process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['O4_BACKEND_USER'] ?? process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['O4_BACKEND_PASSWORD'] ?? process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/mental-health-followup';
export const loginLocation = 'Outpatient Clinic';

// The browser's zone. Not UTC, so a date shown in UTC by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offset = '+03:00';

/** "Today" of the spec's scenarios and mockups. */
export const today = '2026-12-18';
/** The patient's birth date in every scenario. */
export const birthDate = '1990-03-15';

/** A day and a time in the clinic's zone, as the backend takes it. */
export const at = (ymd: string, hhmm = '10:00'): string => `${ymd}T${hhmm}:00.000${offset}`;

/** "18 Dec 2026", as the spec and its mockups write a date. */
export function shown(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]!;
  return `${String(d)} ${month} ${String(y)}`;
}

/** The day after a date. */
export function dayAfter(ymd: string, n = 1): string {
  const t = Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)) + n);
  return new Date(t).toISOString().slice(0, 10);
}

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

/** A number as the page may write it: the spec writes a minus as "−" (U+2212); "-" is taken too. */
export const minus = (s: string): RegExp => new RegExp(s.replace(/[−-]/g, '[−-]').replace(/[()%]/g, (c) => `\\${c}`));

// ---- The site's settings ----

/**
 * The settings the spec fixes for the test backend ("The concept for every setting"). The module's
 * own `test-backend/site-settings.json` is read instead when it is there (MHF_SETTINGS names
 * another file); the spec's ids are the fallback.
 */
const specSettings = {
  encounterTypeUuid: '36db5123-0ad5-41c0-9037-625b46e0ceef',
  encounterRoleUuid: 'a0b03050-c99b-11e0-9572-0800200c9a66',
  closureReasons: [1267, 159492, 5240, 127750, 160034, 5622].map(ciel),
  concepts: {
    phq9Items: [167006, 167007, 167068, 167069, 167070, 167071, 167072, 167073, 167074].map(ciel),
    notAtAll: ciel(160215),
    severalDays: ciel(167000),
    moreThanHalfTheDays: ciel(167001),
    nearlyEveryDay: ciel(167002),
    phq9Total: ciel(165137),
    cgiSeverity: ciel(163222),
    cgiImprovement: ciel(163223),
    suicideRiskEvidence: ciel(167839),
    noSuicideRisk: ciel(1107),
    suicidalThoughts: ciel(125562),
    suicidalBehaviour: ciel(112412),
    plan: ciel(163104),
    nextSession: ciel(5096),
    closureReason: ciel(161555),
    closureNote: ciel(161011),
  },
};
export type Settings = typeof specSettings & Record<string, unknown>;

/** MHF_SETTINGS, else the module's own file, found from the folder the checks are run in, upwards. */
function settingsFile(): string | null {
  if (process.env['MHF_SETTINGS']) return process.env['MHF_SETTINGS'];
  for (let dir = process.cwd(); dirname(dir) !== dir; dir = dirname(dir)) {
    for (const f of [join(dir, 'mental-health-followup', 'test-backend', 'site-settings.json'), join(dir, 'test-backend', 'site-settings.json')]) {
      if (existsSync(f) && (f.includes('mental-health-followup') || dir.endsWith('mental-health-followup'))) return f;
    }
  }
  return null;
}

/** The module's settings: its test set-up's file, keyed by the module's name, or the spec's. */
export function settings(): Settings {
  const f = settingsFile();
  if (!f) return specSettings as Settings;
  const all = JSON.parse(readFileSync(f, 'utf8')) as Record<string, unknown>;
  const s = (all[moduleName] ?? all) as Partial<Settings>;
  return { ...specSettings, ...s, concepts: { ...specSettings.concepts, ...(s.concepts ?? {}) } } as Settings;
}
export const c = (): Settings['concepts'] => settings().concepts;

/** Sets a setting by its spec name (`closureReasons`, `concepts.cgiSeverity`), nested or flat. */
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

export interface Patient {
  uuid: string;
  name: string;
  birthdate: string;
}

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

/** The test backend's "Mental Health Assessment Form" (the reference application's PHQ form). */
export const referenceForm = (api: APIRequestContext): Promise<Uuid> =>
  once('form', async () => {
    const forms = (await get<Results<Named & { name?: string }>>(api, `form?q=${encodeURIComponent('Mental Health Assessment')}&v=default`)).results;
    const f = forms.find((x) => /mental health assessment form/i.test(x.name ?? x.display)) ?? forms[0];
    if (!f) throw new Error('no "Mental Health Assessment Form" on the test backend');
    return f;
  });

/** Patients this worker made, voided by `voidMadeUp` after each test. */
const made: Patient[] = [];

/** A made-up patient (family name `Mhfcheck` and six random letters), born 15 Mar 1990. */
export async function madeUpPatient(api: APIRequestContext): Promise<Patient> {
  const idType = (await get<Results<Named>>(api, 'patientidentifiertype?v=default')).results.find((t) => t.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((s) => s.identifierType.uuid === idType.uuid && s.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const familyName = `Mhfcheck${letters(6)}`;
  const patient = await post<Uuid>(api, 'patient', {
    person: { gender: 'F', birthdate: birthDate, names: [{ givenName: 'Madeup', familyName }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location: (await location(api)).uuid, preferred: true }],
  });
  const p = { uuid: patient.uuid, name: `Madeup ${familyName}`, birthdate: birthDate };
  made.push(p);
  return p;
}

/** Voids every encounter of the patients made, then the patients (test set-up: "void them afterwards"). */
export async function voidMadeUp(): Promise<void> {
  if (made.length === 0) return;
  const api = await backend();
  for (const p of made.splice(0)) {
    const encounters = (await get<Results<Uuid>>(api, `encounter?patient=${p.uuid}&v=custom:(uuid)`)).results;
    for (const e of encounters) await api.delete(`encounter/${e.uuid}?reason=${encodeURIComponent('made-up, by a check')}`);
    await api.delete(`patient/${p.uuid}?reason=${encodeURIComponent('made-up, by a check')}`);
  }
  await api.dispose();
}

export type Score = 0 | 1 | 2 | 3;
export type Evidence = 'none' | 'thoughts' | 'behaviour';

/** Nine items summing to a total, item 9 as given (0 unless told). */
export function itemsSumming(total: number, item9: Score = 0): Score[] {
  let left = total - item9;
  const out: Score[] = [];
  for (let i = 0; i < 8; i += 1) {
    const v = Math.min(3, left) as Score;
    out.push(v);
    left -= v;
  }
  if (left !== 0) throw new Error(`cannot make ${String(total)} with item 9 ${String(item9)}`);
  return [...out, item9];
}
export const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

const answerOf = (s: Score): string => [c().notAtAll, c().severalDays, c().moreThanHalfTheDays, c().nearlyEveryDay][s]!;
const evidenceOf = (e: Evidence): string => ({ none: c().noSuicideRisk, thoughts: c().suicidalThoughts, behaviour: c().suicidalBehaviour })[e];

/** A session made through the backend as the module would save it: what is given, nothing else. */
export interface MadeSession {
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM, 10:00 unless told
  items?: Score[]; // nine; with them the total is saved as their sum unless `total` is given
  total?: number; // a saved total (alone, or with the items)
  evidence?: Evidence;
  cgiS?: number;
  cgiI?: number;
  plan?: string;
  next?: string; // YYYY-MM-DD
  referenceForm?: boolean; // saved with the test backend's "Mental Health Assessment Form" named
}

async function encounter(api: APIRequestContext, p: Patient, when: string, obs: { concept: string; value: unknown }[], form?: string): Promise<Uuid> {
  return post<Uuid>(api, 'encounter', {
    patient: p.uuid,
    encounterType: settings().encounterTypeUuid,
    encounterDatetime: when,
    location: (await location(api)).uuid,
    ...(form ? { form } : {}),
    obs: obs.map((o) => ({ ...o, person: p.uuid, obsDatetime: when })),
  });
}

/** Adds a session to the patient: one encounter of the type with its observations, at the clinic. */
export async function addSession(api: APIRequestContext, p: Patient, s: MadeSession): Promise<Uuid> {
  const k = c();
  const obs: { concept: string; value: unknown }[] = [];
  if (s.items) {
    if (s.items.length !== 9) throw new Error('nine items');
    s.items.forEach((v, i) => obs.push({ concept: k.phq9Items[i]!, value: answerOf(v) }));
  }
  const total = s.total ?? (s.items ? sum(s.items) : undefined);
  if (total !== undefined) obs.push({ concept: k.phq9Total, value: total });
  if (s.evidence) obs.push({ concept: k.suicideRiskEvidence, value: evidenceOf(s.evidence) });
  if (s.cgiS !== undefined) obs.push({ concept: k.cgiSeverity, value: s.cgiS });
  if (s.cgiI !== undefined) obs.push({ concept: k.cgiImprovement, value: s.cgiI });
  if (s.plan) obs.push({ concept: k.plan, value: s.plan });
  if (s.next) obs.push({ concept: k.nextSession, value: s.next });
  return encounter(api, p, at(s.date, s.time ?? '10:00'), obs, s.referenceForm ? (await referenceForm(api)).uuid : undefined);
}

/** Closes the patient's episode through the backend: an encounter with a reason ("Completed" unless told). */
export async function addClosure(api: APIRequestContext, p: Patient, date: string, o: { time?: string; reason?: string; note?: string } = {}): Promise<Uuid> {
  const obs: { concept: string; value: unknown }[] = [{ concept: c().closureReason, value: o.reason ?? ciel(1267) }];
  if (o.note) obs.push({ concept: c().closureNote, value: o.note });
  return encounter(api, p, at(date, o.time ?? '16:00'), obs);
}

export interface SavedObs {
  uuid: string;
  concept: Uuid;
  value: unknown;
  obsDatetime: string;
}
export interface SavedEncounter {
  uuid: string;
  encounterDatetime: string;
  obs: SavedObs[];
}

/** The patient's encounters of the type as the backend has them, oldest first. */
export async function savedEncounters(api: APIRequestContext, p: Patient): Promise<SavedEncounter[]> {
  const v = 'custom:(uuid,encounterDatetime,obs:(uuid,concept:(uuid),value,obsDatetime))';
  const all = (await get<Results<SavedEncounter>>(api, `encounter?patient=${p.uuid}&encounterType=${settings().encounterTypeUuid}&v=${v}`)).results;
  return [...all].sort((a, b) => Date.parse(a.encounterDatetime) - Date.parse(b.encounterDatetime));
}

/**
 * The observations of a saved encounter, each as `[setting name, value]`, sorted: the nine items
 * as `item1` to `item9`, a coded answer as its concept id, a number as a number, a date as
 * `YYYY-MM-DD`, a text as itself.
 */
export function observations(e: SavedEncounter): [string, unknown][] {
  const k = c();
  const names = new Map<string, string>();
  for (const [name, id] of Object.entries(k)) if (typeof id === 'string') names.set(id, name);
  k.phq9Items.forEach((id, i) => names.set(id, `item${String(i + 1)}`));
  return e.obs
    .map((o): [string, unknown] => {
      const name = names.get(o.concept.uuid) ?? o.concept.uuid;
      const v = o.value as unknown;
      if (o.concept.uuid === k.nextSession) return [name, savedDay(String(v))];
      if (v && typeof v === 'object' && 'uuid' in v) return [name, (v as Uuid).uuid];
      return [name, v];
    })
    .sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }) || String(a[1]).localeCompare(String(b[1])));
}
export const sortedObs = (o: [string, unknown][]): [string, unknown][] =>
  [...o].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }) || String(a[1]).localeCompare(String(b[1])));

/** The observations a session with these items would hold for them, as `observations` gives them. */
export const itemObs = (xs: Score[]): [string, unknown][] => xs.map((v, i) => [`item${String(i + 1)}`, answerOf(v)]);

/** A date the backend gave back, as the day in the clinic's zone (as written when it carries no time). */
export function savedDay(saved: string): string {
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

/** A concept's name in the test backend. */
export async function nameOf(api: APIRequestContext, id: string): Promise<string> {
  return (await get<Named>(api, `concept/${id}?v=custom:(uuid,display)`)).display;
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

export const mhf = (page: Page): Locator => page.locator('[data-mhf]');
export const episodeLine = (page: Page): Locator => mhf(page).locator('[data-mhf-episode]');
export const riskNotice = (page: Page): Locator => mhf(page).locator('[data-mhf-risk]');
export const overdueLine = (page: Page): Locator => mhf(page).locator('[data-mhf-overdue]');
export const scores = (page: Page): Locator => mhf(page).locator('[data-mhf-scores]');
export const chart = (page: Page): Locator => mhf(page).locator('[data-mhf-chart]');
export const points = (page: Page): Locator => chart(page).locator('[data-mhf-point]');
export const planLine = (page: Page): Locator => mhf(page).locator('[data-mhf-plan]');
export const sessionsTable = (page: Page): Locator => mhf(page).locator('table[data-mhf-sessions]');
export const sessionRows = (page: Page): Locator => sessionsTable(page).locator('tr[data-mhf-session]');
export const sessionsEmpty = (page: Page): Locator => mhf(page).locator('[data-mhf-sessions-empty]');
export const earlierTable = (page: Page): Locator => mhf(page).locator('table[data-mhf-earlier]');
export const earlierRows = (page: Page): Locator => earlierTable(page).locator('tr[data-mhf-earlier-episode]');
export const startButton = (page: Page): Locator => mhf(page).locator('[data-mhf-start]');
export const recordButton = (page: Page): Locator => mhf(page).locator('[data-mhf-record]');
export const closeButton = (page: Page): Locator => mhf(page).locator('[data-mhf-close]');

export const sessionForm = (page: Page): Locator => page.locator('[data-mhf-session-form]');
export const closeForm = (page: Page): Locator => page.locator('[data-mhf-close-form]');
export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-mhf-field="${name}"]`);
export const fieldError = (scope: Locator, name: string): Locator => scope.locator(`[data-mhf-field-error="${name}"]`);
export const totalOf = (form: Locator): Locator => form.locator('[data-mhf-total]');
export const item9Notice = (form: Locator): Locator => form.locator('[data-mhf-item9-notice]');
export const saveButton = (form: Locator): Locator => form.locator('[data-mhf-save]');
export const cancelButton = (form: Locator): Locator => form.locator('[data-mhf-cancel]');
export const closeSaveButton = (form: Locator): Locator => form.locator('[data-mhf-close-save]');
export const saveFailed = (page: Page): Locator => page.locator('[data-mhf-save-failed]');

/** The chart's address for a page of it. */
export const chartUrl = (p: Patient, path = 'mental-health'): string => `${siteUrl}patient/${p.uuid}/chart/${path}`;

/** Sets the clock to a day of the clinic's calendar (09:00) and opens the patient's mental health page. */
export async function open(page: Page, p: Patient, day = today): Promise<void> {
  await page.clock.setFixedTime(new Date(at(day, '09:00')));
  await page.goto(chartUrl(p));
  await settled(page);
}

/** The page has read what it reads. */
export async function settled(page: Page): Promise<void> {
  await expect(mhf(page)).toBeVisible({ timeout: 60_000 });
  await expect(mhf(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
}

/** The page is ready, read from the backend. */
export async function ready(page: Page): Promise<void> {
  await settled(page);
  await expect(mhf(page)).toHaveAttribute('data-state', 'ready');
}

/** The input inside a field (the attribute may be on the input or on what holds it). */
async function inputOf(f: Locator): Promise<Locator> {
  const tag = await f.first().evaluate((e) => e.tagName);
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) ? f.first() : f.locator('input, select, textarea').first();
}

/**
 * Types a date into a date field, as a user would: a browser date field takes `YYYY-MM-DD`; a
 * typed one is given the format its placeholder shows (dd/mm/yyyy, mm/dd/yyyy), else `YYYY-MM-DD`.
 */
export async function typeDate(f: Locator, ymd: string): Promise<void> {
  const input = await inputOf(f);
  const type = await input.getAttribute('type');
  const [y, m, d] = ymd.split('-') as [string, string, string];
  let text = ymd;
  if (type !== 'date') {
    const ph = (await input.getAttribute('placeholder')) ?? '';
    if (/^d{1,2}\/m{1,2}\/y{4}$/i.test(ph)) text = `${d}/${m}/${y}`;
    else if (/^m{1,2}\/d{1,2}\/y{4}$/i.test(ph)) text = `${m}/${d}/${y}`;
  }
  await input.fill('');
  await input.fill(text);
  await input.press('Tab');
}

/** Types a text into a text field. */
export async function typeText(f: Locator, text: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill(text);
}

/**
 * Chooses a value in a field whose values the spec names (`0` to `3`, `none`, `notAssessed`, `4`
 * ...): a radio button or other input with that `value`, else an element with `data-value`, else
 * an option of a `select`.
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

/** Whether a field's value is chosen: the input with that value checked, or the select/element holding it. */
export async function expectPicked(f: Locator, value: string): Promise<void> {
  const input = f.locator(`input[value="${value}"]`);
  if ((await input.count()) > 0) return expect(input.first()).toBeChecked();
  const button = f.locator(`[data-value="${value}"]`);
  if ((await button.count()) > 0) return expect(button.first()).toHaveAttribute('aria-pressed', 'true');
  return expect(await inputOf(f)).toHaveValue(value);
}

/** Chooses an option of a list field by its value (a concept id) or, failing that, by its words. */
export async function choose(f: Locator, value: string, label: string): Promise<void> {
  const input = await inputOf(f);
  if ((await input.evaluate((e) => e.tagName)) === 'SELECT') {
    const values = await input.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
    await input.selectOption(values.includes(value) ? { value } : { label });
    return;
  }
  const radio = f.locator(`input[value="${value}"]`);
  if ((await radio.count()) > 0) return pick(f, value);
  await f.first().click();
  await f.page().getByRole('option', { name: label }).first().click();
}

/** Opens "Start an episode" and gives its form, in the chart's side panel. */
export async function openStart(page: Page): Promise<Locator> {
  await startButton(page).click();
  await expect(sessionForm(page)).toBeVisible({ timeout: 30_000 });
  await expect(sessionForm(page)).toHaveAttribute('data-kind', 'baseline');
  return sessionForm(page);
}

/** Opens "Record a session" and gives its form. */
export async function openRecord(page: Page): Promise<Locator> {
  await recordButton(page).click();
  await expect(sessionForm(page)).toBeVisible({ timeout: 30_000 });
  await expect(sessionForm(page)).toHaveAttribute('data-kind', 'followUp');
  return sessionForm(page);
}

/** Opens "Close the episode" and gives its form. */
export async function openClose(page: Page): Promise<Locator> {
  await closeButton(page).click();
  await expect(closeForm(page)).toBeVisible({ timeout: 30_000 });
  return closeForm(page);
}

/** Answers the items given (index 0 is item 1); `null` leaves one unanswered. */
export async function answerItems(form: Locator, xs: (Score | null)[]): Promise<void> {
  for (const [i, v] of xs.entries()) if (v !== null) await pick(field(form, `item${String(i + 1)}`), String(v));
}

/**
 * Fills a session panel top to bottom. The date of session is left as it starts (today) unless
 * given; CGI-S, CGI-I, plan and next session only when given.
 */
export async function fillSession(
  form: Locator,
  o: {
    date?: string;
    items?: (Score | null)[];
    evidence?: Evidence;
    cgiS?: string;
    cgiI?: string;
    plan?: string;
    next?: string;
  },
): Promise<void> {
  if (o.date) await typeDate(field(form, 'date'), o.date);
  if (o.items) await answerItems(form, o.items);
  if (o.evidence) await pick(field(form, 'evidence'), o.evidence);
  if (o.cgiS) await pick(field(form, 'cgiS'), o.cgiS);
  if (o.cgiI) await pick(field(form, 'cgiI'), o.cgiI);
  if (o.plan) await typeText(field(form, 'plan'), o.plan);
  if (o.next) await typeDate(field(form, 'nextSession'), o.next);
}

/** Saves a session panel and waits for it to close and the page to read the backend again. */
export async function saveSession(page: Page, form: Locator): Promise<void> {
  await expect(saveButton(form)).toBeEnabled();
  await saveButton(form).click();
  await expect(sessionForm(page)).toBeHidden({ timeout: 30_000 });
  await ready(page);
}

/** Every input's value and tick in a form, to compare before and after. */
export async function formValues(form: Locator): Promise<string[]> {
  return form
    .locator('input, select, textarea')
    .evaluateAll((is) => is.map((i) => `${(i as HTMLInputElement).name}|${(i as HTMLInputElement).value}|${String((i as HTMLInputElement).checked)}`));
}

/** The chart's left menu. */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });
/** The chart's left-menu entry, "Mental health". */
export const chartEntry = (page: Page): Locator => leftMenu(page).getByRole('link', { name: 'Mental health', exact: true });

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
