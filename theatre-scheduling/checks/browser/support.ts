// What the browser scenarios share: the site, the login, the clock, the module's settings and how a
// scenario changes one, the made-up chart patients, the logged-in user's name, and the steps on
// the two pages. Every name used on the page is from "The interface a checks session needs" of the
// spec, except those listed in ../README.md ("Shapes the checks fix"). Laid out as the procedures
// and imaging worklist's checks are; nothing is imported across modules.
//
// Every booking is the module's own mock, kept in the browser tab's sessionStorage; each test has a
// fresh browser context, so the mock is made afresh at the fixed clock. The backend is reached
// here to read the logged-in user's name and to make (and void) the made-up patient a chart
// scenario opens. Never a public demo server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['TS_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['O4_BACKEND_URL'] ?? process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['O4_BACKEND_USER'] ?? process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['O4_BACKEND_PASSWORD'] ?? process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/theatre-scheduling';
export const loginLocation = 'Outpatient Clinic';
export const listPath = 'theatre-list';
export const chartPath = 'theatre-bookings';

// ---- The clock ----

// The browser's zone, the clinic's clock. Not UTC (the test backend's server is on UTC), so a time
// shown in UTC by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offset = '+03:00';

/** "Now" of the spec's scenarios, and the mock's load: Monday 21 Dec 2026, 10:30 on the clinic's clock. */
export const LOAD = '2026-12-21T10:30';
export const TODAY = '2026-12-21';

/** A clinic time (`YYYY-MM-DDTHH:MM`) as a moment. */
export const clinic = (t: string): Date => new Date(`${t}:00.000${offset}`);

// ---- The module's settings ----

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

export const PROC = {
  hernia: ciel(161791),
  cataract: ciel(161865),
  debridement: ciel(163961),
  appendectomy: ciel(161768),
};
export const ANAES = { general: ciel(161909), spinal: ciel(160326), local: ciel(161914), sedation: ciel(164244) };
export const REASON = {
  didNotAttend: ciel(164143),
  declined: ciel(127750),
  notFit: ciel(168353),
  supplies: ciel(165183),
  other: ciel(5622),
};
export const SURGEON = { A: 'MOCK-SURGEON-A', B: 'MOCK-SURGEON-B', C: 'MOCK-SURGEON-C' };

export interface Settings {
  theatres: { id: string; name: string; opens: string; closes: string }[];
  electiveDays: number[];
  lateStartMinutes: number;
  minDurationMinutes: number;
  maxDurationMinutes: number;
  defaultDurationMinutes: number;
  otherReason: string;
}
export const defaultSettings: Settings = {
  theatres: [
    { id: 'T1', name: 'Theatre 1', opens: '08:00', closes: '17:00' },
    { id: 'T2', name: 'Theatre 2', opens: '08:00', closes: '17:00' },
    { id: 'MT', name: 'Minor theatre', opens: '08:00', closes: '13:00' },
  ],
  electiveDays: [1, 2, 3, 4, 5],
  lateStartMinutes: 30,
  minDurationMinutes: 15,
  maxDurationMinutes: 720,
  defaultDurationMinutes: 60,
  otherReason: ciel(5622),
};

/** TS_SETTINGS, else the module's own `test-backend/site-settings.json`, found from the folder run in, upwards. */
function settingsFile(): string | null {
  if (process.env['TS_SETTINGS']) return process.env['TS_SETTINGS'];
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    for (const f of [join(dir, 'theatre-scheduling', 'test-backend', 'site-settings.json'), join(dir, 'test-backend', 'site-settings.json')]) {
      if (f.includes('theatre-scheduling') && existsSync(f)) return f;
    }
    if (dirname(dir) === dir) return null;
  }
}

/** The module's settings from its site settings file, keyed by the module's name, when it is there; else the spec's defaults. */
export function settings(): Settings {
  const file = settingsFile();
  if (!file) return defaultSettings;
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  return { ...defaultSettings, ...((all[moduleName] ?? {}) as Partial<Settings>) };
}

/**
 * Gives the page other values for some of the module's settings, two ways at once, before the page
 * is loaded: any settings file the site serves (`*config.json`, `*settings.json`) that holds the
 * module's settings is served with them changed; and the same values are put in O3's temporary
 * settings in the browser's storage (`openmrs:temporaryConfig`), which O3's settings system lays
 * over the rest. Gives back whether a served file held the module's settings, to say in a failure.
 */
