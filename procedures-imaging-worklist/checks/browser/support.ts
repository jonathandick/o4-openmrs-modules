// What the browser scenarios share: the site, the login, the clock, the module's settings, and the
// steps on the page. Every name used on the page is from "The interface a checks session needs"
// of the spec, except those listed in ../README.md ("Shapes the checks fix"). Laid out as the HIV
// testing checks are; nothing is imported across modules.
//
// Every order is the module's own mock, built afresh on each page load from the browser's clock,
// so these checks make nothing in the backend. The backend is reached here once, to read the
// logged-in user's name. Never a public demo server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['PIW_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/procedures-imaging-worklist';
export const loginLocation = 'Outpatient Clinic';
export const pagePath = 'procedures-imaging';

// ---- The clock ----

// The browser's zone, the clinic's clock. Not UTC, so a time shown in UTC by mistake is caught.
// No summer time.
export const timezoneId = 'Africa/Nairobi';
const offset = '+03:00';

/** "Load" of the spec's scenarios and mockups: Friday 18 Dec 2026, 10:30 on the clinic's clock. */
export const load = '2026-12-18T10:30';

/** A clinic time (`YYYY-MM-DDTHH:MM`) as a moment. */
export const clinic = (t: string): Date => new Date(`${t}:00.000${offset}`);

// ---- The module's settings ----

/** The module's settings as the spec gives them, with the defaults of its settings table. */
export interface Settings {
  statWaitMinutes: number;
  routineWaitHours: number;
  notDoneReasons: { id: string; label: string }[];
  otherReason: string;
}

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

export const defaultSettings: Settings = {
  statWaitMinutes: 60,
  routineWaitHours: 24,
  notDoneReasons: [
    { id: ciel(165179), label: 'Equipment failure' },
    { id: ciel(165386), label: 'Equipment not available' },
    { id: ciel(165400), label: 'Technician not available' },
    { id: ciel(127750), label: 'Refusal of treatment by patient' },
    { id: ciel(5622), label: 'Other' },
  ],
  otherReason: ciel(5622),
};

/**
 * The module's site settings file (amendment 1): PIW_SETTINGS, else found from the folder the
 * checks are run in, upwards (as `procedures-imaging-worklist/test-backend/site-settings.json`, or
 * `test-backend/site-settings.json` inside the module's folder).
 */
function settingsFile(): string | null {
  if (process.env['PIW_SETTINGS']) return process.env['PIW_SETTINGS'];
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    for (const f of [join(dir, 'procedures-imaging-worklist', 'test-backend', 'site-settings.json'), join(dir, 'test-backend', 'site-settings.json')]) {
      if (f.includes('procedures-imaging-worklist') && existsSync(f)) return f;
    }
    if (dirname(dir) === dir) return null;
  }
}

/** The module's settings from its site settings file, when it is there; else the spec's defaults. */
export function settings(): Settings {
  const file = settingsFile();
  if (!file) return defaultSettings;
  const all = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  return { ...defaultSettings, ...((all[moduleName] ?? {}) as Partial<Settings>) };
}

/** A reason not done, by its words: its concept id from the settings, and the words. */
export function reason(label: string): { id: string; label: string } {
  const r = settings().notDoneReasons.find((x) => x.label === label);
  if (!r) throw new Error(`no reason "${label}" in notDoneReasons`);
  return r;
}

/**
 * Gives the page other values for some of the module's settings, two ways at once, before the
 * page is loaded: any settings file the site serves (`*config.json`) that holds the module's
 * settings is served with them changed; and the same values are put in O3's temporary settings in
 * the browser's storage (`openmrs:temporaryConfig`), which O3's settings system lays over the rest.
 * Gives back whether a served file held the module's settings, to say in a failure.
 */
