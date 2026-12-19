// What the browser scenarios share: the site and the backend, the made-up patients, their
// enrolments and records, the made-up clinician, the clock, and the steps on the page. Every name
// used on the page is from "The interface a checks session needs" of the spec, except those listed
// in ../README.md ("Shapes the checks fix"). Laid out as the medication administration record's
// checks are; nothing is imported across modules.
//
// The backend is reached here through Playwright's request context, as test set-up, to read what
// was saved, and to void what a check made. This file is not the module's code. Never a public
// demo server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['ONC_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['O4_BACKEND_URL'] ?? process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['O4_BACKEND_USER'] ?? process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['O4_BACKEND_PASSWORD'] ?? process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/oncology-status';
/** Where the scenarios log in, and where records made through the REST API are. */
export const loginLocation = 'Outpatient Clinic';
/** The test backend's admin, as the forms name the person recording. */
export const adminName = 'Super User';

// The browser's zone: the clinic's clock. Not UTC (the test backend's server is on UTC), so a time
// shown in the server's zone by mistake is caught. No summer time.
export const timezoneId = 'Africa/Nairobi';
const offsetHours = 3;

/** "Today" and "now" of the spec's scenarios: Friday 18 Dec 2026, 10:00. */
export const today = '2026-12-18';
export const nowTime = '10:00';

/** A clinic time as JavaScript reads it. */
export const iso = (ymd: string, hhmm: string): string => `${ymd}T${hhmm}:00.000+03:00`;
/** A clinic time as the backend takes it. */
export const forBackend = (ymd: string, hhmm: string): string => `${ymd}T${hhmm}:00.000+0300`;