export async function withSettings(page: Page, change: Partial<Settings>): Promise<() => boolean> {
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

// ---- The backend: the logged-in user's name, and the made-up chart patients ----

async function backend(): Promise<APIRequestContext> {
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
const get = async <T,>(api: APIRequestContext, path: string): Promise<T> => json<T>(await api.get(path), `GET ${path}`);
const post = async <T,>(api: APIRequestContext, path: string, data: unknown): Promise<T> => json<T>(await api.post(path, { data }), `POST ${path}`);
type Uuid = { uuid: string };
type Named = Uuid & { display: string };
type Results<T> = { results: T[] };

let names: string[] | undefined;
/** The logged-in user's names as the backend gives them (the person's, and the user's own). */
export async function userNames(): Promise<string[]> {
  if (names) return names;
  const api = await backend();
  const s = await get<{ user?: { display?: string; person?: { display?: string } } }>(api, 'session?v=custom:(user:(display,person:(display)))');
  names = [s.user?.person?.display, s.user?.display].filter((x): x is string => !!x);
  await api.dispose();
  if (names.length === 0) throw new Error('the session names no user');
  return names;
}
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Text holding the logged-in user's name (either of them). */
export async function theUser(): Promise<RegExp> {
  return new RegExp((await userNames()).map(escape).join('|'));
}

export interface Patient {
  uuid: string;
  name: string;
  identifier: string;
}
const made: Patient[] = [];
const letters = (n: number): string => Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

/**
 * A made-up patient for a chart scenario, made through the REST API: given name `Madeup`, family
 * name `Theatrecheck` and six random letters, female, born 2 May 1990, with a preferred OpenMRS ID
 * from idgen at the login location. Voided by `voidMadeUp`.
 */
export async function madeUpPatient(): Promise<Patient> {
  const api = await backend();
  const idType = (await get<Results<Named>>(api, 'patientidentifiertype?v=default')).results.find((x) => x.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')).results.find(
    (s) => s.identifierType.uuid === idType.uuid && s.retired !== true,
  );
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const location = (await get<Results<Named>>(api, `location?q=${encodeURIComponent(loginLocation)}&v=default`)).results.find((x) => x.display === loginLocation);
  if (!location) throw new Error(`no location "${loginLocation}"`);
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const given = 'Madeup';
  const family = `Theatrecheck${letters(6)}`;
  const patient = await post<Uuid>(api, 'patient', {
    person: { gender: 'F', birthdate: '1990-05-02', names: [{ givenName: given, familyName: family }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location: location.uuid, preferred: true }],
  });
  await api.dispose();
  const p = { uuid: patient.uuid, name: `${given} ${family}`, identifier };
  made.push(p);
  return p;
}

/** Voids the made-up patients (the module saves nothing to them; nothing else to void). */
export async function voidMadeUp(): Promise<void> {
  if (made.length === 0) return;
  const api = await backend();
  for (const p of made.splice(0)) await api.delete(`patient/${p.uuid}?reason=${encodeURIComponent('made-up, by a check')}`);
  await api.dispose();
}

// ---- Opening the pages ----

/** Logs in through O3's login screens, at the clinic. */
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

/** Fixes the browser's clock (Mon 21 Dec 2026 10:30 unless told), before anything loads, so the mock is made at that time. */
export async function fixClock(page: Page, at = LOAD): Promise<void> {
  await page.clock.setFixedTime(clinic(at));
}

/** Fixes the clock, logs in, and opens the theatre list fresh. */
export async function openList(page: Page, at = LOAD): Promise<void> {
  await fixClock(page, at);
  await logIn(page);
  await page.goto(`${siteUrl}${listPath}`);
  await settled(page, 'list');
}

/** The chart page's address for a patient. */
export const chartUrl = (p: Patient): string => `${siteUrl}patient/${p.uuid}/chart/${chartPath}`;

/** Fixes the clock, logs in, and opens the patient's "Theatre bookings" page fresh. */
export async function openChart(page: Page, p: Patient, at = LOAD): Promise<void> {
  await fixClock(page, at);
  await logIn(page);
  await page.goto(chartUrl(p));
  await settled(page, 'chart');
}

/** The page is drawn and has read the mock. */
export async function settled(page: Page, which: 'list' | 'chart'): Promise<void> {
  await expect(ts(page)).toBeVisible({ timeout: 60_000 });
  await expect(ts(page)).toHaveAttribute('data-page', which);
  await expect(ts(page)).toHaveAttribute('data-state', 'ready', { timeout: 30_000 });
}

/** "Theatre list" in O3's app menu, opened if it is closed. */
export async function appMenuLink(page: Page): Promise<Locator> {
  const link = page.getByRole('link', { name: 'Theatre list', exact: true }).or(page.getByRole('menuitem', { name: 'Theatre list', exact: true }));
  if (!(await link.first().isVisible())) await page.getByRole('button', { name: /app menu/i }).first().click();
  await expect(link.first()).toBeVisible();
  return link.first();
}

/** The chart's left menu, and its entry "Theatre bookings". */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });
export const chartEntry = (page: Page): Locator => leftMenu(page).getByRole('link', { name: 'Theatre bookings', exact: true });

