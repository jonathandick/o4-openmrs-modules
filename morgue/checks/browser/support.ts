// What the browser scenarios share: the site, the login, the clock, the module's settings and how a
// scenario changes one, the made-up chart patients and their deaths, the logged-in user's name, and
// the steps on the two pages. Every name used on the page is from "The interface a checks session
// needs" of the spec, except those listed in ../README.md ("Shapes the checks fix"). Laid out as the
// theatre scheduling module's checks are; nothing is imported across modules.
//
// Every body is the module's own mock, kept in the browser tab's sessionStorage; each test has a
// fresh browser context, so the mock is made afresh at the fixed clock. The backend is reached here
// to read the logged-in user's name and to make (and void) the made-up patient a chart scenario
// opens, and to record or unrecord that patient's death. Never a public demo server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['MG_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['O4_BACKEND_URL'] ?? process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['O4_BACKEND_USER'] ?? process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['O4_BACKEND_PASSWORD'] ?? process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/morgue';
export const loginLocation = 'Outpatient Clinic';
export const listPath = 'mortuary';
export const chartPath = 'mortuary';

// ---- The clock ----

/** The browser's zone in the spec's scenarios: UTC, so the backend's death times read as written. */
export const timezoneId = 'UTC';

/** "Now" of the spec's scenarios, and the mock's load: Monday 21 Dec 2026, 10:30 on the clinic's clock. */
export const LOAD = '2026-12-21T10:30';
export const TODAY = '2026-12-21';

/** A clinic time (`YYYY-MM-DDTHH:MM`, UTC here) as a moment. */
export const clinic = (t: string): Date => new Date(`${t}:00.000Z`);

// ---- The module's settings ----

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

export const PLACE = {
  hospital: ciel(1589),
  broughtInDead: ciel(142934),
  home: ciel(1536),
  enRoute: ciel(1601),
  other: ciel(5622),
  unknown: ciel(1067),
};
export const REL = {
  spouse: ciel(5617),
  parent: ciel(1527),
  child: ciel(1528),
  sibling: ciel(972),
  grandparent: ciel(973),
  grandchild: ciel(1529),
  otherFamily: ciel(5620),
  friend: ciel(5618),
  other: ciel(5622),
};

export interface Settings {
  compartments: { id: string; name: string; capacity: number }[];
  placesOfDeath: { id: string; label: string }[];
  relationships: { id: string; label: string }[];
  otherRelationship: string;
  requireBurialPermit: boolean;
}
export const defaultSettings: Settings = {
  compartments: [1, 2, 3, 4].map((n) => ({ id: `MC-0${String(n)}`, name: `Compartment ${String(n)}`, capacity: 3 })),
  placesOfDeath: [
    { id: PLACE.hospital, label: 'In this hospital' },
    { id: PLACE.broughtInDead, label: 'Brought in dead' },
    { id: PLACE.home, label: 'Home' },
    { id: PLACE.enRoute, label: 'En route to a health facility' },
    { id: PLACE.other, label: 'Other' },
    { id: PLACE.unknown, label: 'Unknown' },
  ],
  relationships: [
    { id: REL.spouse, label: 'Partner or spouse' },
    { id: REL.parent, label: 'Parent' },
    { id: REL.child, label: 'Child' },
    { id: REL.sibling, label: 'Sibling' },
    { id: REL.grandparent, label: 'Grandparent' },
    { id: REL.grandchild, label: 'Grandchild' },
    { id: REL.otherFamily, label: 'Other family member' },
    { id: REL.friend, label: 'Friend' },
    { id: REL.other, label: 'Other' },
  ],
  otherRelationship: REL.other,
  requireBurialPermit: true,
};