/** A time the backend gave back, as `YYYY-MM-DDTHH:MM` on the clinic's clock. */
export function clinic(saved: string): string {
  const ms = Date.parse(saved.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  if (Number.isNaN(ms)) return saved;
  return new Date(ms + offsetHours * 3_600_000).toISOString().slice(0, 16);
}
/** A day the backend gave back (a date, or a date and time at midnight on the server), as `YYYY-MM-DD`. */
export const savedDay = (saved: string | null | undefined): string | null => (saved ? saved.slice(0, 10) : null);

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

// ---- The site's settings ----

/**
 * The settings the spec fixes for the test backend ("The concept for every setting"). The module's
 * own `test-backend/site-settings.json` is read instead when it is there (ONC_SETTINGS names
 * another file); the spec's ids are the fallback.
 */
const specSettings = {
  programUuid: '74982b69-eb10-4bc0-9904-47710cb0cba5',
  states: {
    onTreatment: 'ab8a0c17-b027-439a-9799-4b38891d320f',
    followUp: '8fe5b552-5855-4647-b208-084db9b5b747',
    palliativeCare: 'f1852036-5b7a-4b8e-957a-a654f4aa1c17',
    lostToFollowUp: '5ebcdb32-9751-4a5a-8ed4-d217c940594c',
    died: '2c9c24e4-87e4-48c0-b9a2-819d729cddd3',
  },
  encounterTypeUuid: '50b86211-6e66-4911-934b-438af7b3ab03',
  encounterRoleUuid: 'a0b03050-c99b-11e0-9572-0800200c9a66',
  diagnoses: [116023, 116026, 507, 146825, 146221, 117501].map(ciel),
  deferralReasons: [133069, 112406, 1754, 127750, 5622].map(ciel),
  concepts: {
    diagnosis: ciel(6042),
    diagnosisDate: ciel(159948),
    stage: ciel(160786),
    stageI: ciel(160771),
    stageII: ciel(160774),
    stageIII: ciel(160778),
    stageIV: ciel(160782),
    planName: '65dc2ebb-40f2-4e18-adc9-3b1aac163505',
    intent: ciel(160846),
    curative: ciel(160847),
    palliative: ciel(160849),
    plannedCycles: ciel(167875),
    cycleLength: 'd881ada1-9ccd-468b-ab39-b26781ddfc8f',
    cycleGiven: ciel(166665),
    yes: ciel(1065),
    no: ciel(1066),
    deferralReason: 'a665877a-4512-4485-b68b-cece5bbd3655',
    newDate: ciel(5096),
    otherReason: ciel(5622),
    note: ciel(161011),
    ecog: ciel(160379),
  },
};
export type Settings = typeof specSettings;
export type Status = keyof Settings['states'];

/** ONC_SETTINGS, else the module's own file, found from the folder the checks are run in, upwards. */
function settingsFile(): string | null {
  if (process.env['ONC_SETTINGS']) return process.env['ONC_SETTINGS'];
  for (let dir = process.cwd(); dirname(dir) !== dir; dir = dirname(dir)) {
    const inside = join(dir, 'oncology-status', 'test-backend', 'site-settings.json');
    if (existsSync(inside)) return inside;
    const here = join(dir, 'test-backend', 'site-settings.json');
    if (dir.endsWith('oncology-status') && existsSync(here)) return here;
  }
  return null;
}

/** A group of settings (`states`, `concepts`) from the file, nested or flat (`states.died`). */
function group<K extends 'states' | 'concepts'>(s: Record<string, unknown>, name: K): Settings[K] {
  const out = { ...specSettings[name], ...((s[name] as Record<string, string> | undefined) ?? {}) } as Record<string, string>;
  for (const key of Object.keys(specSettings[name])) {
    const flat = s[`${name}.${key}`];
    if (typeof flat === 'string') out[key] = flat;
  }
  return out as Settings[K];
}

/** The module's settings: its test set-up's file, keyed by the module's name, nested or flat; or the spec's. */
export function settings(): Settings {
  const f = settingsFile();
  if (!f) return specSettings;
  const all = JSON.parse(readFileSync(f, 'utf8')) as Record<string, unknown>;
  const s = (all[moduleName] ?? all) as Record<string, unknown>;
  return { ...specSettings, ...(s as Partial<Settings>), states: group(s, 'states'), concepts: group(s, 'concepts') };
}
export const c = (): Settings['concepts'] => settings().concepts;

/** Sets a setting by its spec name (`deferralReasons`, `states.palliativeCare`), nested or flat. */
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

/** The location logged in at, "Outpatient Clinic". */
export const location = (api: APIRequestContext): Promise<Uuid> =>
  once('location', async () => {
    const l = (await get<Results<Named>>(api, `location?q=${encodeURIComponent(loginLocation)}&v=default`)).results.find((x) => x.display === loginLocation);
    if (!l) throw new Error(`no location "${loginLocation}"`);
    return l;
  });

/** The test backend's encounter type "Vitals" (scenarios 7 and 14). */
const vitalsType = (api: APIRequestContext): Promise<Uuid> =>
  once('vitals', async () => {
    const e = (await get<Results<Named>>(api, 'encountertype?q=Vitals&v=default')).results.find((x) => x.display === 'Vitals');
    if (!e) throw new Error('no encounter type "Vitals"');
    return e;
  });

/** The admin's provider: the session's, else the provider whose person is the admin's. */
export const adminProvider = (api: APIRequestContext): Promise<Uuid> =>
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

export interface Patient {
  uuid: string;
  name: string;
  identifier: string;
}
export interface Clinician {
  provider: string;
  /** The person's name alone, as the page must show it ("Madeup Oncclinician…"). */
  name: string;
  /** The patient identifier of the clinician's person, which the page must not show before the name. */
  identifier: string;
}

/** What this worker made, voided by `voidMadeUp` after each test. */
const made = { patients: [] as Patient[], enrolments: [] as string[], providers: [] as string[] };

async function newPatient(api: APIRequestContext, given: string, family: string, gender: 'F' | 'M', birthdate: string): Promise<Patient> {
  const idType = (await get<Results<Named>>(api, 'patientidentifiertype?v=default')).results.find((x) => x.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (
    await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>(api, 'idgen/identifiersource?v=full')
  ).results.find((s) => s.identifierType.uuid === idType.uuid && s.retired !== true);
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const { identifier } = await post<{ identifier: string }>(api, `idgen/identifiersource/${source.uuid}/identifier`, {});
  const patient = await post<Uuid>(api, 'patient', {
    person: { gender, birthdate, names: [{ givenName: given, familyName: family }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location: (await location(api)).uuid, preferred: true }],
  });
  const p = { uuid: patient.uuid, name: `${given} ${family}`, identifier };
  made.patients.push(p);
  return p;
}

/** "The patient": made up, female, born 14 Mar 1968 (family name `Oncheck` and six random letters). */
export const madeUpPatient = (api: APIRequestContext): Promise<Patient> => newPatient(api, 'Madeup', `Oncheck${letters(6)}`, 'F', '1968-03-14');

/** The made-up clinician who makes "a record": a provider whose person is also a made-up patient. */
export async function madeUpClinician(api: APIRequestContext): Promise<Clinician> {
  const p = await newPatient(api, 'Madeup', `Oncclinician${letters(6)}`, 'M', '1980-07-07');
  const provider = await post<Uuid>(api, 'provider', { person: p.uuid, identifier: `MADEUP-ONC-${letters(8).toUpperCase()}` });
  made.providers.push(provider.uuid);
  return { provider: provider.uuid, name: p.name, identifier: p.identifier };
}

/** Voids what was made: encounters, then enrolments, then patients; then retires the providers. */
export async function voidMadeUp(): Promise<void> {
  if (made.patients.length + made.enrolments.length + made.providers.length === 0) return;
  const api = await backend();
  const reason = encodeURIComponent('made-up, by a check');
  const patients = made.patients.splice(0);
  for (const p of patients) {
    const encounters = (await get<Results<Uuid>>(api, `encounter?patient=${p.uuid}&v=custom:(uuid)`)).results;
    for (const e of encounters) await api.delete(`encounter/${e.uuid}?reason=${reason}`);
  }
  for (const e of made.enrolments.splice(0)) await api.delete(`programenrollment/${e}?reason=${reason}`);
  for (const p of patients) await api.delete(`patient/${p.uuid}?reason=${reason}`);
  for (const pr of made.providers.splice(0)) await api.delete(`provider/${pr}?reason=${reason}`);
  await api.dispose();
}

/** Enrols the patient in the Oncology programme through the REST API, with a first state unless `state` is null. */
export async function enrol(
  api: APIRequestContext,
  p: Patient,
  o: { enrolled?: string; state?: Status | null; from?: string } = {},
): Promise<string> {
  const enrolled = o.enrolled ?? '2026-10-01';
  const state = o.state === undefined ? 'onTreatment' : o.state;
  const e = await post<Uuid>(api, 'programenrollment', {
    patient: p.uuid,
    program: settings().programUuid,
    dateEnrolled: enrolled,
    ...(state ? { states: [{ state: settings().states[state], startDate: o.from ?? enrolled }] } : {}),
  });
  made.enrolments.push(e.uuid);
  return e.uuid;
}

/** Voids an enrolment (scenario 2). */
export async function voidEnrolment(api: APIRequestContext, id: string): Promise<void> {
  const r = await api.delete(`programenrollment/${id}?reason=${encodeURIComponent('made-up, by a check')}`);
  if (!r.ok()) throw new Error(`void enrolment: HTTP ${String(r.status())}`);
}

/** Marks the person dead through the REST API, as O3's own form does (scenario 17). */
export async function markDead(api: APIRequestContext, p: Patient, deathDate: string): Promise<void> {
  await post(api, `person/${p.uuid}`, { dead: true, deathDate, causeOfDeath: ciel(5622) });
}

const split = (ymdhm: string): [string, string] => [ymdhm.slice(0, 10), ymdhm.length > 10 ? ymdhm.slice(11, 16) : '10:00'];

/** One encounter, as "a record": by the clinician, at the location, each observation dated as it. `at` is a day (10:00) or `YYYY-MM-DDTHH:MM`. */
async function addEncounter(
  api: APIRequestContext,
  p: Patient,
  by: Clinician,
  at: string,
  obs: { concept: string; value: unknown }[],
  type = settings().encounterTypeUuid,
): Promise<string> {
  const when = forBackend(...split(at));
  const e = await post<Uuid>(api, 'encounter', {
    patient: p.uuid,
    encounterType: type,
    encounterDatetime: when,
    location: (await location(api)).uuid,
    encounterProviders: [{ provider: by.provider, encounterRole: settings().encounterRoleUuid }],
    obs: obs.map((o) => ({ ...o, person: p.uuid, obsDatetime: when })),
  });
  return e.uuid;
}

/** A plan record ("Made-up plan A", curative, 6 cycles of 21 days unless told), dated at a day (09:00) or a time. */
export function addPlan(
  api: APIRequestContext,
  p: Patient,
  by: Clinician,
  at: string,
  o: { name?: string; intent?: 'curative' | 'palliative'; cycles?: number; length?: number } = {},
): Promise<string> {
  const k = c();
  return addEncounter(api, p, by, at.length === 10 ? `${at}T09:00` : at, [
    { concept: k.planName, value: o.name ?? 'Made-up plan A' },
    { concept: k.intent, value: k[o.intent ?? 'curative'] },
    { concept: k.plannedCycles, value: o.cycles ?? 6 },
    { concept: k.cycleLength, value: o.length ?? 21 },
  ]);
}

/** A cycle record given, at a day (10:00) or a time, with an ECOG grade if told. */
export function addGiven(api: APIRequestContext, p: Patient, by: Clinician, at: string, ecog?: number): Promise<string> {
  const k = c();
  return addEncounter(api, p, by, at, [{ concept: k.cycleGiven, value: k.yes }, ...(ecog === undefined ? [] : [{ concept: k.ecog, value: ecog }])]);
}

/** A cycle record deferred, at a day (10:00) or a time, for a reason (a concept id), to a new date. */
export function addDeferred(api: APIRequestContext, p: Patient, by: Clinician, at: string, reason: string, newDate: string): Promise<string> {
  const k = c();
  return addEncounter(api, p, by, at, [
    { concept: k.cycleGiven, value: k.no },
    { concept: k.deferralReason, value: reason },
    { concept: k.newDate, value: newDate },
  ]);
}

/** An encounter of the test backend's type "Vitals", with an ECOG grade if told. */
export async function addVitals(api: APIRequestContext, p: Patient, by: Clinician, at: string, ecog?: number): Promise<string> {
  return addEncounter(api, p, by, at, ecog === undefined ? [] : [{ concept: c().ecog, value: ecog }], (await vitalsType(api)).uuid);
}

/** Scenario 7's records: a plan 1 Oct (6 × 21); given 1 Oct, 22 Oct, 12 Nov; deferred 3 Dec (neutropaenia, to 10 Dec); given 10 Dec with ECOG 1; Vitals 15 Dec with ECOG 2. */
export async function scenario7(api: APIRequestContext, p: Patient, by: Clinician): Promise<void> {
  await addPlan(api, p, by, '2026-10-01');
  await addGiven(api, p, by, '2026-10-01');
  await addGiven(api, p, by, '2026-10-22');
  await addGiven(api, p, by, '2026-11-12');
  await addDeferred(api, p, by, '2026-12-03', ciel(133069), '2026-12-10');
  await addGiven(api, p, by, '2026-12-10', 1);
  await addVitals(api, p, by, '2026-12-15', 2);
}

/** Scenario 8's first case: a plan 1 Oct (6 × 21); given 1 Oct, 22 Oct and 23 Nov (24 Nov with `last`). */
export async function scenario8(api: APIRequestContext, p: Patient, by: Clinician, last = '2026-11-23'): Promise<void> {
  await addPlan(api, p, by, '2026-10-01');
  await addGiven(api, p, by, '2026-10-01');
  await addGiven(api, p, by, '2026-10-22');
  await addGiven(api, p, by, last);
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
  location: Uuid | null;
  visit: Uuid | null;
  form: Uuid | null;
  encounterProviders: { provider: Uuid; encounterRole: Uuid }[];
  obs: SavedObs[];
}

/** The patient's encounters of `encounterTypeUuid` as the backend has them, oldest first. */
export async function savedRecords(api: APIRequestContext, p: Patient): Promise<SavedEncounter[]> {
  const v =
    'custom:(uuid,encounterDatetime,location:(uuid),visit:(uuid),form:(uuid),encounterProviders:(provider:(uuid),encounterRole:(uuid)),obs:(uuid,concept:(uuid),value,obsDatetime))';
  const all = (await get<Results<SavedEncounter>>(api, `encounter?patient=${p.uuid}&encounterType=${settings().encounterTypeUuid}&v=${v}`)).results;
  return [...all].sort((a, b) => Date.parse(clinic(a.encounterDatetime)) - Date.parse(clinic(b.encounterDatetime)));
}

/**
 * A saved encounter's observations, each as `[concept id, value]`, sorted: a coded answer as its
 * concept id, a date as `YYYY-MM-DD`, a number and a text as themselves.
 */
export function observations(e: SavedEncounter): [string, unknown][] {
  return e.obs
    .map((o): [string, unknown] => {
      const v = o.value as unknown;
      if (v && typeof v === 'object' && 'uuid' in v) return [o.concept.uuid, (v as Uuid).uuid];
      if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}(T|$)/.test(v) && [c().diagnosisDate, c().newDate].includes(o.concept.uuid)) return [o.concept.uuid, v.slice(0, 10)];
      return [o.concept.uuid, v];
    })
    .sort((a, b) => a[0].localeCompare(b[0]));
}
/** Expected observations, sorted as `observations` gives them. */
export const obsList = (...pairs: [string, unknown][]): [string, unknown][] => [...pairs].sort((a, b) => a[0].localeCompare(b[0]));