/**
 * Rule 4: nothing is saved to the backend. From now on, every request to the backend's REST or
 * FHIR API that is not a GET (or HEAD, OPTIONS) is noted; the getter gives them. O3's own write of
 * the user's properties (`/ws/rest/v1/user/…`, its recently viewed patients) is not the module's,
 * and is left out.
 */
export function backendWrites(page: Page): () => string[] {
  const seen: string[] = [];
  page.on('request', (r) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(r.method())) return;
    if (/\/ws\/rest\/v1\/user\//.test(r.url())) return;
    if (/\/openmrs\/ws\//.test(r.url())) seen.push(`${r.method()} ${r.url()}`);
  });
  return () => [...seen];
}

// ---- The pages ----

export const ts = (page: Page): Locator => page.locator('[data-ts]');
export const band = (page: Page): Locator => ts(page).locator('[data-ts-mocked]');
export const resetButton = (page: Page): Locator => ts(page).locator('[data-ts-reset]');

export const dateInput = (page: Page): Locator => ts(page).locator('input[data-ts-date]');
export const prevDay = (page: Page): Locator => ts(page).locator('[data-ts-prev-day]');
export const nextDay = (page: Page): Locator => ts(page).locator('[data-ts-next-day]');
export const todayButton = (page: Page): Locator => ts(page).locator('[data-ts-today]');
export const notice = (page: Page): Locator => ts(page).locator('[data-ts-open-notice]');
export const noticeDate = (page: Page, ymd: string): Locator => notice(page).locator(`[data-ts-open-date="${ymd}"]`);
export const sections = (page: Page): Locator => ts(page).locator('section[data-ts-theatre]');
export const section = (page: Page, id: string): Locator => ts(page).locator(`section[data-ts-theatre="${id}"]`);
export const emptyLine = (scope: Locator): Locator => scope.locator('[data-ts-empty]');

export const rowsIn = (scope: Locator): Locator => scope.locator('tr[data-ts-booking]');
export const row = (page: Page, id: string): Locator => ts(page).locator(`tr[data-ts-booking][data-id="${id}"]`);

export const bookButton = (page: Page): Locator => ts(page).locator('[data-ts-book]');
export const patientTable = (page: Page, which: 'open' | 'closed'): Locator => ts(page).locator(`table[data-ts-patient-list="${which}"]`);

export type Offered = 'intoTheatre' | 'outOfTheatre' | 'postpone' | 'cancel' | 'rebook' | 'view';
export const ACTION: Record<Offered, string> = {
  intoTheatre: '[data-ts-into-theatre]',
  outOfTheatre: '[data-ts-out-of-theatre]',
  postpone: '[data-ts-postpone]',
  cancel: '[data-ts-cancel]',
  rebook: '[data-ts-rebook]',
  view: '[data-ts-view]',
};
export const actionIn = (scope: Locator, a: Offered): Locator => scope.locator(ACTION[a]);

