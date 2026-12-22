// What the browser scenarios share: the site and the backend, the made-up children, their
// admissions, visits and discharges, the clock, and the steps on the page. Every name used on the
// page is from "The interface a checks session needs" of the spec, except those listed in
// ../README.md ("Shapes the checks fix"). Laid out as the HIV testing checks are; nothing is
// imported across modules.
//
// The backend is reached here through Playwright's request context, as test set-up and to read
// what was saved. This file is not the module's code. Never a public demo server.
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['NUT_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
/** The backend's address ending in /openmrs: O4_BACKEND_URL (as check:module names it), else OPENMRS_URL. */
const backendUrl = ((): string => {
  const u = (process.env['O4_BACKEND_URL'] ?? process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs').replace(/\/+$/, '');
  return /\/openmrs$/.test(u) ? u : `${u}/openmrs`;
})();
export const adminUser = process.env['O4_BACKEND_USER'] ?? process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['O4_BACKEND_PASSWORD'] ?? process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/nutrition-followup';
export const loginLocation = 'Outpatient Clinic';

// The browser's zone. Not UTC, so a date shown in UTC by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offset = '+03:00';

/** "Today" of the spec's scenarios and mockups. */
export const today = '2026-12-18';
/** The child's birth date in every scenario but 7: 21 months on 18 Dec 2026. */
export const birthDate = '2025-03-12';

/** A day and a time in the clinic's zone, as the backend takes it. */
export const at = (ymd: string, hhmm = '09:00'): string => `${ymd}T${hhmm}:00.000${offset}`;

/** "18 Dec 2026", as the spec and its mockups write a date. */
export function shown(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]!;
  return `${String(d)} ${month} ${String(y)}`;
}

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

/**
 * A signed value of one decimal, as the spec's `data-*` attributes give it: "+0.2", "-0.7" (a
 * minus sign, U+2212, is taken too). Zero is "0.0" with or without a sign.
 */
export function signed(n: number): RegExp {
  const abs = Math.abs(n).toFixed(1).replace('.', '\\.');
  if (n > 0) return new RegExp(`^\\+${abs}$`);
  if (n < 0) return new RegExp(`^[-\u2212]${abs}$`);
  return new RegExp(`^[+\\-\u2212]?${abs}$`);
}

/** An attribute holds this number (written as "76", "76.0" or the like). */
export async function expectNumber(l: Locator, name: string, value: number): Promise<void> {
  await expect.poll(async () => Number(await l.getAttribute(name)), { message: `${name} is ${String(value)}` }).toBe(value);
}

/** An attribute holds these words, space-separated, in any order. */
export async function expectWords(l: Locator, name: string, words: string[]): Promise<void> {
  await expect
    .poll(async () => ((await l.getAttribute(name)) ?? '').split(/\s+/).filter(Boolean).sort().join(' '), { message: `${name}` })
    .toBe([...words].sort().join(' '));
}

// ---- The site's settings (the module's test-backend file, as the spec names it) ----

/**
 * The test set-up's settings file: NUT_SETTINGS, else `nutrition-followup/test-backend/site-settings.json`
 * found from the folder the checks are run in, upwards.
 */
function settingsFile(): string {
  if (process.env['NUT_SETTINGS']) return process.env['NUT_SETTINGS'];
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    const here = basename(dir) === 'nutrition-followup' ? join(dir, 'test-backend', 'site-settings.json') : '';
    if (here && existsSync(here)) return here;
    const below = join(dir, 'nutrition-followup', 'test-backend', 'site-settings.json');
    if (existsSync(below)) return below;
    if (dirname(dir) === dir) throw new Error('nutrition-followup/test-backend/site-settings.json not found; set NUT_SETTINGS');
  }
}

export interface Settings {
  admissionEncounterTypeUuid: string;
  followUpEncounterTypeUuid: string;
  dischargeEncounterTypeUuid: string;
  encounterRoleUuid?: string;
  visitIntervalDays?: number;
  missedVisitDays?: number;
  nonResponseWeeks?: number;
  rutfKcalPerKgPerDay?: number;
  rutfKcalPerSachet?: number;
  concepts: Record<string, string>;
}