/**
 * The one new encounter of the type, against those there were before, as "What is saved" says the
 * three forms save one: at `at` on the clinic's clock, at the location logged in at, with the
 * admin's provider under `encounterRoleUuid`, no visit, no form, each observation dated as it.
 */
export async function newRecord(api: APIRequestContext, p: Patient, before: SavedEncounter[], at: string): Promise<SavedEncounter> {
  const known = new Set(before.map((e) => e.uuid));
  const saved = await savedRecords(api, p);
  expect(saved, `${String(before.length + 1)} encounter(s) of the type`).toHaveLength(before.length + 1);
  const fresh = saved.filter((e) => !known.has(e.uuid));
  expect(fresh, 'one new encounter of the type').toHaveLength(1);
  const e = fresh[0]!;
  expect(clinic(e.encounterDatetime), 'the time saved (F2)').toBe(at);
  expect(e.location?.uuid, 'the session location').toBe((await location(api)).uuid);
  expect(e.visit, 'no visit').toBeNull();
  expect(e.form, 'no form').toBeNull();
  expect(
    e.encounterProviders.map((x) => [x.provider.uuid, x.encounterRole.uuid]),
    "the admin's provider under encounterRoleUuid",
  ).toEqual([[(await adminProvider(api)).uuid, settings().encounterRoleUuid]]);
  for (const o of e.obs) {
    expect(Date.parse(clinic(o.obsDatetime)), 'each observation dated as its encounter').toBe(Date.parse(clinic(e.encounterDatetime)));
  }
  return e;
}