/** The actions a row offers, in the order the page has them (A1). */
export async function expectActions(r: Locator, want: Offered[], what = ''): Promise<void> {
  await expect(r, what).toHaveCount(1);
  const all = Object.values(ACTION).join(', ');
  await expect
    .poll(
      () =>
        r.locator(all).evaluateAll((els, sel) => els.map((e) => Object.entries(sel).find(([, s]) => e.matches(s))?.[0] ?? '?'), ACTION),
      { message: `${what} offers ${want.join(', ')}` },
    )
    .toEqual(want);
}

/** The ids of the rows inside a scope, in the order shown. */
export async function expectIds(scope: Locator, ids: string[], what = ''): Promise<void> {
  await expect.poll(() => rowsIn(scope).evaluateAll((rs) => rs.map((r) => r.getAttribute('data-id'))), { message: what }).toEqual(ids);
}

/** Each attribute of an element, as the spec names it (`data-` is added). */
export async function expectAttrs(l: Locator, attrs: Record<string, string>, what = ''): Promise<void> {
  await expect(l, what).toHaveCount(1);
  for (const [k, v] of Object.entries(attrs)) await expect(l, `${what} data-${k}`).toHaveAttribute(`data-${k}`, v);
}

/** Shows a day through the date field. */
export async function showDay(page: Page, ymd: string): Promise<void> {
  await dateInput(page).fill(ymd);
  await dateInput(page).dispatchEvent('change');
  await expectDay(page, ymd);
}
/** The day shown: the date field reads it, and every row shown is dated so. */
export async function expectDay(page: Page, ymd: string): Promise<void> {
  await expect(dateInput(page)).toHaveValue(ymd);
  await expect(ts(page).locator(`tr[data-ts-booking]:not([data-date="${ymd}"])`), `only rows of ${ymd}`).toHaveCount(0);
}

// ---- The side panel ----