/** The module's settings from the module's `test-backend/site-settings.json`. */
export function settings(): Settings {
  const all = JSON.parse(readFileSync(settingsFile(), 'utf8')) as Record<string, unknown>;
  return (all[moduleName] ?? all) as Settings;
}
const concept = (name: string): string => {
  const c = settings().concepts[name];
  if (!c) throw new Error(`the site sets no concepts.${name}`);
  return c;
};

/**
 * Gives the site other values for the module's settings: any settings file the site serves
 * (`*config.json`) that holds the module's settings is served with them changed, so the same
 * build serves. Call before the page is loaded.
 */
export async function withSettings(page: Page, change: (s: Settings) => Settings): Promise<void> {
  await page.route(/(config|settings)\.json(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    let all: Record<string, unknown>;
    try {
      all = (await response.json()) as Record<string, unknown>;
    } catch {
      return route.fulfill({ response });
    }
    if (all[moduleName]) all[moduleName] = change(structuredClone(all[moduleName]) as Settings);
    await route.fulfill({ response, json: all });
  });
}

// ---- The backend, for set-up and for reading what was saved ----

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

/** A made-up child (family name `Nutcheck` and six random letters), born 12 Mar 2025 unless told. */
export async function madeUpChild(api: APIRequestContext, born = birthDate): Promise<Patient> {
  const idType = (await get<Results<Named>>(api, 'patientidentifiertype?v=default')).results.find((t) => t.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((s) => s.identifierType.uuid === idType.uuid && s.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const familyName = `Nutcheck${letters(6)}`;
  const patient = await post<Uuid>(api, 'patient', {
    person: { gender: 'F', birthdate: born, names: [{ givenName: 'Amani', familyName }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location: (await location(api)).uuid, preferred: true }],
  });
  return { uuid: patient.uuid, name: `Amani ${familyName}`, birthdate: born };
}

export type Oedema = 'none' | 'plus1' | 'plus2' | 'plus3';
export type Outcome = 'cured' | 'defaulted' | 'transferred' | 'nonResponder' | 'died';
export type Kind = 'admission' | 'followUp' | 'discharge';

const oedemaObs = (oedema: Oedema): { concept: string; value: unknown }[] =>
  oedema === 'none'
    ? [{ concept: concept('oedema'), value: concept('no') }]
    : [
        { concept: concept('oedema'), value: concept('yes') },
        { concept: concept('oedemaGrade'), value: concept({ plus1: 'oedemaPlus1', plus2: 'oedemaPlus2', plus3: 'oedemaPlus3' }[oedema]) },
      ];

async function encounter(api: APIRequestContext, p: Patient, type: string, when: string, obs: { concept: string; value: unknown }[]): Promise<Uuid> {
  return post<Uuid>(api, 'encounter', {
    patient: p.uuid,
    encounterType: type,
    encounterDatetime: when,
    location: (await location(api)).uuid,
    obs: obs.map((o) => ({ ...o, person: p.uuid, obsDatetime: when })),
  });
}

/** An admission, made through the backend as the module saves one (K4: appetite passed, no complications). 10:00 unless told. */
export async function addAdmission(
  api: APIRequestContext,
  p: Patient,
  a: { date: string; time?: string; weight: number; height?: number; muacMm: number; oedema?: Oedema; sachets?: number },
): Promise<Uuid> {
  const s = settings();
  return encounter(api, p, s.admissionEncounterTypeUuid, at(a.date, a.time ?? '10:00'), [
    { concept: concept('weight'), value: a.weight },
    { concept: concept('height'), value: a.height ?? 76.0 },
    { concept: concept('muac'), value: a.muacMm / 10 },
    ...oedemaObs(a.oedema ?? 'none'),
    { concept: concept('appetiteTest'), value: concept('yes') },
    { concept: concept('complications'), value: concept('no') },
    { concept: concept('rutfSachets'), value: a.sachets ?? 20 },
  ]);
}

/** A weekly visit, made through the backend as the module saves one. 10:00 unless told. */
export async function addVisit(
  api: APIRequestContext,
  p: Patient,
  v: { date: string; time?: string; weight: number; muacMm: number; oedema?: Oedema; sachets?: number },
): Promise<Uuid> {
  return encounter(api, p, settings().followUpEncounterTypeUuid, at(v.date, v.time ?? '10:00'), [
    { concept: concept('weight'), value: v.weight },
    { concept: concept('muac'), value: v.muacMm / 10 },
    ...oedemaObs(v.oedema ?? 'none'),
    { concept: concept('rutfSachets'), value: v.sachets ?? 20 },
  ]);
}

/** A discharge, made through the backend as the module saves one. 10:00 unless told. */
export async function addDischarge(api: APIRequestContext, p: Patient, d: { date: string; time?: string; outcome: Outcome }): Promise<Uuid> {
  return encounter(api, p, settings().dischargeEncounterTypeUuid, at(d.date, d.time ?? '10:00'), [
    { concept: concept('outcome'), value: concept(d.outcome) },
  ]);
}

/**
 * The spec's "standard history": admitted 20 Nov 2026 at 7.1 kg, 76.0 cm, MUAC 108 mm, no oedema,
 * 20 sachets; visits 27 Nov (7.3 kg, 110 mm, 21), 4 Dec (7.6, 114, 22), 11 Dec (7.9, 118, 23).
 */
export async function addStandardHistory(api: APIRequestContext, p: Patient, o: { without11Dec?: boolean } = {}): Promise<void> {
  await addAdmission(api, p, { date: '2026-11-20', weight: 7.1, height: 76.0, muacMm: 108, sachets: 20 });
  await addVisit(api, p, { date: '2026-11-27', weight: 7.3, muacMm: 110, sachets: 21 });
  await addVisit(api, p, { date: '2026-12-04', weight: 7.6, muacMm: 114, sachets: 22 });
  if (!o.without11Dec) await addVisit(api, p, { date: '2026-12-11', weight: 7.9, muacMm: 118, sachets: 23 });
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

const typeOf = (kind: Kind): string =>
  ({ admission: settings().admissionEncounterTypeUuid, followUp: settings().followUpEncounterTypeUuid, discharge: settings().dischargeEncounterTypeUuid })[kind];

/** The child's encounters of one kind as the backend has them, oldest first. */
export async function saved(api: APIRequestContext, p: Patient, kind: Kind): Promise<SavedEncounter[]> {
  const v = 'custom:(uuid,encounterDatetime,obs:(uuid,concept:(uuid),value,obsDatetime))';
  const all = (await get<Results<SavedEncounter>>(api, `encounter?patient=${p.uuid}&encounterType=${typeOf(kind)}&limit=100&v=${v}`)).results;
  return [...all].sort((a, b) => Date.parse(a.encounterDatetime) - Date.parse(b.encounterDatetime));
}

/** Every encounter of the three kinds the child has. */
export async function savedCount(api: APIRequestContext, p: Patient): Promise<number> {
  let n = 0;
  for (const k of ['admission', 'followUp', 'discharge'] as const) n += (await saved(api, p, k)).length;
  return n;
}

/**
 * The observations of a saved encounter, each as `[setting name, value]`, sorted by name: a coded
 * answer as its concept id, a number as a number.
 */
export function observations(e: SavedEncounter): [string, unknown][] {
  const names = new Map(Object.entries(settings().concepts).map(([k, v]) => [v, k]));
  return sortObs(
    e.obs.map((o): [string, unknown] => {
      const name = names.get(o.concept.uuid) ?? o.concept.uuid;
      const v = o.value as unknown;
      if (v && typeof v === 'object' && 'uuid' in v) return [name, (v as Uuid).uuid];
      return [name, v];
    }),
  );
}
export const sortObs = (o: [string, unknown][]): [string, unknown][] =>
  [...o].sort((a, b) => a[0].localeCompare(b[0]) || String(a[1]).localeCompare(String(b[1])));

/** A date the backend gave back, as the day in the clinic's zone. */
export function savedDay(saved: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(saved)) return saved;
  const t = Date.parse(saved);
  if (Number.isNaN(t)) return saved;
  return new Date(t + 3 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * The one encounter of a kind the child has, dated on a day in the clinic's zone, with each of
 * its observations dated as it: its observations, as `observations` gives them.
 */
export async function onlySaved(api: APIRequestContext, p: Patient, kind: Kind, day = today): Promise<[string, unknown][]> {
  const all = await saved(api, p, kind);
  expect(all, `one ${kind} encounter`).toHaveLength(1);
  const e = all[0]!;
  expect(savedDay(e.encounterDatetime), `dated ${day}, saved ${e.encounterDatetime}`).toBe(day);
  for (const o of e.obs) expect(Date.parse(o.obsDatetime), 'each observation dated as its encounter').toBe(Date.parse(e.encounterDatetime));
  return observations(e);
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

export const nut = (page: Page): Locator => page.locator('[data-nut]');
export const statusLine = (page: Page): Locator => nut(page).locator('[data-nut-status]');
export const admitButton = (page: Page): Locator => nut(page).locator('[data-nut-admit]');
export const recordVisitButton = (page: Page): Locator => nut(page).locator('[data-nut-record-visit]');
export const dischargeButton = (page: Page): Locator => nut(page).locator('[data-nut-discharge]');
export const flag = (page: Page, name: string): Locator => nut(page).locator(`[data-nut-flag="${name}"]`);
export const flags = (page: Page): Locator => nut(page).locator('[data-nut-flag]');
export const admissionLine = (page: Page): Locator => nut(page).locator('[data-nut-admission]');
export const gainLine = (page: Page): Locator => nut(page).locator('[data-nut-gain]');
export const visitsTable = (page: Page): Locator => nut(page).locator('table[data-nut-visits]');
export const visitRows = (page: Page): Locator => visitsTable(page).locator('tr[data-nut-visit]');
export const visitsEmpty = (page: Page): Locator => nut(page).locator('[data-nut-visits-empty]');
export const earlierEpisodes = (page: Page): Locator => nut(page).locator('[data-nut-earlier-episode]');
export const outsideNotice = (page: Page): Locator => nut(page).locator('[data-nut-notice="outsideEpisode"]');

export const admitForm = (page: Page): Locator => page.locator('[data-nut-admit-form]');
export const visitForm = (page: Page): Locator => page.locator('[data-nut-visit-form]');
export const dischargeForm = (page: Page): Locator => page.locator('[data-nut-discharge-form]');
export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-nut-field="${name}"]`);
export const fieldError = (scope: Locator, name: string): Locator => scope.locator(`[data-nut-field-error="${name}"]`);
export const classification = (form: Locator): Locator => form.locator('[data-nut-classification]');
export const rationHint = (form: Locator): Locator => form.locator('[data-nut-ration-hint]');
export const ageLine = (form: Locator): Locator => form.locator('[data-nut-age]');
export const weightChangeLine = (form: Locator): Locator => form.locator('[data-nut-weight-change]');
export const curedRule = (form: Locator): Locator => form.locator('[data-nut-cured-rule]');
export const saveButton = (form: Locator): Locator => form.locator('[data-nut-save]');
export const cancelButton = (form: Locator): Locator => form.locator('[data-nut-cancel]');

/** The chart's address for a page of it. */
export const chartUrl = (p: Patient, path: string): string => `${siteUrl}patient/${p.uuid}/chart/${path}`;

/** Sets the clock to a day of the clinic's calendar (09:00) and opens the child's Nutrition page. */
export async function open(page: Page, p: Patient, day = today): Promise<void> {
  await page.clock.setFixedTime(new Date(at(day)));
  await page.goto(chartUrl(p, 'nutrition'));
  await settled(page);
}

/** The page has read what it reads. */
export async function settled(page: Page): Promise<void> {
  await expect(nut(page)).toBeVisible({ timeout: 60_000 });
  await expect(nut(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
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

/** Types a number into a number field, as written (so "76.0" stays "76.0"). */
export async function typeNumber(f: Locator, value: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill('');
  await input.fill(value);
  await input.press('Tab');
}

/** An option of a field whose values the spec names: an input with that value, an element with `data-value`, or an option. */
export const optionOf = (f: Locator, value: string): Locator =>
  f.locator(`input[value="${value}"], [data-value="${value}"], option[value="${value}"]`).first();

/**
 * Chooses a value in a field whose values the spec names (`none`, `plus1`, `passed`, `yes` ...): a
 * radio button or other input with that `value`, else an element with `data-value`, else an option
 * of a `select`.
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

/** A number field holds this value. */
export async function expectTyped(f: Locator, value: number): Promise<void> {
  const input = await inputOf(f);
  await expect.poll(async () => Number(await input.inputValue())).toBe(value);
}

/** Opens "Admit" and gives its form, in the chart's side panel. */
export async function openAdmit(page: Page): Promise<Locator> {
  await admitButton(page).click();
  await expect(admitForm(page)).toBeVisible({ timeout: 30_000 });
  return admitForm(page);
}
/** Opens "Record a visit" and gives its form. */
export async function openVisit(page: Page): Promise<Locator> {
  await recordVisitButton(page).click();
  await expect(visitForm(page)).toBeVisible({ timeout: 30_000 });
  return visitForm(page);
}
/** Opens "Discharge" and gives its form. */
export async function openDischarge(page: Page): Promise<Locator> {
  await dischargeButton(page).click();
  await expect(dischargeForm(page)).toBeVisible({ timeout: 30_000 });
  return dischargeForm(page);
}

export interface AdmitValues {
  date?: string;
  weight?: string;
  height?: string;
  muac?: string;
  oedema?: Oedema;
  appetite?: 'passed' | 'failed';
  complications?: 'yes' | 'no';
  sachets?: string;
}

/**
 * Fills "Admit" top to bottom with what is given. The date is left as it starts (today) unless
 * given. Appetite and complications are answered only when given (they appear only for K2 to K4).
 */
export async function fillAdmit(form: Locator, v: AdmitValues): Promise<void> {
  if (v.date) await typeDate(field(form, 'date'), v.date);
  if (v.weight !== undefined) await typeNumber(field(form, 'weight'), v.weight);
  if (v.height !== undefined) await typeNumber(field(form, 'height'), v.height);
  if (v.muac !== undefined) await typeNumber(field(form, 'muac'), v.muac);
  if (v.oedema) await pick(field(form, 'oedema'), v.oedema);
  if (v.appetite) await pick(field(form, 'appetite'), v.appetite);
  if (v.complications) await pick(field(form, 'complications'), v.complications);
  if (v.sachets !== undefined) await typeNumber(field(form, 'sachets'), v.sachets);
}

/** Scenario 3's admission: 7.1 kg, 76.0 cm, MUAC 108 mm, no oedema, Passed, No, 20 sachets (K4). */
export const k4: AdmitValues = { weight: '7.1', height: '76.0', muac: '108', oedema: 'none', appetite: 'passed', complications: 'no', sachets: '20' };

/** Saves a side panel and waits for it to close and the page to read the backend again. */
export async function save(page: Page, form: Locator): Promise<void> {
  await expect(saveButton(form)).toBeEnabled();
  await saveButton(form).click();
  await expect(form).toBeHidden({ timeout: 30_000 });
  await settled(page);
}

/** Every input's value and tick in a form, to compare before and after. */
export async function formValues(form: Locator): Promise<string[]> {
  return form
    .locator('input, select, textarea')
    .evaluateAll((is) => is.map((i) => `${(i as HTMLInputElement).name}|${(i as HTMLInputElement).value}|${String((i as HTMLInputElement).checked)}`));
}

/** The chart's left menu. */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });
/** The chart's left-menu entry, "Nutrition". */
export const chartEntry = (page: Page): Locator => page.getByRole('link', { name: 'Nutrition', exact: true });

/** Moves to another page of the chart through its left menu, inside the app (no reload). */
export async function chartPage(page: Page, name: string | RegExp): Promise<void> {
  const link = leftMenu(page).getByRole('link', { name, exact: typeof name === 'string' });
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