export interface SavedState {
  uuid: string;
  startDate: string;
  endDate: string | null;
  voided?: boolean;
  state: Uuid;
}
export interface SavedEnrolment {
  uuid: string;
  dateCompleted: string | null;
  states: SavedState[];
}
/** An enrolment as the backend has it, with its states that are not voided. */
export async function savedEnrolment(api: APIRequestContext, id: string): Promise<SavedEnrolment> {
  const e = await get<SavedEnrolment>(api, `programenrollment/${id}?v=custom:(uuid,dateCompleted,states:(uuid,startDate,endDate,voided,state:(uuid)))`);
  return { ...e, states: e.states.filter((s) => s.voided !== true) };
}
/** An enrolment's states as `[status, start, end]`, by start. */
export function statesOf(e: SavedEnrolment): [string, string | null, string | null][] {
  const byId = new Map(Object.entries(settings().states).map(([k, v]) => [v, k]));
  return e.states
    .map((s): [string, string | null, string | null] => [byId.get(s.state.uuid) ?? s.state.uuid, savedDay(s.startDate), savedDay(s.endDate)])
    .sort((a, b) => `${a[1] ?? ''}${a[2] ?? '9'}`.localeCompare(`${b[1] ?? ''}${b[2] ?? '9'}`));
}
/** Whether the person is marked dead, and when. */
export async function savedPerson(api: APIRequestContext, p: Patient): Promise<{ dead: boolean; deathDate: string | null }> {
  const r = await get<{ person: { dead: boolean; deathDate: string | null } }>(api, `patient/${p.uuid}?v=custom:(uuid,person:(dead,deathDate))`);
  return r.person;
}