/** MG_SETTINGS, else the module's own `test-backend/site-settings.json`, found from the folder run in, upwards. */
function settingsFile(): string | null {
  if (process.env['MG_SETTINGS']) return process.env['MG_SETTINGS'];
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    for (const f of [join(dir, 'morgue', 'test-backend', 'site-settings.json'), join(dir, 'test-backend', 'site-settings.json')]) {
      if (f.includes('morgue') && existsSync(f)) return f;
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

// ---- The backend: the logged-in user's name, the made-up chart patients and their deaths ----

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
 * name `Morguecheck` and six random letters, female, born 2 May 1990, with a preferred OpenMRS ID
 * from idgen at the login location. Not recorded as deceased. Voided by `voidMadeUp`.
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
  const family = `Morguecheck${letters(6)}`;
  const patient = await post<Uuid>(api, 'patient', {
    person: { gender: 'F', birthdate: '1990-05-02', names: [{ givenName: given, familyName: family }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location: location.uuid, preferred: true }],
  });
  await api.dispose();
  const p = { uuid: patient.uuid, name: `${given} ${family}`, identifier };
  made.push(p);
  return p;
}

/** The non-coded cause the spec's chart scenarios record. */
export const MADE_UP_CAUSE = 'Made-up cause for a check';
/** A coded cause the spec's tries found kept by the test backend (CIEL 142917). */
export const CODED_CAUSE = ciel(142917);

/**
 * Records the patient as deceased through REST (`POST /person/<uuid>`): `dead: true`, the death
 * date given in UTC (`YYYY-MM-DDTHH:MM`) or none, and the cause: the spec's non-coded cause unless a
 * coded one (a concept's uuid) is given.
 */
export async function recordDeath(p: Patient, deathAt: string | null, coded?: string): Promise<void> {
  const api = await backend();
  const data: Record<string, unknown> = { dead: true };
  if (deathAt) data['deathDate'] = `${deathAt}:00.000+0000`;
  if (coded) data['causeOfDeath'] = coded;
  else data['causeOfDeathNonCoded'] = MADE_UP_CAUSE;
  await post(api, `person/${p.uuid}`, data);
  await api.dispose();
}
/** Sets the patient back to not dead through REST (scenario 21). */
export async function unrecordDeath(p: Patient): Promise<void> {
  const api = await backend();
  await post(api, `person/${p.uuid}`, { dead: false, deathDate: null });
  await api.dispose();
}
/** A concept's name as the backend displays it. */
export async function conceptName(uuid: string): Promise<string> {
  const api = await backend();
  const c = await get<{ display?: string }>(api, `concept/${uuid}?v=custom:(display)`);
  await api.dispose();
  if (!c.display) throw new Error(`concept ${uuid} has no name`);
  return c.display;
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

/** Fixes the clock, logs in, and opens the mortuary page fresh. */
export async function openList(page: Page, at = LOAD): Promise<void> {
  await fixClock(page, at);
  await logIn(page);
  await page.goto(`${siteUrl}${listPath}`);
  await settled(page, 'list');
}

/** The chart page's address for a patient. */
export const chartUrl = (p: Patient): string => `${siteUrl}patient/${p.uuid}/chart/${chartPath}`;

/** Fixes the clock, logs in, and opens the patient's "Mortuary" page fresh. */
export async function openChart(page: Page, p: Patient, state: 'ready' | 'error' = 'ready', at = LOAD): Promise<void> {
  await fixClock(page, at);
  await logIn(page);
  await page.goto(chartUrl(p));
  await settled(page, 'chart', state);
}

/** The page is drawn and has read the mock (and, on the chart, the death). */
export async function settled(page: Page, which: 'list' | 'chart', state: 'ready' | 'error' = 'ready'): Promise<void> {
  await expect(mg(page)).toBeVisible({ timeout: 60_000 });
  await expect(mg(page)).toHaveAttribute('data-page', which);
  await expect(mg(page)).toHaveAttribute('data-state', state, { timeout: 30_000 });
}

/**
 * "Mortuary" in O3's app menu, opened if it is closed. The chart's left menu has a link of the same
 * words: the app menu's is the one whose address is not a chart's (no `/chart/` in its `href`).
 */
export async function appMenuLink(page: Page): Promise<Locator> {
  const notChart = page.locator(':not([href*="/chart/"])');
  const link = page
    .getByRole('link', { name: 'Mortuary', exact: true })
    .or(page.getByRole('menuitem', { name: 'Mortuary', exact: true }))
    .and(notChart);
  if (!(await link.first().isVisible())) await page.getByRole('button', { name: /app menu/i }).first().click();
  await expect(link.first()).toBeVisible();
  return link.first();
}

/** The chart's left menu, and its entry "Mortuary". */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });
export const chartEntry = (page: Page): Locator => leftMenu(page).getByRole('link', { name: 'Mortuary', exact: true });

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