export async function withSettings(page: Page, change: Partial<Settings>): Promise<() => boolean> {
  let served = false;
  await page.route(/config\.json(\?.*)?$/, async (route) => {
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

// ---- The logged-in user ----

let names: string[] | undefined;
/** The logged-in user's names as the backend gives them (the person's, and the user's own). */
export async function userNames(): Promise<string[]> {
  if (names) return names;
  const api = await request.newContext({
    baseURL: `${backendUrl}/ws/rest/v1/`,
    httpCredentials: { username: adminUser, password: adminPassword, send: 'always' },
  });
  const r = await api.get('session?v=custom:(user:(display,person:(display)))');
  if (!r.ok()) throw new Error(`GET session: HTTP ${String(r.status())}`);
  const s = (await r.json()) as { user?: { display?: string; person?: { display?: string } } };
  names = [s.user?.person?.display, s.user?.display].filter((x): x is string => !!x);
  if (names.length === 0) throw new Error('the session names no user');
  await api.dispose();
  return names;
}
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Text holding the logged-in user's name (either of them). */
export async function theUser(): Promise<RegExp> {
  return new RegExp((await userNames()).map(escape).join('|'));
}

// ---- Opening the page ----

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

/**
 * Fixes the browser's clock at load (or `at`), logs in, and opens the page fresh. The clock is
 * set before the login, so the module's data folder is first read at that time however early the
 * site loads it. With `running`, the clock starts at that time and runs, so a scenario can move it
 * on (scenario 6).
 */
export async function open(page: Page, o: { at?: string; running?: boolean } = {}): Promise<void> {
  const at = clinic(o.at ?? load);
  if (o.running) await page.clock.install({ time: at });
  else await page.clock.setFixedTime(at);
  await logIn(page);
  await page.goto(`${siteUrl}${pagePath}`);
  await settled(page);
}

/** The page has drawn its list. */
export async function settled(page: Page): Promise<void> {
  await expect(piw(page)).toBeVisible({ timeout: 60_000 });
  await expect(piw(page)).toHaveAttribute('data-state', 'ready', { timeout: 30_000 });
}

// ---- The page ----

export type Tab = 'ordered' | 'inProgress' | 'done' | 'notDone';
export type Kind = 'all' | 'procedure' | 'imaging';

export const piw = (page: Page): Locator => page.locator('[data-piw]');
export const band = (page: Page): Locator => piw(page).locator('[data-piw-mocked]');
export const tab = (page: Page, t: Tab): Locator => piw(page).locator(`[data-piw-tab="${t}"]`);
export const count = (page: Page, t: Tab): Locator => tab(page, t).locator('[data-piw-count]');
export const kindButton = (page: Page, k: Kind): Locator => piw(page).locator(`[data-piw-kind="${k}"]`);
export const search = (page: Page): Locator => piw(page).locator('input[data-piw-search]');
export const list = (page: Page): Locator => piw(page).locator('table[data-piw-list]');
export const rows = (page: Page): Locator => list(page).locator('tr[data-piw-order]');
export const row = (page: Page, id: string): Locator => list(page).locator(`tr[data-piw-order][data-id="${id}"]`);
export const empty = (page: Page): Locator => piw(page).locator('[data-piw-empty]');

export const startButton = (r: Locator): Locator => r.locator('[data-piw-start]');
export const recordButton = (r: Locator): Locator => r.locator('[data-piw-record]');
export const notDoneButton = (r: Locator): Locator => r.locator('[data-piw-not-done]');
export const viewButton = (r: Locator): Locator => r.locator('[data-piw-view]');

export type PanelKind = 'record' | 'notDone' | 'view';
export const panel = (page: Page, k?: PanelKind): Locator => piw(page).locator(k ? `[data-piw-panel="${k}"]` : '[data-piw-panel]');
export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-piw-field="${name}"]`);
export const fieldError = (scope: Locator, name: string): Locator => scope.locator(`[data-piw-field-error="${name}"]`);
export const viewField = (scope: Locator, name: string): Locator => scope.locator(`[data-piw-view-field="${name}"]`);
export const study = (scope: Locator): Locator => scope.locator('[data-piw-study]');
export const saveButton = (scope: Locator): Locator => scope.locator('[data-piw-save]');
export const cancelButton = (scope: Locator): Locator => scope.locator('[data-piw-cancel]');
export const closeButton = (scope: Locator): Locator => scope.locator('[data-piw-close]');
export const refused = (page: Page): Locator => piw(page).locator('[data-piw-refused]');

/** Moves to a tab, and waits for its list or its empty line. */
export async function openTab(page: Page, t: Tab): Promise<void> {
  await tab(page, t).click();
  await expect(tab(page, t)).toHaveAttribute('aria-selected', 'true');
  await expect(piw(page).locator(`table[data-piw-list][data-tab="${t}"], [data-piw-empty]`).first()).toBeVisible();
}

/** The four counts, as numbers on the tabs. */
export async function expectCounts(page: Page, c: [number, number, number, number]): Promise<void> {
  const tabs: Tab[] = ['ordered', 'inProgress', 'done', 'notDone'];
  for (const [i, t] of tabs.entries()) await expect(count(page, t), `the ${t} count`).toHaveText(String(c[i]));
}

/** The rows of the list shown, by `data-id`, in the order shown. */
export async function expectIds(page: Page, ids: string[]): Promise<void> {
  await expect(rows(page)).toHaveCount(ids.length);
  await expect.poll(() => rows(page).evaluateAll((rs) => rs.map((r) => r.getAttribute('data-id')))).toEqual(ids);
}

/** Opens a side panel from a row's action, and gives it. */
export async function openPanel(page: Page, id: string, action: 'record' | 'notDone' | 'view'): Promise<Locator> {
  const button = { record: recordButton, notDone: notDoneButton, view: viewButton }[action];
  await button(row(page, id)).click();
  const p = panel(page, action);
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('data-id', id);
  return p;
}

/** The input inside a field (the attribute may be on the input or on what holds it). */
export async function inputOf(f: Locator): Promise<Locator> {
  const tag = await f.first().evaluate((e) => e.tagName);
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) ? f.first() : f.locator('input, select, textarea').first();
}

/** Types into a text field, replacing what is there. */
export async function typeText(f: Locator, text: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill('');
  await input.fill(text);
}

/** Types a time into the `datetime-local` field "Done at". */
export async function typeDoneAt(f: Locator, t: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill(t);
  await input.dispatchEvent('change');
}

/**
 * Chooses a value in a field whose values the spec names (`none`, `yes`): a radio button or other
 * input with that `value`, else an element with `data-value`, else an option of a `select`.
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

/** Chooses an option of a list field by its value (a concept id) or, failing that, by its words. */
export async function choose(f: Locator, value: string, label: string): Promise<void> {
  const input = await inputOf(f);
  if ((await input.evaluate((e) => e.tagName)) === 'SELECT') {
    const values = await input.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
    await input.selectOption(values.includes(value) ? { value } : { label });
    return;
  }
  if ((await f.locator(`input[value="${value}"]`).count()) > 0) return pick(f, value);
  await f.first().click();
  await f.page().getByRole('option', { name: label }).first().click();
}

/** The band's words (item 1 of the spec), sentence by sentence; an apostrophe straight or curly. */
export const bandSentences: RegExp[] = [
  /^\s*Mocked data\./,
  /This site['’]s backend has no order types for procedures or imaging and no imaging system\./,
  /Every order on this page is made up and kept only in this browser until the page is reloaded\./,
  /Nothing is saved to any patient['’]s record\./,
];
export async function expectBand(page: Page): Promise<void> {
  await expect(band(page)).toBeVisible();
  for (const s of bandSentences) await expect(band(page)).toHaveText(s);
}

/** A quoted search in an empty line: straight or curly quotes. */
export const quoted = (s: string): string => `["“]${s}["”]`;