// ---- The page ----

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

export const onc = (page: Page): Locator => page.locator('[data-onc]');
export const notEnrolled = (page: Page): Locator => onc(page).locator('[data-onc-not-enrolled]');
export const completed = (page: Page): Locator => onc(page).locator('[data-onc-completed]');
export const statusCard = (page: Page): Locator => onc(page).locator('[data-onc-status]');
export const diagnosisCard = (page: Page): Locator => onc(page).locator('[data-onc-diagnosis]');
export const planLine = (page: Page): Locator => onc(page).locator('[data-onc-plan]');
export const courseLine = (page: Page): Locator => onc(page).locator('[data-onc-course]');
export const nextLine = (page: Page): Locator => onc(page).locator('[data-onc-next]');
export const cycleRows = (page: Page): Locator => onc(page).locator('tr[data-onc-cycle]');
export const ecogCard = (page: Page): Locator => onc(page).locator('[data-onc-ecog]');
export const action = (page: Page, name: Form): Locator => onc(page).locator(`[data-onc-action="${name}"]`);
export const anyAction = (page: Page): Locator => onc(page).locator('[data-onc-action]');
export const missingSetting = (page: Page): Locator => onc(page).locator('[data-onc-missing-setting]');
/** Every card and line of a ready page, to say none is there. */
export const anyCard = (page: Page): Locator =>
  onc(page).locator('[data-onc-status], [data-onc-diagnosis], [data-onc-plan], [data-onc-course], [data-onc-next], tr[data-onc-cycle], [data-onc-ecog], [data-onc-completed]');