/**
 * Scenario 20: the backend's answer to the module's read of the person's death fails (HTTP 500). A
 * GET to `/ws/rest/v1/person/<uuid>` whose address (decoded) asks for `dead`; nothing else.
 */
export async function failDeathRead(page: Page, p: Patient): Promise<() => number> {
  let n = 0;
  await page.route(
    (url) => url.pathname.endsWith(`/ws/rest/v1/person/${p.uuid}`) && decodeURIComponent(url.search).includes('dead'),
    async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      n += 1;
      await route.fulfill({ status: 500, contentType: 'application/json', json: { error: { message: 'Made-up failure, by a check.' } } });
    },
  );
  return () => n;
}

// ---- The pages ----

export const mg = (page: Page): Locator => page.locator('[data-mg]');
export const band = (page: Page): Locator => mg(page).locator('[data-mg-mocked]');
export const resetButton = (page: Page): Locator => mg(page).locator('[data-mg-reset]');

export type Tab = 'awaiting' | 'admitted' | 'released';
export const total = (page: Page, k: 'awaiting' | 'held' | 'free' | 'places' | 'released7'): Locator => mg(page).locator(`[data-mg-total="${k}"]`);
export const compartments = (page: Page): Locator => mg(page).locator('[data-mg-compartment]');
export const compartment = (page: Page, id: string): Locator => mg(page).locator(`[data-mg-compartment="${id}"]`);
export const tab = (page: Page, k: Tab): Locator => mg(page).locator(`[data-mg-tab="${k}"]`);
export const listTable = (page: Page, k: Tab | 'patient'): Locator => mg(page).locator(`table[data-mg-list="${k}"]`);
export const emptyLine = (page: Page, k: Tab): Locator => mg(page).locator(`[data-mg-empty="${k}"]`);

export const rowsIn = (scope: Locator): Locator => scope.locator('tr[data-mg-body]');
export const row = (page: Page, id: string): Locator => mg(page).locator(`tr[data-mg-body][data-id="${id}"]`);

/** Shows a tab of the mortuary page: it is selected and its table (or its empty line) is there. */
export async function showTab(page: Page, k: Tab): Promise<void> {
  if ((await tab(page, k).getAttribute('aria-selected')) !== 'true') await tab(page, k).click();
  await expect(tab(page, k)).toHaveAttribute('aria-selected', 'true');
  await expect(listTable(page, k).or(emptyLine(page, k)).first()).toBeVisible();
}

/** The totals, as `data-value`s. */
export async function expectTotals(page: Page, want: { awaiting: number; held: number; free: number; places: number; released7: number }): Promise<void> {
  for (const [k, v] of Object.entries(want)) await expect(total(page, k as 'held'), `total ${k}`).toHaveAttribute('data-value', String(v));
}
/** The tabs' counts. */
export async function expectTabCounts(page: Page, awaiting: number, admitted: number, released: number): Promise<void> {
  await expect(tab(page, 'awaiting')).toHaveAttribute('data-count', String(awaiting));
  await expect(tab(page, 'admitted')).toHaveAttribute('data-count', String(admitted));
  await expect(tab(page, 'released')).toHaveAttribute('data-count', String(released));
}

export type Offered = 'admit' | 'release' | 'view';
export const ACTION: Record<Offered, string> = { admit: '[data-mg-admit]', release: '[data-mg-release]', view: '[data-mg-view]' };
export const actionIn = (scope: Locator, a: Offered): Locator => scope.locator(ACTION[a]);

