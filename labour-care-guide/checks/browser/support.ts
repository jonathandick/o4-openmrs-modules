// What the browser scenarios share: the site and the backend, the made-up women, the clock, and
// the steps on the page. Every name used on the page is from "The slice's interface" of the spec,
// except those listed in ../README.md, "Names the checks fix for what is not built yet".
//
// The backend is reached here through Playwright's request context, as test set-up and to read
// what was saved. This file is not the module's code. Never the public dev3 server.
import { expect, request, test as base, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export const siteUrl = process.env['LCG_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/labour-care';
const loginLocation = 'Outpatient Clinic';

// The browser's zone. Not UTC, so a time shown in UTC by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offset = '+03:00';
const zoneMs = 3 * 3_600_000;

/** The day every labour happens on: two days before today, so no time is in the backend's future. */
export const day = (() => {
  const d = new Date(Date.now() + zoneMs);
  d.setUTCDate(d.getUTCDate() - 2);
  return d.toISOString().slice(0, 10);
})();

/** "06:00" on the day, as milliseconds. */
export const at = (hhmm: string): number => Date.parse(`${day}T${hhmm}:00${offset}`);
/** A time as the interface writes it in attributes: YYYY-MM-DDTHH:MM, local. */
export const stamp = (ms: number): string => new Date(ms + zoneMs).toISOString().slice(0, 16);
/** The interface's column name for "06:00". */
export const col = (hhmm: string): string => stamp(at(hhmm));

// ---- The backend, for set-up and for reading what was saved ----

export async function backend(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: `${backendUrl}/ws/rest/v1/`,
    httpCredentials: { username: adminUser, password: adminPassword, send: 'always' },
  });
}

async function json<T>(r: Awaited<ReturnType<APIRequestContext['get']>>, what: string): Promise<T> {
  if (!r.ok()) throw new Error(`${what}: HTTP ${String(r.status())} ${(await r.text()).slice(0, 400)}`);
  return (await r.json()) as T;
}
export const get = async <T>(api: APIRequestContext, path: string): Promise<T> =>
  json<T>(await api.get(path), `GET ${path}`);
export const post = async <T>(api: APIRequestContext, path: string, data: unknown): Promise<T> =>
  json<T>(await api.post(path, { data }), `POST ${path}`);

type Uuid = { uuid: string };
type Results<T> = { results: T[] };

/** The module's settings as the site serves them (the test site's settings file). */
export async function settings(api: APIRequestContext): Promise<{
  encounterTypeUuid: string;
  concepts: Record<string, string>;
}> {
  const all = await json<Record<string, never>>(await api.get(`${siteUrl}labour-care.config.json`), 'settings');
  return all[moduleName];
}

const letters = (n: number): string =>
  Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

export interface Woman {
  uuid: string;
  visitUuid?: string;
  /** Given and family name, as the backend has them (amendment 2's checks search by it). */
  name?: string;
}

/**
 * A made-up patient, female unless told otherwise, with an active visit unless told otherwise.
 * The backend's recorded sexes: F female, M male, O other, U unknown.
 */
