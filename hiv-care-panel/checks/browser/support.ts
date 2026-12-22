// What the browser scenarios share: the site and the backend, the made-up patients, the clock, and
// the steps on the page. Every name used on the page is from "Interface names" of the spec, except
// those listed in ../README.md ("Shapes the checks fix"). Copied from the Labour Care Guide's
// checks and cut down; nothing is imported across modules.
//
// The backend is reached here through Playwright's request context, as test set-up and to read
// what was saved. This file is not the module's code. Never the public dev3 server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['HCP_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/hiv-care-panel';
export const loginLocation = 'Outpatient Clinic';

// The browser's zone. Not UTC, so a date shown in UTC by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offset = '+03:00';

/** "Today" of the spec's scenarios and mockups. */
export const today = '2026-12-18';

/** A day and a time in the clinic's zone, as the backend takes it. */
export const at = (ymd: string, hhmm = '09:00'): string => `${ymd}T${hhmm}:00.000${offset}`;

/** "18 Dec 2026", as the spec and its mockups write a date. */
export function shown(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]!;
  return `${String(d)} ${month} ${String(y)}`;
}

/** A number as the page may group it: "12 400", "12 400" (narrow space) or "12,400". */
export const grouped = (n: number): RegExp => {
  const s = String(n);
  const head = s.length > 3 ? s.slice(0, -3) : '';
  return new RegExp(head ? `${head}[\\s\\u00a0\\u202f,]?${s.slice(-3)}` : s);
};

// ---- The site's settings (the test set-up's file, as the spec names it) ----

/** The test set-up's settings file: HCP_SETTINGS, else found from the folder the checks are run in, upwards. */
function settingsFile(): string {
  if (process.env['HCP_SETTINGS']) return process.env['HCP_SETTINGS'];
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    const f = join(dir, 'hiv-care-panel', 'test-backend', 'site-settings.json');
    if (existsSync(f)) return f;
    if (dirname(dir) === dir) throw new Error('hiv-care-panel/test-backend/site-settings.json not found; set HCP_SETTINGS');
  }
}

export interface Settings {
  programUuid: string;
  concepts: Record<string, string>;
  discontinuationReasons: string[];
  appointmentServices: string[];
}

/** The module's settings from `hiv-care-panel/test-backend/site-settings.json`. */
export function settings(): Settings {
  const all = JSON.parse(readFileSync(settingsFile(), 'utf8')) as Record<string, unknown>;
  return (all[moduleName] ?? all) as Settings;
}