export type Form = 'diagnosis' | 'plan' | 'cycle' | 'status';
export const form = (page: Page, name: Form): Locator => page.locator(`[data-onc-form="${name}"]`);
export const anyForm = (page: Page): Locator => page.locator('[data-onc-form]');
export const field = (f: Locator, name: string): Locator => f.locator(`[data-onc-field="${name}"]`);
export const fieldError = (f: Locator, name: string): Locator => f.locator(`[data-onc-field-error="${name}"]`);
export const recordedBy = (f: Locator): Locator => f.locator('[data-onc-recorded-by]');
export const noProvider = (f: Locator): Locator => f.locator('[data-onc-no-provider]');
export const replaces = (f: Locator): Locator => f.locator('[data-onc-replaces]');
export const cycleNumber = (f: Locator): Locator => f.locator('[data-onc-cycle-number]');
export const saveButton = (f: Locator): Locator => f.locator('[data-onc-save]');
export const cancelButton = (f: Locator): Locator => f.locator('[data-onc-cancel]');
export const saveFailed = (page: Page): Locator => page.locator('[data-onc-save-failed]');

/** The chart's address for a page of it. */
export const chartUrl = (p: Patient, path = 'oncology-status'): string => `${siteUrl}patient/${p.uuid}/chart/${path}`;

/** Fixes the browser's clock at a clinic time (18 Dec 2026 10:00 unless told). */
export async function clockAt(page: Page, ymd = today, hhmm = nowTime): Promise<void> {
  await page.clock.setFixedTime(new Date(iso(ymd, hhmm)));
}

/** Fixes the clock (18 Dec 2026 10:00) and opens the patient's oncology status page. */
export async function open(page: Page, p: Patient): Promise<void> {
  await clockAt(page);
  await page.goto(chartUrl(p));
  await settled(page);
}

/** The page has read what it reads. */
export async function settled(page: Page): Promise<void> {
  await expect(onc(page)).toBeVisible({ timeout: 60_000 });
  await expect(onc(page)).not.toHaveAttribute('data-state', 'loading', { timeout: 30_000 });
}

/** The page is ready, read from the backend. */
export async function ready(page: Page): Promise<void> {
  await settled(page);
  await expect(onc(page)).toHaveAttribute('data-state', 'ready');
}

/** Each attribute of an element, as the spec names it (`data-` is added). */
export async function expectAttrs(l: Locator, attrs: Record<string, string>, what = ''): Promise<void> {
  await expect(l, what).toHaveCount(1);
  for (const [k, v] of Object.entries(attrs)) await expect(l, `${what} data-${k}`).toHaveAttribute(`data-${k}`, v);
}

/** Which actions the page offers, as the names F1 gives them. */
export async function expectActions(page: Page, offered: Form[]): Promise<void> {
  for (const name of ['diagnosis', 'plan', 'cycle', 'status'] as const) {
    await expect(action(page, name), `${name} ${offered.includes(name) ? 'offered' : 'not offered'}`).toHaveCount(offered.includes(name) ? 1 : 0);
  }
}

/** The cycle table's rows, each as its attributes. */
export function rowsOf(page: Page): Promise<Record<string, string>[]> {
  return cycleRows(page).evaluateAll((rs) =>
    rs.map((r) => ({
      number: r.getAttribute('data-number') ?? 'MISSING',
      day: r.getAttribute('data-day') ?? 'MISSING',
      outcome: r.getAttribute('data-outcome') ?? 'MISSING',
      reason: r.getAttribute('data-reason') ?? 'MISSING',
      newDate: r.getAttribute('data-new-date') ?? 'MISSING',
      ecog: r.getAttribute('data-ecog') ?? 'MISSING',
      by: r.getAttribute('data-by') ?? 'MISSING',
    })),
  );
}

/** Opens a side panel from its action, and gives it. */
export async function openForm(page: Page, name: Form): Promise<Locator> {
  await action(page, name).click();
  const f = form(page, name);
  await expect(f).toBeVisible({ timeout: 30_000 });
  return f;
}

/** The input inside a field (the attribute may be on the input or on what holds it). */
async function inputOf(f: Locator): Promise<Locator> {
  const tag = await f.first().evaluate((e) => e.tagName);
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) ? f.first() : f.locator('input, select, textarea').first();
}