export async function madeUpPatient(
  api: APIRequestContext,
  o: { gender?: 'F' | 'M' | 'O' | 'U'; visit?: boolean } = {},
): Promise<Woman> {
  const idType = (await get<Results<Uuid & { display: string }>>(api, 'patientidentifiertype?v=default')).results.find(
    (t) => t.display === 'OpenMRS ID',
  );
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((s) => s.identifierType.uuid === idType.uuid && s.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const location = (await get<Results<Uuid>>(api, `location?q=${encodeURIComponent(loginLocation)}&v=default`)).results[0];
  if (!location) throw new Error(`no location "${loginLocation}"`);
  const familyName = `Lcgcheck${letters(6)}`;
  const name = `Abena ${familyName}`;
  const patient = await post<Uuid>(api, 'patient', {
    person: {
      gender: o.gender ?? 'F',
      birthdate: '1997-05-11',
      names: [{ givenName: 'Abena', familyName }],
    },
    identifiers: [{ identifier, identifierType: idType.uuid, location: location.uuid, preferred: true }],
  });
  if (o.visit === false) return { uuid: patient.uuid, name };
  const visitType = (await get<Results<Uuid & { display: string }>>(api, 'visittype?v=default')).results.find(
    (t) => t.display === 'Facility Visit',
  );
  if (!visitType) throw new Error('no visit type "Facility Visit"');
  const visit = await post<Uuid>(api, 'visit', {
    patient: patient.uuid,
    visitType: visitType.uuid,
    location: location.uuid,
    startDatetime: new Date(at('00:01')).toISOString(),
  });
  return { uuid: patient.uuid, visitUuid: visit.uuid, name };
}

export interface SavedObs {
  uuid: string;
  concept: Uuid;
  value: unknown;
  obsDatetime: string;
  voided?: boolean;
}
export interface SavedEncounter {
  uuid: string;
  visit: Uuid | null;
  encounterType: Uuid;
  obs: SavedObs[];
}

/** The woman's "Labour care" encounters, with their observations. */
export async function labourEncounters(api: APIRequestContext, w: Woman): Promise<SavedEncounter[]> {
  const s = await settings(api);
  const rep = 'custom:(uuid,visit:(uuid),encounterType:(uuid),obs:(uuid,concept:(uuid),value,obsDatetime,voided))';
  return (
    await get<Results<SavedEncounter>>(api, `encounter?patient=${w.uuid}&encounterType=${s.encounterTypeUuid}&v=${rep}`)
  ).results;
}

// ---- The page ----

/** Logs in through O3's login screens. */
export async function logIn(page: Page, user = adminUser, password = adminPassword): Promise<void> {
  await page.goto(`${siteUrl}login`);
  await page.getByLabel('Username', { exact: true }).fill(user);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login\/location$/);
  await page.getByText(loginLocation, { exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page).toHaveURL(/\/home(\/|$)/);
}

export const lc = (page: Page): Locator => page.locator('[data-labour-care]');

/** Sets the browser's clock ("the clock" of the spec) and opens the woman's labour care page. */
export async function open(page: Page, w: Woman, now: string): Promise<void> {
  await page.clock.setFixedTime(new Date(at(now)));
  await page.goto(`${siteUrl}patient/${w.uuid}/chart/labour-care`);
  await expect(lc(page)).toBeVisible({ timeout: 60_000 });
  await expect(lc(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
}

/** Moves the clock and shows the page again. */
export async function clockTo(page: Page, now: string): Promise<void> {
  await page.clock.setFixedTime(new Date(at(now)));
  await page.reload();
  await expect(lc(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
}

export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-labour-care-field="${name}"]`);

/** Fills a field by its name: a text or time field is typed in, a choice is chosen. */
export async function fill(scope: Locator, name: string, value: string): Promise<void> {
  const f = field(scope, name);
  const first = f.first();
  const tag = await first.evaluate((e) => `${e.tagName}:${(e as HTMLInputElement).type ?? ''}`, undefined, {
    timeout: 15_000,
  });
  if (tag.startsWith('SELECT')) {
    await first.selectOption(value);
  } else if (tag === 'INPUT:radio' || !tag.startsWith('INPUT') && !tag.startsWith('TEXTAREA')) {
    const choice = scope.locator(
      `[data-labour-care-field="${name}"][value="${value}"], [data-labour-care-field="${name}"] input[value="${value}"]`,
    );
    await choice.check({ force: true });
  } else {
    await first.fill(value);
  }
}

export interface Start {
  diagnosedAt: string;
  dilatation: string;
  parity: string;
  onset?: 'spontaneous' | 'induced';
  membranes?: 'notRuptured' | 'ruptured' | 'unknown';
}

/** Starts the record as a midwife would, and waits for the record. */
export async function startRecord(page: Page, s: Start): Promise<void> {
  await lc(page).locator('[data-labour-care-start]').click();
  const form = lc(page).locator('[data-labour-care-start-form]');
  await expect(form).toBeVisible();
  await fill(form, 'diagnosedAt', col(s.diagnosedAt));
  await fill(form, 'dilatation', s.dilatation);
  await fill(form, 'parity', s.parity);
  await fill(form, 'onset', s.onset ?? 'spontaneous');
  await fill(form, 'membranes', s.membranes ?? 'notRuptured');
  await form.locator('[data-labour-care-start-save]').click();
  await expect(lc(page)).toHaveAttribute('data-state', 'record', { timeout: 30_000 });
}

export const panel = (page: Page): Locator => page.locator('[data-labour-care-panel]');

/** Opens "Record observations", sets the time of observation and fills the fields. Does not save. */
export async function enter(page: Page, observedAt: string, values: Record<string, string>): Promise<Locator> {
  await lc(page).locator('[data-labour-care-record]').click();
  const p = panel(page);
  await expect(p).toBeVisible();
  await fill(p, 'observedAt', col(observedAt));
  for (const [name, value] of Object.entries(values)) await fill(p, name, value);
  return p;
}

/** Records observations and waits until the panel has closed. */
export async function record(page: Page, observedAt: string, values: Record<string, string>): Promise<void> {
  const p = await enter(page, observedAt, values);
  await p.locator('[data-labour-care-save]').click();
  await expect(p).toBeHidden({ timeout: 30_000 });
}

/** Every value shown in a row's cell for a column. */
export const values = (page: Page, row: number | string, column: string): Locator =>
  lc(page).locator(`td[data-labour-care-cell][data-row="${String(row)}"][data-column="${column}"] [data-labour-care-value]`);

/** The value shown at a row and a time, wherever its column is. */
export const valueAt = (page: Page, row: number | string, value: string, time: string): Locator =>
  lc(page).locator(
    `td[data-labour-care-cell][data-row="${String(row)}"] [data-labour-care-value="${value}"][data-time="${col(time)}"]`,
  );

export const alertItems = (page: Page): Locator => lc(page).locator('[data-labour-care-alerts] [data-labour-care-alert-item]');

// ---- Amendment 1: several values in a cell, and ending a record ----

/** A row's cell for a column ("06:00"), within the record (or within `scope`). */
export const cellAt = (page: Page, row: number | string, hhmm: string, scope?: Locator): Locator =>
  (scope ?? lc(page)).locator(`td[data-labour-care-cell][data-row="${String(row)}"][data-column="${col(hhmm)}"]`);

/** Red, as the existing checks read it: a colour whose red is high and green and blue low. */
export const red = /rgb\((1\d\d|2\d\d), \d{1,2}, \d{1,2}\)/;

/**
 * Rules M2 and M4 on screen: the values are on lines of their own, each below the one before it in
 * the page's order, each wholly inside its cell, and the cell does not scroll.
 */
export async function expectOwnLines(cell: Locator, values: Locator): Promise<void> {
  await cell.scrollIntoViewIfNeeded();
  const c = await cell.boundingBox();
  expect(c, 'the cell is drawn').toBeTruthy();
  let bottom = -Infinity;
  const n = await values.count();
  for (let i = 0; i < n; i++) {
    const v = values.nth(i);
    await expect(v, `value ${String(i + 1)} is visible`).toBeVisible();
    const b = (await v.boundingBox())!;
    const text = (await v.textContent()) ?? '';
    expect(b.y, `value ${String(i + 1)} ("${text}") starts below value ${String(i)}, on a line of its own`).toBeGreaterThanOrEqual(bottom - 1);
    expect(b.x, `value ${String(i + 1)} is not cut off on the left`).toBeGreaterThanOrEqual(c!.x - 1);
    expect(b.y, `value ${String(i + 1)} is not cut off at the top`).toBeGreaterThanOrEqual(c!.y - 1);
    expect(b.x + b.width, `value ${String(i + 1)} is not cut off on the right`).toBeLessThanOrEqual(c!.x + c!.width + 1);
    expect(b.y + b.height, `value ${String(i + 1)} is not cut off at the bottom`).toBeLessThanOrEqual(c!.y + c!.height + 1);
    bottom = b.y + b.height;
  }
  const scrolls = await cell.evaluate((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
  expect(scrolls, 'the cell does not scroll; its row grows').toBe(false);
}

/** The initials of a user's person, given name then family name, as the backend has them. */
export async function initialsOf(username: string, password: string): Promise<string> {
  const api = await request.newContext({
    baseURL: `${backendUrl}/ws/rest/v1/`,
    httpCredentials: { username, password, send: 'always' },
  });
  const s = await get<{ user: { person: { display: string } } }>(api, 'session?v=full');
  const words = s.user.person.display.trim().split(/\s+/);
  return `${words[0]?.[0] ?? ''}${words[words.length - 1]?.[0] ?? ''}`.toUpperCase();
}

/** A second, made-up user who is a provider: Grace Owusu, initials GO. */
export async function madeUpMidwife(api: APIRequestContext): Promise<{ username: string; password: string }> {
  const person = await post<{ uuid: string }>(api, 'person', {
    names: [{ givenName: 'Grace', familyName: 'Owusu' }],
    gender: 'F',
    birthdate: '1990-02-02',
  });
  const role = (await get<{ results: { uuid: string; display: string }[] }>(api, 'role?v=default&limit=100')).results.find(
    (r) => r.display === 'System Developer',
  );
  const username = `lcgmidwife${String(Date.now())}`;
  const password = 'Midwife2026x';
  await post(api, 'user', { username, password, person: person.uuid, roles: [role?.uuid] });
  await post(api, 'provider', { person: person.uuid, identifier: username });
  return { username, password };
}

/** Records "pushing began" with its time (names in ../README.md). */
export async function pushingBegan(page: Page, time: string): Promise<void> {
  await lc(page).locator('[data-labour-care-pushing]').click();
  const form = page.locator('[data-labour-care-event-form]');
  await field(form, 'at').fill(col(time));
  await form.locator('[data-labour-care-event-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });
}

/**
 * The five reasons of the ending panel, as the checks name them (../README.md), and the setting of
 * the question each is saved under (amendment 3: a birth under `labourRecordEnded`, a transfer under
 * `disposition`).
 */
export const endReasons = {
  spontaneousVaginalBirth: { label: 'Spontaneous vaginal birth', words: 'spontaneous vaginal birth', answer: 'recordEndedSpontaneousVaginalBirth', question: 'labourRecordEnded' },
  assistedVaginalBirth: { label: 'Assisted vaginal birth (vacuum or forceps)', words: 'assisted vaginal birth', answer: 'recordEndedAssistedVaginalBirth', question: 'labourRecordEnded' },
  caesareanBirth: { label: 'Caesarean birth', words: 'caesarean birth', answer: 'recordEndedCaesareanBirth', question: 'labourRecordEnded' },
  transferred: { label: 'Transferred to another facility', words: 'transferred', answer: 'recordEndedTransferred', question: 'disposition' },
  startedInError: { label: 'Started in error', words: 'started in error', answer: '', question: '' },
} as const;
export type EndReason = keyof typeof endReasons;

export const endForm = (page: Page): Locator => page.locator('[data-labour-care-end-form]');

/** Opens "End the record" and gives its panel. */
export async function openEnd(page: Page): Promise<Locator> {
  await lc(page).locator('[data-labour-care-end]').click();
  await expect(endForm(page)).toBeVisible();
  return endForm(page);
}

/** Fills the open ending panel: the reason, then what it asks. Does not save. */
export async function fillEnd(
  page: Page,
  reason: EndReason,
  o: { at?: string; to?: string; why?: string } = {},
): Promise<Locator> {
  const form = endForm(page);
  await fill(form, 'endReason', reason);
  if (o.at !== undefined) await field(form, 'endedAt').fill(col(o.at));
  if (o.to !== undefined) await field(form, 'transferredTo').fill(o.to);
  if (o.why !== undefined) await field(form, 'errorReason').fill(o.why);
  return form;
}

/** Ends the record and waits for the panel to close. */
export async function endRecord(
  page: Page,
  reason: EndReason,
  o: { at?: string; to?: string; why?: string } = {},
): Promise<void> {
  await openEnd(page);
  const form = await fillEnd(page, reason, o);
  await form.locator('[data-labour-care-end-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });
}

/** The header's line saying how the record ended; the one in force, or one marked entered in error. */
export const ended = (page: Page): Locator =>
  lc(page).locator('[data-labour-care-header-item="ended"]:not([data-voided="true"])');
export const endedInError = (page: Page): Locator =>
  lc(page).locator('[data-labour-care-header-item="ended"][data-voided="true"]');

/** Marks something on the record entered in error, with a reason; checks the reason is required. */
export async function markEnteredInError(page: Page, target: Locator, reason: string): Promise<void> {
  await target.click();
  await page.locator('[data-labour-care-entered-in-error]').click();
  const form = page.locator('[data-labour-care-error-form]');
  await expect(form.locator('[data-labour-care-error-save]'), 'not without a reason').toBeDisabled();
  await field(form, 'errorReason').fill(reason);
  await form.locator('[data-labour-care-error-save]').click();
  await expect(form).toBeHidden({ timeout: 30_000 });
}

/** The labour care observations of the woman's encounters that are not voided, by setting name. */
export async function liveObs(api: APIRequestContext, w: Woman, name: string): Promise<SavedObs[]> {
  const s = await settings(api);
  const uuid = s.concepts[name];
  expect(uuid, `the site sets concepts.${name}`).toBeTruthy();
  return (await labourEncounters(api, w)).flatMap((e) => e.obs).filter((o) => o.concept.uuid === uuid && !o.voided);
}

/** An observation as the backend now has it, with why it was voided. */
export const obsNow = (api: APIRequestContext, uuid: string) =>
  get<{ voided: boolean; auditInfo?: { voidReason?: string } }>(api, `obs/${uuid}?v=full`);

/** The same time, read back from the backend (a date-and-time value or obsDatetime). */
export const sameTime = (saved: unknown, hhmm: string): boolean => Date.parse(String(saved)) === at(hhmm);

/** A planted fault in the browser, for showing the checks go red (../faults/README). */
export const test = base.extend<{ plant: void }>({
  plant: [
    async ({ page }, use) => {
      const plant = process.env['LCG_PLANT'] ?? '';
      if (['26', '27', '28'].includes(plant)) {
        // Amendment 1's faults 26 to 28, planted in what the module sends to the backend.
        const s = (await (await page.request.get(`${siteUrl}labour-care.config.json`)).json())[moduleName] as {
          concepts: Record<string, string>;
        };
        await page.route(/\/ws\/rest\/v1\/encounter$/, async (route) => {
          const req = route.request();
          if (req.method() !== 'POST') return route.continue();
          const body = req.postDataJSON() as { obs?: { concept?: string | { uuid: string }; value?: unknown }[] };
          const id = (c: unknown) => (typeof c === 'string' ? c : (c as { uuid?: string } | undefined)?.uuid);
          const ofConcept = (o: { concept?: unknown }, name: string) => id(o.concept) === s.concepts[name];
          if (plant === '26') {
            // 26. Ending saves the time and no reason (amendment 3: nor a transfer's disposition).
            body.obs = (body.obs ?? []).filter((o) => !ofConcept(o, 'labourRecordEnded') && !ofConcept(o, 'disposition'));
          }
          for (const o of body.obs ?? []) {
            // 27. A caesarean birth is saved as a vaginal birth.
            if (plant === '27' && ofConcept(o, 'labourRecordEnded') && id(o.value) === s.concepts['recordEndedCaesareanBirth']) {
              o.value = s.concepts['recordEndedSpontaneousVaginalBirth'];
            }
            // 28. A transfer saves its time as a time of birth.
            if (plant === '28' && ofConcept(o, 'transferredAt')) o.concept = s.concepts['birthRecorded'];
          }
          return route.continue({ postData: JSON.stringify(body) });
        });
      }
      if (plant === '35') {
        // 35, its backend half: started in error leaves the record's observations unvoided. Every
        // void the page asks for is answered as done and never reaches the backend.
        await page.route(/\/ws\/rest\/v1\/(obs|encounter)\/[0-9a-f-]{36}/, async (route) => {
          const req = route.request();
          if (req.method() === 'DELETE') return route.fulfill({ status: 204 });
          if (req.method() === 'POST' && /void/i.test(req.postData() ?? '')) return route.fulfill({ status: 200, json: { voided: true } });
          return route.continue();
        });
      }
      if (plant === '39' || plant === '41') {
        // Amendment 2's faults 39 and 41, planted in the site's settings file, which gives the same
        // menu as the fault: 39, the entry shown for every patient (an empty list); 41, shown only
        // for a patient recorded as female (hidden for male, other and unknown).
        await page.route(/labour-care\.config\.json$/, async (route) => {
          const response = await route.fetch();
          const all = (await response.json()) as Record<string, Record<string, unknown>>;
          all[moduleName] = { ...(all[moduleName] ?? {}), hideChartEntryFor: plant === '39' ? [] : ['male', 'other', 'unknown'] };
          await route.fulfill({ response, json: all });
        });
      }
      if (plant === '53') {
        // Amendment 2's fault 53 (the form, with the first woman's values, is open on the second
        // woman's chart), planted on the screen: the entry form, as it last stood with its values,
        // is drawn again at the right once it has gone while the address names another patient than
        // the one whose chart it was opened on.
        await page.addInitScript(() => {
          let kept: HTMLElement | null = null;
          let openedFor: string | null = null;
          let drawn = false;
          const patient = (): string | null => /\/patient\/([0-9a-f-]{36})\//.exec(location.pathname)?.[1] ?? null;
          const frame = (): void => {
            const live = Array.from(document.querySelectorAll<HTMLElement>('[data-labour-care-panel]')).find(
              (e) => !e.hasAttribute('data-lcg-plant') && e.checkVisibility(),
            );
            if (live) {
              if (!kept) openedFor = patient();
              live.querySelectorAll('input, textarea').forEach((f) => f.setAttribute('value', (f as HTMLInputElement).value));
              kept = live.cloneNode(true) as HTMLElement;
            } else if (kept && !drawn && patient() && patient() !== openedFor) {
              kept.setAttribute('data-lcg-plant', '53');
              Object.assign(kept.style, { position: 'fixed', top: '48px', right: '0', width: '360px', background: 'white', zIndex: '8000' });
              document.body.appendChild(kept);
              drawn = true;
            } else if (kept && !drawn) {
              kept = null;
            }
            requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        });
      }
      if (plant === '61') {
        // Amendment 2's fault 61 (a save pressed while the warning shows is made for the patient
        // the address names), planted in two parts. On the screen: the pointer passes through the
        // layer under O3's warning, so "Save" under it can be pressed (which the scenario allows).
        // On the way to the backend: a new encounter is made for the patient the address names,
        // in her active visit, whatever patient the module sent.
        await page.addInitScript(() => {
          const frame = (): void => {
            for (const d of Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]'))) {
              if (!/Discard changes/.test(d.textContent ?? '') || !d.checkVisibility()) continue;
              d.style.pointerEvents = 'auto';
              for (let e = d.parentElement; e && e !== document.body; e = e.parentElement) {
                const r = e.getBoundingClientRect();
                if (r.width >= innerWidth - 1 && r.height >= innerHeight - 1) e.style.pointerEvents = 'none';
              }
            }
            requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        });
        await page.route(/\/ws\/rest\/v1\/encounter$/, async (route) => {
          const req = route.request();
          if (req.method() !== 'POST') return route.continue();
          const named = /\/patient\/([0-9a-f-]{36})\//.exec(new URL(page.url()).pathname)?.[1];
          const body = req.postDataJSON() as { patient?: string | { uuid: string }; visit?: unknown };
          const sent = typeof body.patient === 'string' ? body.patient : body.patient?.uuid;
          if (!named || named === sent) return route.continue();
          body.patient = named;
          const visits = (await (await page.request.get(`${backendUrl}/ws/rest/v1/visit?patient=${named}&includeInactive=false`)).json()) as {
            results: { uuid: string }[];
          };
          if (visits.results[0]) body.visit = visits.results[0].uuid;
          else delete body.visit;
          return route.continue({ postData: JSON.stringify(body) });
        });
      }
      if (process.env['LCG_PLANT'] === '14' || plant === '56') {
        // Amendment 2's fault 56 (the time keeps following the clock after a value is typed, so
        // the time saved is the time of saving) is planted the same way as fault 14.
        // Fault 14: the time of observation is ignored and the time of saving is used.
        await page.route(/\/ws\/rest\/v1\/encounter$/, async (route) => {
          const req = route.request();
          if (req.method() !== 'POST') return route.continue();
          const body = req.postDataJSON() as { obs?: { obsDatetime?: string }[] };
          const saving = await page.evaluate(() => new Date().toISOString());
          for (const o of body.obs ?? []) if (o.obsDatetime) o.obsDatetime = saving;
          return route.continue({ postData: JSON.stringify(body) });
        });
      }
      await use();
    },
    { auto: true },
  ],
});
export { expect };

// ---- Amendment 2: the chart's menu entry by recorded sex, and the entry form in O3's side panel ----
//
// Names from amendment 2, "What this changes", "The slice's interface": the menu entry is the link
// reading "Labour care" (hidden means no such link); `[data-labour-care-panel]` is the form's content
// inside the chart's side panel, not inside `[data-labour-care]`; the panel's ✕ and the warning are
// O3's ("Discard unsaved changes?", "Keep editing", "Discard changes" on framework 11.0.0). Where O3
// is reached (its left menu, its search, its logo link, its side panel's header), it is by the
// names O3 gives them on screen, as the foundation's own walk of the site does.

/** The chart's left-menu entry, "Labour care". */
export const chartEntry = (page: Page): Locator => page.getByRole('link', { name: 'Labour care', exact: true });

/** O3's left menu of the patient chart. */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });

/** Opens the patient's chart afresh (its default page) with the clock set, and waits for its menu to settle. */
export async function openChart(page: Page, w: Woman, now = '08:00'): Promise<void> {
  await page.clock.setFixedTime(new Date(at(now)));
  await page.goto(`${siteUrl}patient/${w.uuid}/chart`);
  await menuSettled(page, w);
}

/**
 * The chart's menu has settled: O3's own "Vitals & Biometrics" entry is drawn, the patient's name
 * is on screen (her details have loaded), and three seconds more have passed.
 */
export async function menuSettled(page: Page, w: Woman): Promise<void> {
  await expect(leftMenu(page).getByRole('link', { name: 'Vitals & Biometrics', exact: true })).toBeVisible({ timeout: 60_000 });
  const family = (w.name ?? '').split(' ').pop() ?? '';
  await expect(page.getByText(family, { exact: false }).first(), 'her details have loaded').toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3_000);
}

/**
 * Watches, from before the page's first drawing, for links reading each of `names`: a link that is
 * drawn even for a moment and then taken away is counted. Call before the page is loaded; read
 * with `linksSeen`.
 */
export async function watchLinks(page: Page, names: string[]): Promise<void> {
  await page.addInitScript((wanted: string[]) => {
    const w = window as unknown as { lcgLinksSeen?: string[] };
    w.lcgLinksSeen = [];
    const note = (root: Node): void => {
      if (!(root instanceof Element)) return;
      const links = root.matches('a') ? [root] : [];
      for (const a of [...links, ...Array.from(root.querySelectorAll('a'))]) {
        const text = (a.textContent ?? '').trim();
        if (wanted.includes(text) && !w.lcgLinksSeen!.includes(text)) w.lcgLinksSeen!.push(text);
      }
    };
    new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach(note);
        if (r.type === 'characterData' && r.target.parentElement) note(r.target.parentElement.closest('a') ?? r.target.parentElement);
      }
      if (document.body) note(document.body);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  }, names);
}
export const linksSeen = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { lcgLinksSeen?: string[] }).lcgLinksSeen ?? []);

/** Changes the patient's recorded sex in the backend. */
export async function recordSex(api: APIRequestContext, w: Woman, gender: 'F' | 'M' | 'O' | 'U'): Promise<void> {
  await post(api, `person/${w.uuid}`, { gender });
}

/**
 * Gives the site other values for some of the module's settings, the way scenario 23 does: the
 * site's settings file (`labour-care.config.json`) is served with them, so the same build serves.
 * Call before the page is loaded.
 */
export async function withSettings(page: Page, changes: Record<string, unknown>): Promise<void> {
  await page.route(/labour-care\.config\.json$/, async (route) => {
    const response = await route.fetch();
    const all = (await response.json()) as Record<string, Record<string, unknown>>;
    // Amendment 2's fault 44 (the setting is ignored), planted: the site's file is served unchanged.
    if (process.env['LCG_PLANT'] !== '44') all[moduleName] = { ...(all[moduleName] ?? {}), ...changes };
    await route.fulfill({ response, json: all });
  });
}

// O3 draws "Discard changes" as a danger button, whose name a screen reader hears as "danger Discard changes".
const discardName = /(^|\s)Discard changes$/;
/** O3's warning before a half-typed form is thrown away. */
export const discardWarning = (page: Page): Locator =>
  page
    .locator('[role="dialog"], [role="alertdialog"]')
    .filter({ has: page.getByRole('button', { name: discardName }) })
    .filter({ visible: true });
export const keepEditing = (page: Page): Locator =>
  discardWarning(page).getByRole('button', { name: 'Keep editing', exact: true });
export const discardChanges = (page: Page): Locator =>
  discardWarning(page).getByRole('button', { name: discardName });

/** The side panel's own ✕ (O3's), in the header of the side panel that holds the entry form. */
export const panelClose = (page: Page): Locator =>
  page
    .locator('div')
    .filter({ has: panel(page) })
    .filter({ has: page.getByRole('banner', { name: 'Workspace header' }) })
    .last()
    .getByRole('banner', { name: 'Workspace header' })
    .getByRole('button', { name: 'Close', exact: true });

/** Opens "Record observations" from the record and gives the form; sets nothing. */
export async function openEntry(page: Page): Promise<Locator> {
  await lc(page).locator('[data-labour-care-record]').click();
  await expect(panel(page)).toBeVisible();
  return panel(page);
}

/** Types values into the open entry form; the time of observation is left as the form has it. */
export async function type(p: Locator, values: Record<string, string>): Promise<void> {
  for (const [name, value] of Object.entries(values)) await fill(p, name, value);
}

/** Follows a link of the chart's left menu, inside the app (no reload). */
export async function chartPage(page: Page, name: string): Promise<void> {
  const link = leftMenu(page).getByRole('link', { name, exact: true });
  await link.click();
  const href = await link.getAttribute('href');
  if (href) await expect.poll(() => decodeURI(new URL(page.url()).pathname)).toBe(decodeURI(new URL(href, page.url()).pathname));
}

/** The home page, through O3's logo link in its top bar, inside the app. Does not wait for it. */
export const homeLink = (page: Page): Locator =>
  page.getByRole('link').filter({ has: page.getByRole('img', { name: 'OpenMRS Logo' }) }).first();

/**
 * Another patient's chart, inside the app, as a user goes there: O3's "Search patient", her name,
 * and her result in the list drawn as it is typed (Enter would go to O3's search page first).
 * Does not wait for the chart.
 */
export async function searchAndOpen(page: Page, other: Woman): Promise<void> {
  await (await searchResult(page, other)).click();
}
/** O3's "Search patient", her name typed, and her result in the list, not yet followed. */
export async function searchResult(page: Page, other: Woman): Promise<Locator> {
  await page.getByRole('button', { name: 'Search patient' }).click();
  const box = page.getByRole('searchbox', { name: /Search for a patient/ });
  await box.fill(other.name ?? '');
  const result = page.locator(`a[href*="/patient/${other.uuid}/chart"]`).first();
  await expect(result).toBeVisible({ timeout: 30_000 });
  return result;
}

/**
 * Scenario 55's watch: never anything of two women on screen at once.
 *
 * At every frame the browser draws while it is armed, it notes what of each woman is on screen
 * (drawn, not hidden; under O3's dimmed layer still counts): her name (family name, which is hers
 * alone), her identifier (as her banner shows it), her record (its header's time of diagnosis) and,
 * for the first woman, her entry form and a field holding what she typed. A frame holding anything
 * of both women is a mix, and gives one line: what of each, when, under which address, and whether
 * the warning was up. The address is not looked at for the verdict: O3 changes it before it asks.
 *
 * It is armed by the user's own click on a link to the second woman's chart (the move), and stays
 * armed until `disarm` (after "Keep editing" has brought her back) or `stopWatch`. Before the click
 * the second woman's name is in O3's search list beside the first woman's chart: that is her
 * search, not a move, and is not watched.
 */
export interface Marks {
  /** Family name, unique to each made-up woman (both are "Abena"). */
  family: string;
  identifier: string;
  /** Her record's time of diagnosis, as the header's `data-value` has it. */
  diagnosed: string;
}
export async function identifierOf(api: APIRequestContext, w: Woman): Promise<string> {
  const p = await get<{ identifiers: { identifier: string }[] }>(api, `patient/${w.uuid}?v=custom:(identifiers:(identifier))`);
  const id = p.identifiers[0]?.identifier;
  if (!id) throw new Error(`no identifier for ${w.uuid}`);
  return id;
}
export async function watchMix(page: Page, second: Woman, a: Marks & { typed: string }, b: Marks): Promise<void> {
  await page.evaluate(
    ({ secondUuid, a, b }) => {
      const g = window as unknown as { lcgMix: { lines: string[]; armed: boolean; stop: boolean; frames: number } };
      if (g.lcgMix) {
        g.lcgMix.stop = false;
        return;
      }
      g.lcgMix = { lines: [], armed: false, stop: false, frames: 0 };
      const t0 = performance.now();
      document.addEventListener(
        'click',
        (e) => {
          if (e.target instanceof Element && e.target.closest(`a[href*="/patient/${secondUuid}/chart"]`)) g.lcgMix.armed = true;
        },
        true,
      );
      const shown = (e: Element): boolean => (e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: false });
      const any = (sel: string): boolean => Array.from(document.querySelectorAll(sel)).some(shown);
      const of = (m: { family: string; identifier: string; diagnosed: string }, text: string): string[] => {
        const seen: string[] = [];
        if (text.includes(m.family)) seen.push(`name (${m.family})`);
        if (text.includes(m.identifier)) seen.push(`identifier (${m.identifier})`);
        if (any(`[data-labour-care-header-item="diagnosedAt"][data-value="${m.diagnosed}"]`)) seen.push('record');
        return seen;
      };
      const frame = (): void => {
        if (g.lcgMix.stop) return;
        if (g.lcgMix.armed) {
          g.lcgMix.frames += 1;
          const text = document.body.innerText;
          const first = of(a, text);
          if (any('[data-labour-care-panel]')) first.push('an entry form');
          if (Array.from(document.querySelectorAll('input, textarea')).some((e) => shown(e) && (e as HTMLInputElement).value === a.typed))
            first.push(`a field holding ${a.typed}`);
          const second = of(b, text);
          if (first.length > 0 && second.length > 0) {
            const warning = Array.from(document.querySelectorAll('[role="dialog"], [role="alertdialog"]')).some(
              (d) => shown(d) && /Discard changes/.test(d.textContent ?? ''),
            );
            const line = `the first woman's ${first.join(', ')} with the second woman's ${second.join(', ')}, under ${location.pathname}${
              warning ? ', the warning up' : ''
            }`;
            if (!g.lcgMix.lines.some((l) => l.endsWith(line))) g.lcgMix.lines.push(`at ${Math.round(performance.now() - t0)} ms: ${line}`);
          }
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    { secondUuid: second.uuid, a, b },
  );
}
/** Stops watching until the next click on a link to the second woman's chart. */
export const disarm = (page: Page): Promise<void> =>
  page.evaluate(() => {
    (window as unknown as { lcgMix: { armed: boolean } }).lcgMix.armed = false;
  });
/** Stops the watch; gives the mixes seen and how many frames were looked at. */
export const stopWatch = (page: Page): Promise<{ lines: string[]; frames: number }> =>
  page.evaluate(() => {
    const g = window as unknown as { lcgMix: { lines: string[]; stop: boolean; frames: number } };
    g.lcgMix.stop = true;
    return { lines: g.lcgMix.lines, frames: g.lcgMix.frames };
  });
/** The page's visible text (under O3's dimmed layer included). */
export const visibleText = (page: Page): Promise<string> => page.evaluate(() => document.body.innerText);

/** A mark on this very page: a reload, or leaving the site and coming back, wipes it. */
export async function markPage(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { lcgSamePage?: boolean }).lcgSamePage = true;
  });
}
export async function expectSamePage(page: Page): Promise<void> {
  expect(
    await page.evaluate(() => (window as unknown as { lcgSamePage?: boolean }).lcgSamePage),
    'the browser page was not reloaded',
  ).toBe(true);
}