/**
 * Gives the site other values for the module's settings, the way the Labour Care checks do: any
 * settings file the site serves (`*config.json`) that holds the module's settings is served with
 * them changed, so the same build serves. Call before the page is loaded.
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

/** A made-up patient (family name `Hivcheck` and six random letters), born 12 Apr 1990 unless told. */
export async function madeUpPatient(api: APIRequestContext, o: { birthdate?: string } = {}): Promise<Patient> {
  const idType = (await get<Results<Named>>(api, 'patientidentifiertype?v=default')).results.find((t) => t.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((s) => s.identifierType.uuid === idType.uuid && s.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const familyName = `Hivcheck${letters(6)}`;
  const birthdate = o.birthdate ?? '1990-04-12';
  const patient = await post<Uuid>(api, 'patient', {
    person: { gender: 'F', birthdate, names: [{ givenName: 'Amani', familyName }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location: (await location(api)).uuid, preferred: true }],
  });
  return { uuid: patient.uuid, name: `Amani ${familyName}`, birthdate };
}

/** An observation: a number, a date (`YYYY-MM-DD`) or a coded answer (a concept id), at 09:00 unless told. */
export async function addObs(
  api: APIRequestContext,
  p: Patient,
  setting: string,
  value: number | string,
  date: string,
  time = '09:00',
): Promise<Uuid> {
  const concept = settings().concepts[setting];
  if (!concept) throw new Error(`the site sets no concepts.${setting}`);
  return post<Uuid>(api, 'obs', { person: p.uuid, concept, obsDatetime: at(date, time), value });
}

/** An enrolment in the site's programme, made through the backend. */
export async function enrol(api: APIRequestContext, p: Patient, dateEnrolled: string, dateCompleted?: string): Promise<Uuid> {
  return post<Uuid>(api, 'programenrollment', {
    patient: p.uuid,
    program: settings().programUuid,
    dateEnrolled: at(dateEnrolled, '00:00'),
    ...(dateCompleted ? { dateCompleted: at(dateCompleted, '00:00') } : {}),
    location: (await location(api)).uuid,
  });
}

export interface Enrolment {
  uuid: string;
  program: Uuid;
  dateEnrolled: string;
  dateCompleted: string | null;
  location: Uuid | null;
  outcome: Uuid | null;
  voided?: boolean;
}

/** The patient's enrolments in the site's programme, as the backend has them. */
export async function enrolments(api: APIRequestContext, p: Patient): Promise<Enrolment[]> {
  const all = (await get<Results<Enrolment>>(api, `programenrollment?patient=${p.uuid}&v=full`)).results;
  return all.filter((e) => e.program.uuid === settings().programUuid && e.voided !== true);
}

/** A date the backend gave back is this day: as written, or as the start of the day in the clinic's zone. */
export function sameDay(saved: string | null | undefined, ymd: string): boolean {
  if (!saved) return false;
  if (saved.slice(0, 10) === ymd) return true;
  return new Date(Date.parse(saved) + 3 * 3_600_000).toISOString().slice(0, 10) === ymd;
}

/** A concept the test backend holds, by its CIEL number: its CIEL id, else by mapping. */
export async function cielConcept(api: APIRequestContext, n: number): Promise<Named> {
  return once(`ciel ${String(n)}`, async () => {
    const r = await api.get(`concept/${String(n).padEnd(36, 'A')}?v=default`);
    if (r.ok()) return (await r.json()) as Named;
    const found = (await get<Results<Named>>(api, `concept?source=CIEL&code=${String(n)}&v=default`)).results[0];
    if (!found) throw new Error(`the test backend has no CIEL ${String(n)}`);
    return found;
  });
}

/** An answer of the qualitative viral load question, by its name in the dictionary. */
export async function qualitativeAnswer(api: APIRequestContext, name: string): Promise<Named> {
  const q = await get<{ answers: Named[] }>(api, `concept/${settings().concepts['viralLoadQualitative']!}?v=custom:(answers:(uuid,display))`);
  const a = q.answers.find((x) => x.display.toLowerCase() === name.toLowerCase());
  if (!a) throw new Error(`"${name}" is not an answer of concepts.viralLoadQualitative`);
  return a;
}

// ---- Orders: an encounter dated on or before them, quantity, units "Tablet" (CIEL 1513), refills 0 ----

async function orderContext(api: APIRequestContext) {
  return once('orders', async () => {
    const careSetting = (await get<Results<Named>>(api, 'caresetting?v=default')).results.find((c) => /outpatient/i.test(c.display));
    const session = await get<{ currentProvider?: Uuid }>(api, 'session?v=custom:(currentProvider:(uuid))');
    const encounterType = (await get<Results<Named>>(api, 'encountertype?v=default')).results[0];
    if (!careSetting || !session.currentProvider || !encounterType) throw new Error('no care setting, provider or encounter type for orders');
    return { careSetting: careSetting.uuid, orderer: session.currentProvider.uuid, encounterType: encounterType.uuid };
  });
}

/** An encounter on a day, for orders dated on or after it. */
export async function encounter(api: APIRequestContext, p: Patient, date: string): Promise<Uuid> {
  const c = await orderContext(api);
  return post<Uuid>(api, 'encounter', {
    patient: p.uuid,
    encounterType: c.encounterType,
    encounterDatetime: at(date, '00:01'),
    location: (await location(api)).uuid,
  });
}

/** An active drug order for a drug concept, begun on a day, in an encounter dated on or before it. */
// `inpatient`: the backend refuses a second active order of one drug in one care setting.
export async function drugOrder(api: APIRequestContext, p: Patient, enc: Uuid, concept: string, date: string, inpatient = false): Promise<Uuid> {
  const c = await orderContext(api);
  const careSetting = inpatient
    ? (await get<Results<Named>>(api, 'caresetting?v=default')).results.find((s) => /inpatient/i.test(s.display))?.uuid
    : c.careSetting;
  return post<Uuid>(api, 'order', {
    type: 'drugorder',
    action: 'NEW',
    patient: p.uuid,
    concept,
    encounter: enc.uuid,
    careSetting,
    orderer: c.orderer,
    dateActivated: at(date, '00:05'),
    dosingType: 'org.openmrs.FreeTextDosingInstructions',
    dosingInstructions: 'Made-up order for a check',
    quantity: 30,
    quantityUnits: (await cielConcept(api, 1513)).uuid,
    numRefills: 0,
  });
}

/** Discontinues an order, on a day. */
export async function discontinueOrder(api: APIRequestContext, p: Patient, enc: Uuid, previous: Uuid, concept: string, date: string): Promise<void> {
  const c = await orderContext(api);
  await post(api, 'order', {
    type: 'drugorder',
    action: 'DISCONTINUE',
    previousOrder: previous.uuid,
    patient: p.uuid,
    concept,
    encounter: enc.uuid,
    careSetting: c.careSetting,
    orderer: c.orderer,
    dateActivated: at(date, '00:10'),
    orderReasonNonCoded: 'Made-up discontinuation for a check',
  });
}

// ---- Appointments, in the test backend's "General Medicine service" ----

export async function bookAppointment(api: APIRequestContext, p: Patient, date: string): Promise<Uuid & { service: string }> {
  const services = await get<{ uuid: string; name: string }[]>(api, 'appointmentService/all/full');
  const service = services.find((s) => /general medicine/i.test(s.name));
  if (!service) throw new Error('no "General Medicine service" in the test backend');
  const a = await post<Uuid>(api, 'appointment', {
    patientUuid: p.uuid,
    serviceUuid: service.uuid,
    locationUuid: (await location(api)).uuid,
    startDateTime: at(date, '09:00'),
    endDateTime: at(date, '09:30'),
    appointmentKind: 'Scheduled',
    status: 'Scheduled',
  });
  return { uuid: a.uuid, service: service.name };
}

export async function cancelAppointment(api: APIRequestContext, a: Uuid): Promise<void> {
  await post(api, `appointments/${a.uuid}/status-change`, { toStatus: 'Cancelled', onDate: new Date().toISOString() });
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

export const hc = (page: Page): Locator => page.locator('[data-hiv-care]');
export const field = (scope: Locator | Page, name: string): Locator => scope.locator(`[data-hiv-care-field="${name}"]`);
export const notice = (page: Page, name: string): Locator => hc(page).locator(`[data-hiv-care-notice="${name}"]`);
export const enrolButton = (page: Page): Locator => hc(page).locator('[data-hiv-care-enrol]');
export const discontinueButton = (page: Page): Locator => hc(page).locator('[data-hiv-care-discontinue]');
export const enrolForm = (page: Page): Locator => page.locator('[data-hiv-care-enrol-form]');
export const discontinueForm = (page: Page): Locator => page.locator('[data-hiv-care-discontinue-form]');

/** Sets the clock to a day of the clinic's calendar (09:00) and opens the patient's HIV care page. */
export async function open(page: Page, p: Patient, day = today): Promise<void> {
  await page.clock.setFixedTime(new Date(at(day)));
  await page.goto(`${siteUrl}patient/${p.uuid}/chart/hiv-care`);
  await settled(page);
}

/** The page has read what it reads. */
export async function settled(page: Page): Promise<void> {
  await expect(hc(page)).toBeVisible({ timeout: 60_000 });
  await expect(hc(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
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

/** Chooses an option of a field by its value (a concept id) or, failing that, by its words. */
export async function choose(f: Locator, value: string, label: string): Promise<void> {
  const input = await inputOf(f);
  if ((await input.evaluate((e) => e.tagName)) === 'SELECT') {
    const values = await input.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
    await input.selectOption(values.includes(value) ? { value } : { label });
    return;
  }
  await f.first().click();
  await f.page().getByRole('option', { name: label }).first().click();
}

/** Opens "Enrol in HIV care" and gives its form, in the chart's side panel. */
export async function openEnrol(page: Page): Promise<Locator> {
  await enrolButton(page).click();
  await expect(enrolForm(page)).toBeVisible({ timeout: 30_000 });
  return enrolForm(page);
}

/** Opens "Discontinue" and gives its form. */
export async function openDiscontinue(page: Page): Promise<Locator> {
  await discontinueButton(page).click();
  await expect(discontinueForm(page)).toBeVisible({ timeout: 30_000 });
  return discontinueForm(page);
}

/** The chart's left-menu entry, "HIV care". */
export const chartEntry = (page: Page): Locator => page.getByRole('link', { name: 'HIV care', exact: true });
