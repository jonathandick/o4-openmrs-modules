// What the browser scenarios share: the site and the backend, the made-up clients, their tests
// and enrolments, the clock, and the steps on the page. Every name used on the page is from "The
// interface a checks session needs" of the spec, except those listed in ../README.md ("Shapes the
// checks fix"). Laid out as the HIV care panel's checks are; nothing is imported across modules.
//
// The backend is reached here through Playwright's request context, as test set-up and to read
// what was saved. This file is not the module's code. Never the public dev3 server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['HTS_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/hiv-testing-services';
export const loginLocation = 'Outpatient Clinic';

// The browser's zone. Not UTC, so a date shown in UTC by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offset = '+03:00';

/** "Today" of the spec's scenarios and mockups. */
export const today = '2026-12-18';
/** The client's birth date in every scenario. */
export const birthDate = '1995-06-01';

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

// ---- The site's settings (the test set-up's file, as the spec names it) ----

/** The test set-up's settings file: HTS_SETTINGS, else found from the folder the checks are run in, upwards. */
function settingsFile(): string {
  if (process.env['HTS_SETTINGS']) return process.env['HTS_SETTINGS'];
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    const f = join(dir, 'hiv-testing-services', 'test-backend', 'site-settings.json');
    if (existsSync(f)) return f;
    if (dirname(dir) === dir) throw new Error('hiv-testing-services/test-backend/site-settings.json not found; set HTS_SETTINGS');
  }
}

export interface Settings {
  encounterTypeUuid: string;
  encounterRoleUuid?: string;
  programUuid: string;
  hivCarePagePath?: string;
  retestIntervalMonths?: number;
  inconclusiveRetestDays?: number;
  testingPoints: string[];
  notLinkedReasons?: string[];
  concepts: Record<string, string>;
}

/** The module's settings from `hiv-testing-services/test-backend/site-settings.json`. */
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