/** The actions a row offers, in the order the page has them (A1). */
export async function expectActions(r: Locator, want: Offered[], what = ''): Promise<void> {
  await expect(r, what).toHaveCount(1);
  const all = Object.values(ACTION).join(', ');
  await expect
    .poll(() => r.locator(all).evaluateAll((els, sel) => els.map((e) => Object.entries(sel).find(([, s]) => e.matches(s))?.[0] ?? '?'), ACTION), {
      message: `${what} offers ${want.join(', ')}`,
    })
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

// ---- The chart page ----

export const deathPart = (page: Page): Locator => mg(page).locator('[data-mg-death]');
export const chartState = (page: Page): Locator => mg(page).locator('[data-mg-chart-state]');
export const mismatch = (page: Page): Locator => mg(page).locator('[data-mg-death-mismatch]');
export const chartError = (page: Page): Locator => mg(page).locator('[data-mg-chart-error]');
/**
 * The chart's own buttons. The chart's row has no action of its own and the chart opens no View
 * panel, so on the chart page each of these is the chart's button.
 */
export const admitToMortuary = (page: Page): Locator => mg(page).locator('[data-mg-admit-to-mortuary]');
export const chartRelease = (page: Page): Locator => mg(page).locator('[data-mg-release]');
export const chartAdmit = (page: Page): Locator => mg(page).locator('[data-mg-admit]');

/** Nothing offered on the chart: no "Admit to mortuary", no "Release body", no admit. */
export async function expectNothingOffered(page: Page): Promise<void> {
  await expect(admitToMortuary(page), 'no "Admit to mortuary"').toHaveCount(0);
  await expect(chartRelease(page), 'no "Release body"').toHaveCount(0);
  await expect(chartAdmit(page), 'no admit').toHaveCount(0);
}

// ---- The side panel ----

export type PanelKind = 'admit' | 'release' | 'view';
export const panel = (page: Page, k?: PanelKind): Locator => mg(page).locator(k ? `[data-mg-panel="${k}"]` : '[data-mg-panel]');
export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-mg-field="${name}"]`);
export const fieldError = (scope: Locator, name: string): Locator => scope.locator(`[data-mg-field-error="${name}"]`);
export const anyFieldError = (scope: Locator): Locator => scope.locator('[data-mg-field-error]');
export const viewField = (scope: Locator, name: string): Locator => scope.locator(`[data-mg-view-field="${name}"]`);
export const saveButton = (scope: Locator): Locator => scope.locator('[data-mg-save]');
export const closeButton = (scope: Locator): Locator => scope.locator('[data-mg-close]');
export const refused = (page: Page): Locator => mg(page).locator('[data-mg-refused]');

/** Opens a side panel from a row's action, and gives it. */
export async function openPanel(page: Page, id: string, action: PanelKind): Promise<Locator> {
  await actionIn(row(page, id), action).click();
  const p = panel(page, action);
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('data-id', id);
  return p;
}

/** Opens a side panel from one of the chart's own buttons, and gives it. */
export async function openFromChart(page: Page, which: 'admitToMortuary' | 'release', id: string): Promise<Locator> {
  await (which === 'admitToMortuary' ? admitToMortuary(page) : chartRelease(page)).click();
  const p = panel(page, which === 'admitToMortuary' ? 'admit' : 'release');
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('data-id', id);
  return p;
}

/** Saves a panel: Save is on, the panel closes, the page is ready. */
export async function save(page: Page, p: Locator): Promise<void> {
  await expect(saveButton(p)).toBeEnabled();
  await saveButton(p).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(refused(page)).toHaveCount(0);
  await expect(mg(page)).toHaveAttribute('data-state', 'ready');
}

/** The input inside a field (the attribute may be on the input or on what holds it). */
export async function inputOf(f: Locator): Promise<Locator> {
  const tag = await f.first().evaluate((e) => e.tagName);
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) ? f.first() : f.locator('input, select, textarea').first();
}

/** Types into a text or date-time field, replacing what is there, and leaves it. */
export async function typeInto(f: Locator, text: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill(text);
  await input.dispatchEvent('change');
  await input.press('Tab');
}

/** The radio button of a fieldset with a value. */
export const radio = (f: Locator, value: string): Locator => f.locator(`input[type="radio"][value="${value}"]`);

/** Chooses a radio button of a fieldset by its value (its label clicked when it has one). */
export async function pick(f: Locator, value: string): Promise<void> {
  const input = radio(f, value);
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
/** The option values of a list, the empty first one left out. */
export const optionValues = async (f: Locator): Promise<string[]> =>
  (await inputOf(f)).locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter((v) => v !== ''));

export interface AdmitValues {
  compartment?: string;
  admittedAt?: string;
  tag?: string;
  place?: string;
  police?: boolean;
  reference?: string;
  note?: string;
}
/** Fills the admit panel's fields given, in the panel's order. */
export async function fillAdmit(p: Locator, v: AdmitValues): Promise<void> {
  if (v.compartment !== undefined) await pick(field(p, 'compartment'), v.compartment);
  if (v.admittedAt !== undefined) await typeInto(field(p, 'admittedAt'), v.admittedAt);
  if (v.tag !== undefined) await typeInto(field(p, 'tagNumber'), v.tag);
  if (v.place !== undefined) await choose(field(p, 'placeOfDeath'), v.place);
  if (v.police !== undefined) await tick(field(p, 'policeCase'), v.police);
  if (v.reference !== undefined) await typeInto(field(p, 'policeReference'), v.reference);
  if (v.note !== undefined) await typeInto(field(p, 'note'), v.note);
}

export interface ReleaseValues {
  releasedAt?: string;
  name?: string;
  relationship?: string;
  other?: string;
  idNumber?: string;
  phone?: string;
  permit?: string;
  cleared?: boolean;
  note?: string;
}
/** Fills the release panel's fields given, in the panel's order. */
export async function fillRelease(p: Locator, v: ReleaseValues): Promise<void> {
  if (v.releasedAt !== undefined) await typeInto(field(p, 'releasedAt'), v.releasedAt);
  if (v.name !== undefined) await typeInto(field(p, 'collectorName'), v.name);
  if (v.relationship !== undefined) await choose(field(p, 'relationship'), v.relationship);
  if (v.other !== undefined) await typeInto(field(p, 'relationshipOther'), v.other);
  if (v.idNumber !== undefined) await typeInto(field(p, 'idNumber'), v.idNumber);
  if (v.phone !== undefined) await typeInto(field(p, 'phone'), v.phone);
  if (v.permit !== undefined) await typeInto(field(p, 'permitNumber'), v.permit);
  if (v.cleared !== undefined) await tick(field(p, 'policeCleared'), v.cleared);
  if (v.note !== undefined) await typeInto(field(p, 'note'), v.note);
}

/** A field refused for a reason (and with a body, for `duplicate`), and Save off. */
export async function expectRefused(p: Locator, name: string, reason: string, withId?: string): Promise<void> {
  const e = p.locator(`[data-mg-field-error="${name}"][data-reason="${reason}"]`);
  await expect(e, `${name} refused as ${reason}`).toHaveCount(1);
  await expect(e).toBeVisible();
  if (withId !== undefined) await expect(e).toHaveAttribute('data-with', withId);
  await expect(saveButton(p), 'Save is off').toBeDisabled();
}
/** A field not refused. */
export async function expectNotRefused(p: Locator, name: string): Promise<void> {
  await expect(fieldError(p, name), `${name} not refused`).toHaveCount(0);
}
/** No refusal at any field, Save on. */
export async function expectAccepted(p: Locator): Promise<void> {
  await expect(anyFieldError(p), 'no refusal').toHaveCount(0);
  await expect(saveButton(p), 'Save is on').toBeEnabled();
}

// ---- Words ----

/** A text as a pattern that allows any spacing between its words, and either apostrophe. */
export function loosely(text: string, flags = ''): RegExp {
  return new RegExp(
    text
      .split(/\s+/)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]"))
      .join('\\s*'),
    flags,
  );
}

/** The band's words on the mortuary page (item 1), sentence by sentence. */
export const listBand = [
  'Mocked data.',
  "This site's backend has no mortuary records.",
  'Every body on this page is made up or was admitted in this browser tab, and is kept only in this tab.',
  "Nothing is saved to any patient's record.",
];
/** The band's words on the chart page (item 12), sentence by sentence. */
export const chartBand = [
  'Mocked data.',
  'Mortuary records are kept only in this browser tab.',
  "Nothing is saved to this patient's record.",
  "The death shown is read from the patient's record.",
];

/** The band is there with its words and its button. */
export async function expectBand(page: Page, which: 'list' | 'chart'): Promise<void> {
  await expect(band(page)).toHaveCount(1);
  await expect(band(page)).toBeVisible();
  for (const s of which === 'list' ? listBand : chartBand) await expect(band(page)).toContainText(loosely(s));
  await expect(resetButton(page)).toBeVisible();
  await expect(resetButton(page)).toContainText(loosely('Reset mocked list'));
}

// ---- The starting list at load, as the rows' attributes must show it ----

const { hospital: H, broughtInDead: B, home: Hm } = PLACE;
/**
 * id: status, patient key, death at, place, notified at, admitted at, released at, compartment,
 * tag, police, days, band, waited minutes, collector.
 */
export const SEED_ROWS: Record<string, [Tab, string, string, string, string, string, string, string, string, string, string, string, string, string]> = {
  'MB-01': ['awaiting', 'MOCK-3001', '2026-12-21T06:50', H, '2026-12-21T07:10', '', '', '', '', 'false', '', '', '200', ''],
  'MB-02': ['awaiting', 'MOCK-3002', '2026-12-21T09:40', B, '2026-12-21T09:55', '', '', '', '', 'false', '', '', '35', ''],
  'MB-03': ['admitted', 'MOCK-3003', '2026-12-20T20:30', H, '2026-12-20T20:45', '2026-12-20T22:15', '', 'MC-01', 'T-1203', 'false', '2', 'short', '', ''],
  'MB-04': ['admitted', 'MOCK-3004', '2026-12-19T11:05', H, '2026-12-19T11:20', '2026-12-19T12:40', '', 'MC-01', 'T-1198', 'false', '3', 'short', '', ''],
  'MB-05': ['admitted', 'MOCK-3005', '2026-12-16T03:20', H, '2026-12-16T03:40', '2026-12-16T05:00', '', 'MC-02', 'T-1187', 'false', '6', 'medium', '', ''],
  'MB-06': ['admitted', 'MOCK-3006', '2026-12-12T23:10', B, '2026-12-12T23:30', '2026-12-13T00:30', '', 'MC-03', 'T-1160', 'true', '9', 'long', '', ''],
  'MB-07': ['admitted', 'MOCK-3007', '2026-12-18T16:00', Hm, '2026-12-18T17:30', '2026-12-18T18:20', '', 'MC-02', 'T-1195', 'false', '4', 'medium', '', ''],
  'MB-08': ['admitted', 'MOCK-3008', '2026-12-20T02:15', H, '2026-12-20T02:30', '2026-12-20T04:00', '', 'MC-04', 'T-1200', 'false', '2', 'short', '', ''],
  'MB-09': ['admitted', 'MOCK-3009', '2026-12-20T13:30', H, '2026-12-20T13:50', '2026-12-20T15:00', '', 'MC-04', 'T-1201', 'false', '2', 'short', '', ''],
  'MB-10': ['admitted', 'MOCK-3010', '2026-12-21T01:40', H, '2026-12-21T01:55', '2026-12-21T03:10', '', 'MC-04', 'T-1202', 'false', '1', 'short', '', ''],
  'MB-11': ['released', 'MOCK-3011', '2026-12-17T08:00', H, '2026-12-17T08:15', '2026-12-17T09:30', '2026-12-20T14:00', 'MC-03', 'T-1190', 'false', '4', '', '', 'Mwajuma Mockrelative'],
  'MB-12': ['released', 'MOCK-3012', '2026-12-09T19:00', Hm, '2026-12-09T20:00', '2026-12-09T21:00', '2026-12-13T10:00', 'MC-01', 'T-1150', 'true', '5', '', '', 'Esther Mockrelative'],
};

/** A row of the starting list shows its attributes as the spec's table gives them (its tab shown first). */
export async function expectSeedRow(page: Page, id: string): Promise<void> {
  const [status, key, deathAt, place, notifiedAt, admittedAt, releasedAt, comp, tag, police, days, bandName, waited, collector] = SEED_ROWS[id]!;
  await showTab(page, status);
  await expectAttrs(
    row(page, id),
    {
      id,
      status,
      'patient-key': key,
      'death-at': deathAt,
      place,
      'notified-at': notifiedAt,
      'admitted-at': admittedAt,
      'released-at': releasedAt,
      compartment: comp,
      tag,
      police,
      days,
      band: bandName,
      'waited-minutes': waited,
      collector,
    },
    id,
  );
}