/** Types into a text or number field, as a user would, and leaves it. */
export async function typeInto(f: Locator, text: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill('');
  if (text !== '') await input.fill(text);
  await input.press('Tab');
}

/** A field's value as its input holds it. */
export const valueOf = async (f: Locator): Promise<string> => (await inputOf(f)).inputValue();

const dmy = (ymd: string): string => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}/${ymd.slice(0, 4)}`;
const mdy = (ymd: string): string => `${ymd.slice(5, 7)}/${ymd.slice(8, 10)}/${ymd.slice(0, 4)}`;

/**
 * Types a day into a date field in the form its input shows: `YYYY-MM-DD` for a native date
 * input; otherwise by its placeholder (`dd/mm/yyyy`, `mm/dd/yyyy`, `yyyy-mm-dd`), else by the
 * form of the value it holds (a date starting as today, 18 Dec, tells the order), else dd/mm/yyyy,
 * O3's own.
 */
export async function typeDate(f: Locator, ymd: string): Promise<void> {
  const input = await inputOf(f);
  if ((await input.getAttribute('type')) === 'date') {
    await input.fill(ymd);
    await input.press('Tab');
    return;
  }
  const placeholder = ((await input.getAttribute('placeholder')) ?? '').toLowerCase();
  const current = await input.inputValue();
  let text = dmy(ymd);
  if (/^y{4}-m{2}-d{2}$/.test(placeholder) || /^\d{4}-\d{2}-\d{2}$/.test(current)) text = ymd;
  else if (/^m{1,2}\/d{1,2}/.test(placeholder) || /^12\/18\/2026$/.test(current)) text = mdy(ymd);
  await input.fill('');
  await input.fill(text);
  await input.press('Tab');
}

/** A date field holds a day, in any of the forms `typeDate` writes. */
export async function expectDate(f: Locator, ymd: string): Promise<void> {
  const input = await inputOf(f);
  await expect(input).toHaveValue(new RegExp(`^(${ymd}|${dmy(ymd)}|${mdy(ymd)})$`));
}

/**
 * Chooses a value in a field whose values the spec names (`curative`, `deferred`, `II`, `followUp`,
 * `1`, a concept id): a radio button or other input with that `value` (its `label` clicked when
 * it has one), else an element with `data-value`, else an option of a `select`, else (with words
 * given) an item of a list box by its words.
 */
export async function pick(f: Locator, value: string, words?: string | RegExp): Promise<void> {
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
  const own = await inputOf(f);
  if ((await own.evaluate((e) => e.tagName)) === 'SELECT') {
    const values = await own.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
    if (values.includes(value) || words === undefined) await own.selectOption({ value });
    else {
      const labels = await own.locator('option').evaluateAll((os) => os.map((o) => (o.textContent ?? '').trim()));
      const label = labels.find((l) => (typeof words === 'string' ? l === words : words.test(l)));
      await own.selectOption({ label: label ?? String(words) });
    }
    return;
  }
  if (words === undefined) throw new Error(`no way to choose ${value} in the field`);
  await opener(f).click();
  await f.page().getByRole('option', { name: words }).first().click();
}

/** What opens a list box: the field's own button, combobox or input. */
const opener = (f: Locator): Locator => f.locator('[role="combobox"], button, input').first();

/**
 * The values a choice field offers: its inputs' values, its `data-value`s, or its options; for a
 * list box, it is opened, its items read and each named by the value whose words match it (`words`),
 * then closed.
 */
export async function offered(f: Locator, words: Record<string, RegExp> = {}): Promise<string[]> {
  const inputs = await f.locator('input[type="radio"][value], input[type="checkbox"][value]').evaluateAll((is) => is.map((i) => (i as HTMLInputElement).value));
  if (inputs.length > 0) return inputs.sort();
  const buttons = await f.locator('[data-value]').evaluateAll((bs) => bs.map((b) => b.getAttribute('data-value') ?? ''));
  if (buttons.length > 0) return buttons.sort();
  const options = (await f.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value))).filter((v) => v !== '');
  if (options.length > 0) return options.sort();
  await opener(f).click();
  const items = f.page().getByRole('option').filter({ visible: true });
  await expect(items.first()).toBeVisible();
  const texts = (await items.allTextContents()).map((t) => t.trim());
  await opener(f).click();
  return texts.map((t) => Object.entries(words).find(([, re]) => re.test(t))?.[0] ?? t).sort();
}

/** The five statuses' words, for a list box. */
export const STATUS_WORDS: Record<string, RegExp> = {
  onTreatment: /^On treatment$/,
  followUp: /^In follow-up$/,
  palliativeCare: /^Palliative care$/,
  lostToFollowUp: /^Lost to follow-up$/,
  died: /^Died$/,
};
/** The ECOG grades' words, for a list box: each starts with its grade. */
export const GRADE_WORDS: Record<string, RegExp> = Object.fromEntries([0, 1, 2, 3, 4, 5].map((g) => [String(g), new RegExp(`^(ECOG )?${String(g)}(\\b|$)`)]));

/** Whether a field's value is chosen: the input with that value checked, the element pressed, the select holding it, or its words shown. */
export async function expectPicked(f: Locator, value: string, words?: string | RegExp): Promise<void> {
  const input = f.locator(`input[value="${value}"]`);
  if ((await input.count()) > 0) return expect(input.first()).toBeChecked();
  const button = f.locator(`[data-value="${value}"]`);
  if ((await button.count()) > 0) return expect(button.first()).toHaveAttribute('aria-pressed', 'true');
  const own = await inputOf(f);
  if ((await own.evaluate((e) => e.tagName)) === 'SELECT') {
    if ((await own.inputValue()) === value) return;
    return expect(own.locator('option:checked')).toHaveText(words ?? value);
  }
  if (words !== undefined) {
    const shown = `${await own.inputValue().catch(() => '')} ${(await f.first().textContent()) ?? ''}`;
    if (typeof words === 'string') expect(shown, `the field shows ${words}`).toContain(words);
    else expect(shown, `the field shows ${String(words)}`).toMatch(words);
    return;
  }
  await expect(own).toHaveValue(value);
}

/** A field refused: the panel names it and why, and Save is off. */
export async function expectRefused(f: Locator, name: string, reason: string): Promise<void> {
  await expect(fieldError(f, name), `${name} refused as ${reason}`).toBeVisible();
  await expect(fieldError(f, name)).toHaveAttribute('data-reason', reason);
  await expect(saveButton(f), 'Save is off').toBeDisabled();
}
/** A field not refused. */
export const expectNotRefused = (f: Locator, name: string): Promise<void> => expect(fieldError(f, name), `${name} not refused`).toHaveCount(0);

/** Saves the side panel and waits for it to close and the page to read the backend again. */
export async function save(page: Page, f: Locator): Promise<void> {
  await expect(saveButton(f)).toBeEnabled();
  await saveButton(f).click();
  await expect(anyForm(page)).toHaveCount(0, { timeout: 30_000 });
  await ready(page);
}

/** A text as a pattern that allows any spacing between its words (the page may split them across elements). */
export function loosely(text: string): RegExp {
  return new RegExp(
    text
      .split(/\s+/)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('\\s*'),
  );
}

/** Cancels a side panel, through O3's warning when it raises one, and waits for it to close. */
export async function cancel(page: Page, f: Locator): Promise<void> {
  await cancelButton(f).click();
  const warned = await discardWarning(page)
    .waitFor({ state: 'visible', timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
  if (warned) await discardChanges(page).click();
  await expect(anyForm(page)).toHaveCount(0, { timeout: 30_000 });
}

/** Every input's value and tick in a form, to compare before and after. */
export async function formValues(f: Locator): Promise<string[]> {
  return f
    .locator('input, select, textarea')
    .evaluateAll((is) => is.map((i) => `${(i as HTMLInputElement).name}|${(i as HTMLInputElement).value}|${String((i as HTMLInputElement).checked)}`));
}

/** The chart's left menu. */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });
/** The chart's left-menu entry, "Oncology status". */
export const chartEntry = (page: Page): Locator => leftMenu(page).getByRole('link', { name: 'Oncology status', exact: true });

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

/** The grade words of P1, for the performance card. */
export const ECOG_WORDS: Record<number, string> = {
  0: 'Fully active, able to carry on all pre-disease performance without restriction.',
  1: 'Restricted in physically strenuous activity but ambulatory and able to carry out work of a light or sedentary nature.',
  2: 'Ambulatory and capable of all self-care but unable to carry out any work activities; up and about more than 50% of waking hours.',
  3: 'Capable of only limited self-care; confined to bed or chair more than 50% of waking hours.',
  4: 'Completely disabled; cannot carry on any self-care; totally confined to bed or chair.',
};