/** A made-up client (family name `Htscheck` and six random letters), born 1 Jun 1995. */
export async function madeUpPatient(api: APIRequestContext): Promise<Patient> {
  const idType = (await get<Results<Named>>(api, 'patientidentifiertype?v=default')).results.find((t) => t.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((s) => s.identifierType.uuid === idType.uuid && s.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const familyName = `Htscheck${letters(6)}`;
  const patient = await post<Uuid>(api, 'patient', {
    person: { gender: 'M', birthdate: birthDate, names: [{ givenName: 'Baraka', familyName }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location: (await location(api)).uuid, preferred: true }],
  });
  return { uuid: patient.uuid, name: `Baraka ${familyName}`, birthdate: birthDate };
}

export type Final = 'positive' | 'negative' | 'inconclusive';

/** A saved test, made through the backend as the module would save it. */
export interface MadeTest {
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM, 10:00 unless told
  final: Final;
  testingPoint?: string; // a concept id; the site's second, "Outpatient department", unless told
  resultGiven?: 'yes' | 'no';
  linked?: { yes: string } | { no: string | null }; // Yes with its date, or No with its reason (a concept id) or none
}

/** Adds a test to the client: one encounter of the type with its observations, at the clinic. */
export async function addTest(api: APIRequestContext, p: Patient, t: MadeTest): Promise<Uuid> {
  const when = at(t.date, t.time ?? '10:00');
  const s = settings();
  const answer = { reactive: concept('reactive'), nonReactive: concept('nonReactive') };
  const screening = t.final === 'negative' ? answer.nonReactive : answer.reactive;
  const confirmatory = t.final === 'positive' ? answer.reactive : t.final === 'inconclusive' ? answer.nonReactive : null;
  const obs: { concept: string; value: unknown }[] = [
    { concept: concept('testingPoint'), value: t.testingPoint ?? s.testingPoints[1] ?? s.testingPoints[0] },
    { concept: concept('testedBefore'), value: false },
    { concept: concept('consent'), value: true },
    { concept: concept('screeningTest'), value: screening },
    ...(confirmatory ? [{ concept: concept('confirmatoryTest'), value: confirmatory }] : []),
    { concept: concept('finalResult'), value: concept(t.final) },
    { concept: concept('resultGiven'), value: concept(t.resultGiven ?? 'yes') },
  ];
  if (t.linked && 'yes' in t.linked) {
    obs.push({ concept: concept('linkedToCare'), value: concept('yes') }, { concept: concept('linkageDate'), value: t.linked.yes });
  } else if (t.linked) {
    obs.push({ concept: concept('linkedToCare'), value: concept('no') });
    if (t.linked.no) obs.push({ concept: concept('reasonNotLinked'), value: t.linked.no });
  }
  return post<Uuid>(api, 'encounter', {
    patient: p.uuid,
    encounterType: s.encounterTypeUuid,
    encounterDatetime: when,
    location: (await location(api)).uuid,
    obs: obs.map((o) => ({ ...o, person: p.uuid, obsDatetime: when })),
  });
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

export interface SavedObs {
  uuid: string;
  concept: Uuid;
  value: unknown;
  obsDatetime: string;
}
export interface SavedTest {
  uuid: string;
  encounterDatetime: string;
  obs: SavedObs[];
}

/** The client's "HIV testing" encounters as the backend has them, oldest first. */
export async function savedTests(api: APIRequestContext, p: Patient): Promise<SavedTest[]> {
  const v = 'custom:(uuid,encounterDatetime,obs:(uuid,concept:(uuid),value,obsDatetime))';
  const all = (await get<Results<SavedTest>>(api, `encounter?patient=${p.uuid}&encounterType=${settings().encounterTypeUuid}&v=${v}`)).results;
  return [...all].sort((a, b) => Date.parse(a.encounterDatetime) - Date.parse(b.encounterDatetime));
}

/**
 * The observations of a saved test, each as `[setting name, value]`, sorted by name: a coded
 * answer as its concept id, a Boolean as `true`/`false` (the backend gives it back as a concept
 * whose name is "True" or "False"), a date as `YYYY-MM-DD`.
 */
export function observations(t: SavedTest): [string, unknown][] {
  const names = new Map(Object.entries(settings().concepts).map(([k, v]) => [v, k]));
  const booleans = new Set([concept('testedBefore'), concept('consent')]);
  const dates = new Set([concept('linkageDate')]);
  return t.obs
    .map((o): [string, unknown] => {
      const name = names.get(o.concept.uuid) ?? o.concept.uuid;
      const v = o.value as unknown;
      if (booleans.has(o.concept.uuid)) {
        if (typeof v === 'boolean') return [name, v];
        const d = (v as { display?: string; name?: { display?: string } })?.display ?? '';
        return [name, /^true$/i.test(d) ? true : /^false$/i.test(d) ? false : d];
      }
      if (dates.has(o.concept.uuid)) return [name, savedDay(String(v))];
      if (v && typeof v === 'object' && 'uuid' in v) return [name, (v as Uuid).uuid];
      return [name, v];
    })
    .sort((a, b) => a[0].localeCompare(b[0]) || String(a[1]).localeCompare(String(b[1])));
}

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

export const hts = (page: Page): Locator => page.locator('[data-hts]');
export const statusLine = (page: Page): Locator => hts(page).locator('[data-hts-status]');
export const recordButton = (page: Page): Locator => hts(page).locator('[data-hts-record]');
export const recordLinkageButton = (page: Page): Locator => hts(page).locator('[data-hts-record-linkage]');
export const conflictingNotice = (page: Page): Locator => hts(page).locator('[data-hts-notice="conflicting"]');
export const enrolmentLine = (page: Page): Locator => hts(page).locator('[data-hts-enrolment]');
export const testsTable = (page: Page): Locator => hts(page).locator('table[data-hts-tests]');
export const testRows = (page: Page): Locator => testsTable(page).locator('tr[data-hts-test]');
export const testsEmpty = (page: Page): Locator => hts(page).locator('[data-hts-tests-empty]');

export const testForm = (page: Page): Locator => page.locator('[data-hts-test-form]');
export const linkageForm = (page: Page): Locator => page.locator('[data-hts-linkage-form]');
export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-hts-field="${name}"]`);
export const fieldError = (scope: Locator, name: string): Locator => scope.locator(`[data-hts-field-error="${name}"]`);
export const finalResultOf = (form: Locator): Locator => form.locator('[data-hts-final-result]');
export const retestHint = (form: Locator): Locator => form.locator('[data-hts-retest-hint]');
export const saveButton = (form: Locator): Locator => form.locator('[data-hts-save]');
export const cancelButton = (form: Locator): Locator => form.locator('[data-hts-cancel]');

/** The chart's address for a page of it. */
export const chartUrl = (p: Patient, path: string): string => `${siteUrl}patient/${p.uuid}/chart/${path}`;

/** Sets the clock to a day of the clinic's calendar (09:00) and opens the client's HIV testing page. */
export async function open(page: Page, p: Patient, day = today): Promise<void> {
  await page.clock.setFixedTime(new Date(at(day)));
  await page.goto(chartUrl(p, 'hiv-testing'));
  await settled(page);
}

/** The page has read what it reads. */
export async function settled(page: Page): Promise<void> {
  await expect(hts(page)).toBeVisible({ timeout: 60_000 });
  await expect(hts(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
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

/**
 * Chooses a value in a field whose values the spec names (`yes`, `reactive`, `notKnown` ...): a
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

/** Ticks or unticks the consent box. */
export async function consent(form: Locator, on = true): Promise<void> {
  const box = await inputOf(field(form, 'consent'));
  const id = await box.getAttribute('id');
  const label = id ? form.locator(`label[for="${id}"]`) : null;
  if ((await box.isChecked()) !== on) {
    if (label && (await label.count()) > 0) await label.first().click();
    else await box.setChecked(on, { force: true });
  }
  if (on) await expect(box).toBeChecked();
  else await expect(box).not.toBeChecked();
}

/** Opens "Record a test" and gives its form, in the chart's side panel. */
export async function openRecord(page: Page): Promise<Locator> {
  await recordButton(page).click();
  await expect(testForm(page)).toBeVisible({ timeout: 30_000 });
  return testForm(page);
}

/** Opens "Record linkage" and gives its form. */
export async function openLinkage(page: Page): Promise<Locator> {
  await recordLinkageButton(page).click();
  await expect(linkageForm(page)).toBeVisible({ timeout: 30_000 });
  return linkageForm(page);
}

/** "Outpatient department", CIEL 160542, the testing point of the scenarios. */
export const outpatient = { id: ciel(160542), label: 'Outpatient department' };

/**
 * Fills "Record a test" for a client, top to bottom, leaving out the questions named in `skip`.
 * The date of test is left as it starts (today) unless given.
 */
export async function fill(
  form: Locator,
  o: {
    date?: string;
    screening: 'reactive' | 'nonReactive';
    confirmatory?: 'reactive' | 'nonReactive';
    resultGiven?: 'yes' | 'no';
    testedBefore?: 'yes' | 'no';
    linked?: 'yes' | 'no' | 'notKnown';
    linkageDate?: string;
    skip?: ('testingPoint' | 'testedBefore' | 'resultGiven' | 'linkedToCare')[];
  },
): Promise<void> {
  const skip = new Set(o.skip ?? []);
  if (o.date) await typeDate(field(form, 'testDate'), o.date);
  if (!skip.has('testingPoint')) await choose(field(form, 'testingPoint'), outpatient.id, outpatient.label);
  if (!skip.has('testedBefore')) await pick(field(form, 'testedBefore'), o.testedBefore ?? 'no');
  await consent(form);
  await pick(field(form, 'screening'), o.screening);
  if (o.confirmatory) await pick(field(form, 'confirmatory'), o.confirmatory);
  if (!skip.has('resultGiven')) await pick(field(form, 'resultGiven'), o.resultGiven ?? 'yes');
  if (o.linked && !skip.has('linkedToCare')) {
    await pick(field(form, 'linkedToCare'), o.linked);
    if (o.linkageDate) await typeDate(field(form, 'linkageDate'), o.linkageDate);
  }
}

/** Every input's value and tick in a form, to compare before and after. */
export async function formValues(form: Locator): Promise<string[]> {
  return form
    .locator('input, select, textarea')
    .evaluateAll((is) => is.map((i) => `${(i as HTMLInputElement).name}|${(i as HTMLInputElement).value}|${String((i as HTMLInputElement).checked)}`));
}

/** The chart's left menu. */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });
/** The chart's left-menu entry, "HIV testing". */
export const chartEntry = (page: Page): Locator => page.getByRole('link', { name: 'HIV testing', exact: true });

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