export type PanelKind = 'book' | 'rebook' | 'intoTheatre' | 'outOfTheatre' | 'postpone' | 'cancel' | 'view';
export const panel = (page: Page, k?: PanelKind): Locator => ts(page).locator(k ? `[data-ts-panel="${k}"]` : '[data-ts-panel]');
export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-ts-field="${name}"]`);
export const fieldError = (scope: Locator, name: string): Locator => scope.locator(`[data-ts-field-error="${name}"]`);
export const anyFieldError = (scope: Locator): Locator => scope.locator('[data-ts-field-error]');
export const viewField = (scope: Locator, name: string): Locator => scope.locator(`[data-ts-view-field="${name}"]`);
export const conflicts = (scope: Locator): Locator => scope.locator('[data-ts-conflict]');
export const endsAt = (scope: Locator): Locator => scope.locator('[data-ts-ends-at]');
export const saveButton = (scope: Locator): Locator => scope.locator('[data-ts-save]');
export const closeButton = (scope: Locator): Locator => scope.locator('[data-ts-close]');
export const refused = (page: Page): Locator => ts(page).locator('[data-ts-refused]');

/** Opens a side panel from a row's action, and gives it. */
export async function openPanel(page: Page, id: string, action: Exclude<PanelKind, 'book'>): Promise<Locator> {
  await actionIn(row(page, id), action).click();
  const p = panel(page, action);
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('data-id', id);
  return p;
}

/** Opens "Book theatre" on the chart page. */
export async function openBook(page: Page): Promise<Locator> {
  await bookButton(page).click();
  const p = panel(page, 'book');
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('data-id', '');
  return p;
}

/** Saves a panel: Save is on, the panel closes, the page is ready. */
export async function save(page: Page, p: Locator): Promise<void> {
  await expect(saveButton(p)).toBeEnabled();
  await saveButton(p).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(refused(page)).toHaveCount(0);
  await expect(ts(page)).toHaveAttribute('data-state', 'ready');
}

/** The input inside a field (the attribute may be on the input or on what holds it). */
export async function inputOf(f: Locator): Promise<Locator> {
  const tag = await f.first().evaluate((e) => e.tagName);
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) ? f.first() : f.locator('input, select, textarea').first();
}

/** Types into a text, date, time or date-time field, replacing what is there, and leaves it. */
export async function typeInto(f: Locator, text: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill(text);
  await input.dispatchEvent('change');
  await input.press('Tab');
}

/** Chooses a radio button of a fieldset by its value (its label clicked when it has one). */
export async function pick(f: Locator, value: string): Promise<void> {
  const input = f.locator(`input[value="${value}"]`);
  await expect(input).toHaveCount(1);
  const id = await input.getAttribute('id');
  const label = id ? f.locator(`label[for="${id}"]`) : null;
  if (label && (await label.count()) > 0) await label.first().click();
  else await input.check({ force: true });
  await expect(input).toBeChecked();
}

/** Chooses an option of a list (a `select`) by its value. */
export async function choose(f: Locator, value: string): Promise<void> {
  await (await inputOf(f)).selectOption({ value });
}

/** Ticks or unticks a checkbox field. */
export async function tick(f: Locator, on = true): Promise<void> {
  const input = await inputOf(f);
  const id = await input.getAttribute('id');
  const label = id ? f.page().locator(`label[for="${id}"]`) : null;
  if ((await input.isChecked()) !== on) {
    if (label && (await label.count()) > 0 && (await label.first().isVisible())) await label.first().click();
    else await input.setChecked(on, { force: true });
  }
  await expect(input).toBeChecked({ checked: on });
}

/** What a field's input holds. */
export const valueOf = async (f: Locator): Promise<string> => (await inputOf(f)).inputValue();

export interface BookingValues {
  procedure?: string;
  priority?: 'elective' | 'emergency';
  date?: string;
  theatre?: string;
  start?: string;
  duration?: string;
  surgeon?: string;
  anaesthesia?: string;
  note?: string;
}
/** Fills the booking form's fields given, in the form's order. */
export async function fillBooking(p: Locator, v: BookingValues): Promise<void> {
  if (v.procedure !== undefined) await choose(field(p, 'procedure'), v.procedure);
  if (v.priority !== undefined) await pick(field(p, 'priority'), v.priority);
  if (v.date !== undefined) await typeInto(field(p, 'date'), v.date);
  if (v.theatre !== undefined) await choose(field(p, 'theatre'), v.theatre);
  if (v.start !== undefined) await typeInto(field(p, 'start'), v.start);
  if (v.duration !== undefined) await typeInto(field(p, 'duration'), v.duration);
  if (v.surgeon !== undefined) await choose(field(p, 'surgeon'), v.surgeon);
  if (v.anaesthesia !== undefined) await choose(field(p, 'anaesthesia'), v.anaesthesia);
  if (v.note !== undefined) await typeInto(field(p, 'note'), v.note);
}
/** Scenario 17's booking, but for its start: hernia repair, Elective, 22 Dec 2026, Theatre 1, 60, Surgeon Mock A, Spinal. */
export const s17 = (start: string): BookingValues => ({
  procedure: PROC.hernia,
  priority: 'elective',
  date: '2026-12-22',
  theatre: 'T1',
  start,
  duration: '60',
  surgeon: SURGEON.A,
  anaesthesia: ANAES.spinal,
});

/** A field refused for a reason, and Save off. */
export async function expectRefused(p: Locator, name: string, reason: string): Promise<void> {
  await expect(p.locator(`[data-ts-field-error="${name}"][data-reason="${reason}"]`), `${name} refused as ${reason}`).toHaveCount(1);
  await expect(p.locator(`[data-ts-field-error="${name}"][data-reason="${reason}"]`)).toBeVisible();
  await expect(saveButton(p), 'Save is off').toBeDisabled();
}
/** No refusal at any field, no overlap, Save on. */
export async function expectAccepted(p: Locator): Promise<void> {
  await expect(anyFieldError(p), 'no refusal').toHaveCount(0);
  await expect(conflicts(p), 'no overlap').toHaveCount(0);
  await expect(saveButton(p), 'Save is on').toBeEnabled();
}
/** The overlaps the form shows, in order, as `[reason, with]`. */
export async function expectConflicts(p: Locator, want: [string, string][]): Promise<void> {
  await expect
    .poll(() => conflicts(p).evaluateAll((cs) => cs.map((c) => [c.getAttribute('data-reason'), c.getAttribute('data-with')])))
    .toEqual(want);
}

// ---- Words ----

/** A text as a pattern that allows any spacing between its words, and either apostrophe. */
export function loosely(text: string): RegExp {
  return new RegExp(
    text
      .split(/\s+/)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]"))
      .join('\\s*'),
  );
}

/** The band's words on the theatre list (item 1), sentence by sentence. */
export const listBand = [
  'Mocked data.',
  "This site's backend has no theatre scheduling.",
  'Every booking on this page is made up or was made in this browser tab, and is kept only in this tab.',
  "Nothing is saved to any patient's record.",
];
/** The band's words on the chart page (item 13), sentence by sentence. */
export const chartBand = ['Mocked data.', 'Bookings are kept only in this browser tab.', "Nothing is saved to this patient's record."];

/** The band is there with its words and its button. */
export async function expectBand(page: Page, which: 'list' | 'chart'): Promise<void> {
  await expect(band(page)).toHaveCount(1);
  await expect(band(page)).toBeVisible();
  for (const s of which === 'list' ? listBand : chartBand) await expect(band(page)).toContainText(loosely(s));
  await expect(resetButton(page)).toBeVisible();
  await expect(resetButton(page)).toContainText(loosely('Reset mocked list'));
}

// ---- The starting list at load, as the rows' attributes must show it ----

/** id: date, theatre, start, end, duration, status, priority, patient key. */
export const SEED_ROWS: Record<string, [string, string, string, string, string, string, string, string]> = {
  'TB-01': ['2026-12-21', 'T1', '08:00', '09:30', '90', 'done', 'elective', 'MOCK-2001'],
  'TB-02': ['2026-12-21', 'T1', '09:30', '10:30', '60', 'inTheatre', 'emergency', 'MOCK-2002'],
  'TB-03': ['2026-12-21', 'T1', '11:00', '13:00', '120', 'booked', 'elective', 'MOCK-2003'],
  'TB-04': ['2026-12-21', 'T1', '14:00', '15:30', '90', 'booked', 'elective', 'MOCK-2004'],
  'TB-05': ['2026-12-21', 'T2', '06:40', '07:30', '50', 'done', 'emergency', 'MOCK-2005'],
  'TB-06': ['2026-12-21', 'T2', '09:00', '09:45', '45', 'booked', 'elective', 'MOCK-2006'],
  'TB-07': ['2026-12-21', 'T2', '10:00', '11:00', '60', 'postponed', 'elective', 'MOCK-2007'],
  'TB-08': ['2026-12-21', 'T2', '13:00', '14:00', '60', 'cancelled', 'elective', 'MOCK-2008'],
  'TB-09': ['2026-12-21', 'MT', '10:45', '11:15', '30', 'booked', 'elective', 'MOCK-2009'],
  'TB-10': ['2026-12-22', 'T1', '08:00', '09:00', '60', 'booked', 'elective', 'MOCK-2010'],
  'TB-11': ['2026-12-22', 'T1', '09:00', '10:30', '90', 'booked', 'elective', 'MOCK-2011'],
  'TB-12': ['2026-12-18', 'T2', '14:00', '15:00', '60', 'booked', 'elective', 'MOCK-2012'],
};
/** What each row of the starting list has recorded: in, out, stopped, reason. */
export const SEED_RECORDED: Record<string, [string, string, string, string]> = {
  'TB-01': ['2026-12-21T08:05', '2026-12-21T09:20', '', ''],
  'TB-02': ['2026-12-21T09:25', '', '', ''],
  'TB-05': ['2026-12-21T06:45', '2026-12-21T07:35', '', ''],
  'TB-07': ['', '', '2026-12-21T08:40', REASON.supplies],
  'TB-08': ['', '', '2026-12-21T09:50', REASON.declined],
};

/** A row of the starting list shows its attributes as the spec's table gives them. */
export async function expectSeedRow(page: Page, id: string): Promise<void> {
  const [date, theatre, start, end, duration, status, priority, key] = SEED_ROWS[id]!;
  const [inAt, outAt, stoppedAt, reason] = SEED_RECORDED[id] ?? ['', '', '', ''];
  await expectAttrs(
    row(page, id),
    {
      id,
      date,
      theatre,
      start,
      end,
      duration,
      status,
      priority,
      'patient-key': key,
      'in-at': inAt,
      'out-at': outAt,
      'stopped-at': stoppedAt,
      reason,
      'rebooked-as': '',
      'rebooked-from': '',
    },
    id,
  );
}
