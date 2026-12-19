// Where the checks find the module's clinical and data folders, and the shapes they give them.
//
// The module is the folder named by MG_MODULE_DIR, or this module's own folder when it is not set.
// Only what "The interface a checks session needs" of the spec names is imported: time.ts,
// identity.ts, status.ts, admission.ts, release.ts, stay.ts, compartments.ts, lists.ts and chart.ts
// in src/clinical/, mortuary.ts in src/data/, bodies.ts in src/data/mock/, and the names they
// export there. Each test file loads only the files it needs, so a missing file fails its own tests
// and no others.
//
// The shapes below are the spec's, written out here in one place, so that if the builder's differ,
// the difference is in this file and is said in ../README.md. Every person, body and value is made
// up (the spec's starting list).
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['MG_MODULE_DIR'] ?? ownModuleDir);

// The module's files are bundled by the foundation's build, so they may import each other without
// the `.ts` ending. Node's own loader does not guess endings: this hook tries `.ts`, `.tsx` and
// `/index.ts` for a relative import that is not found as written. It changes nothing else.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (!specifier.startsWith('.')) throw error;
      for (const ending of ['.ts', '.tsx', '/index.ts']) {
        try {
          return next(specifier + ending, context);
        } catch {
          // try the next ending
        }
      }
      throw error;
    }
  },
});

// ---- The tab's storage, for the data folder ----

/** `sessionStorage` as a browser tab has it, in memory. Node has none. */
export class MemoryStorage {
  #items = new Map<string, string>();
  get length(): number {
    return this.#items.size;
  }
  clear(): void {
    this.#items.clear();
  }
  getItem(key: string): string | null {
    return this.#items.has(key) ? (this.#items.get(key) as string) : null;
  }
  key(i: number): string | null {
    return [...this.#items.keys()][i] ?? null;
  }
  removeItem(key: string): void {
    this.#items.delete(key);
  }
  setItem(key: string, value: string): void {
    this.#items.set(key, String(value));
  }
}
const g = globalThis as Record<string, unknown>;
if (g['sessionStorage'] === undefined) g['sessionStorage'] = new MemoryStorage();
// A data folder that reaches the storage as `window.sessionStorage` finds it too.
if (g['window'] === undefined) g['window'] = globalThis;
export const storage = (): MemoryStorage => g['sessionStorage'] as MemoryStorage;
/** The key the spec gives the mock in the tab's storage. */
export const STORAGE_KEY = 'o4-morgue-mock';

async function loadFile(path: string[], fresh = ''): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', ...path)).href + fresh)) as Record<string, unknown>;
}

// ---- The shapes the spec gives (dates `YYYY-MM-DD`, date-times `YYYY-MM-DDTHH:MM`) ----

export type Status = 'awaiting' | 'admitted' | 'released';
export const STATUSES: Status[] = ['awaiting', 'admitted', 'released'];
export type Action = 'admit' | 'release';
export const ACTIONS: Action[] = ['admit', 'release'];
export type Offered = Action | 'view';
export type Sex = 'F' | 'M' | 'O' | 'U';
export type ChartState = 'notDeceased' | 'notInMortuary' | Status;
export type ChartAction = 'admitToMortuary' | 'admit' | 'release';
export type Band = 'short' | 'medium' | 'long';

export interface Deceased {
  key: string;
  uuid: string | null;
  name: string;
  identifier: string;
  sex: Sex;
  age: number | null;
}
export interface Collector {
  name: string;
  relationshipId: string;
  relationshipOther: string | null;
  idNumber: string;
  phone: string;
}
export interface Body {
  id: string;
  number: number;
  deceased: Deceased;
  deathAt: string | null;
  cause: string | null;
  placeOfDeathId: string | null;
  notifiedAt: string;
  notifiedBy: string;
  status: Status;
  admittedAt: string | null;
  admittedBy: string | null;
  compartmentId: string | null;
  tagNumber: string | null;
  policeCase: boolean;
  policeReference: string | null;
  admissionNote: string | null;
  releasedAt: string | null;
  releasedBy: string | null;
  collector: Collector | null;
  permitNumber: string | null;
  policeCleared: boolean | null;
  releaseNote: string | null;
}
export interface Compartment {
  id: string;
  name: string;
  capacity: number;
}
export interface Option {
  id: string;
  label: string;
}
export interface MortuarySettings {
  compartments: Compartment[];
  placesOfDeath: Option[];
  relationships: Option[];
  otherRelationship: string;
  requireBurialPermit: boolean;
}
export interface AdmissionCandidate {
  compartmentId: string | null;
  admittedAt: string | null;
  tagNumber: string;
  placeOfDeathId: string | null;
  policeCase: boolean;
  policeReference: string;
  note: string;
}
export interface ReleaseCandidate {
  releasedAt: string | null;
  collectorName: string;
  relationshipId: string | null;
  relationshipOther: string;
  idNumber: string;
  phone: string;
  permitNumber: string;
  policeCleared: boolean;
  note: string;
}
export type Reason = 'required' | 'full' | 'beforeDeath' | 'future' | 'duplicate' | 'beforeAdmission' | 'invalid';
export interface Refusal {
  field: string;
  reason: Reason;
  with?: string;
}
export interface AdmissionContext {
  body: { id: string | null; deathAt: string | null };
  bodies: Body[];
  compartments: Compartment[];
  now: string;
}
export interface ReleaseContext {
  body: { admittedAt: string; policeCase: boolean };
  otherRelationship: string;
  requireBurialPermit: boolean;
  now: string;
}
export interface Transition {
  rule: string;
  from: Status;
  action: Action;
  to: Status | null;
}
export interface Occupancy {
  compartmentId: string;
  name: string;
  capacity: number;
  held: number;
  free: number;
  state: 'over' | 'full' | 'empty' | 'available';
  bodyIds: string[];
}
export interface Totals {
  awaiting: number;
  held: number;
  places: number;
  free: number;
  releasedLast7Days: number;
}
export interface Death {
  dead: boolean;
  deathAt: string | null;
  cause: string | null;
}
export interface ChartPatient {
  uuid: string;
  name: string;
  identifier: string;
  sex: Sex;
  birthDate: string | null;
}

// ---- src/clinical/ ----

export async function timeFns() {
  const m = await loadFile(['clinical', 'time.ts']);
  return {
    addMinutes: m['addMinutes'] as (dateTime: string, minutes: number) => string,
    minutesBetween: m['minutesBetween'] as (from: string, to: string) => number,
    daysBetweenDates: m['daysBetweenDates'] as (a: string, b: string) => number,
    formatDuration: m['formatDuration'] as (minutes: number) => string,
  };
}

export async function identityFns() {
  const m = await loadFile(['clinical', 'identity.ts']);
  return { ageInYears: m['ageInYears'] as (birthDate: string | null, onDate: string) => number | null };
}

export async function statusFns() {
  const m = await loadFile(['clinical', 'status.ts']);
  return {
    TRANSITIONS: m['TRANSITIONS'] as Transition[],
    nextStatus: m['nextStatus'] as (from: Status, action: Action) => Status | null,
    ruleFor: m['ruleFor'] as (from: Status, action: Action) => string,
    actionsFor: m['actionsFor'] as (body: Body) => Offered[],
  };
}

export async function admissionFns() {
  const m = await loadFile(['clinical', 'admission.ts']);
  return { admissionRefusals: m['admissionRefusals'] as (candidate: AdmissionCandidate, context: AdmissionContext) => Refusal[] };
}

export async function releaseFns() {
  const m = await loadFile(['clinical', 'release.ts']);
  return {
    releaseRefusals: m['releaseRefusals'] as (candidate: ReleaseCandidate, context: ReleaseContext) => Refusal[],
    isValidPhone: m['isValidPhone'] as (text: string) => boolean,
  };
}

export async function stayFns() {
  const m = await loadFile(['clinical', 'stay.ts']);
  return {
    daysHeld: m['daysHeld'] as (admittedAt: string, until: string) => number,
    STAY_BANDS: m['STAY_BANDS'] as { band: Band; from: number; to: number | null }[],
    stayBand: m['stayBand'] as (days: number) => Band,
  };
}

export async function compartmentFns() {
  const m = await loadFile(['clinical', 'compartments.ts']);
  return {
    occupancy: m['occupancy'] as (bodies: Body[], compartments: Compartment[]) => Occupancy[],
    totals: m['totals'] as (bodies: Body[], compartments: Compartment[], today: string) => Totals,
  };
}

export async function listFns() {
  const m = await loadFile(['clinical', 'lists.ts']);
  return {
    awaitingList: m['awaitingList'] as (bodies: Body[]) => Body[],
    admittedList: m['admittedList'] as (bodies: Body[], compartments: Compartment[]) => Body[],
    releasedList: m['releasedList'] as (bodies: Body[]) => Body[],
  };
}

export async function chartFns() {
  const m = await loadFile(['clinical', 'chart.ts']);
  return {
    chartState: m['chartState'] as (death: Death, body: Body | null) => { state: ChartState; deathMismatch: boolean },
    chartActions: m['chartActions'] as (state: ChartState) => ChartAction[],
  };
}

// ---- src/data/ ----

/** The options the data folder's changes take: `{ by, now, settings? }`. */
export type DataOptions = { by: string; now: string; settings?: MortuarySettings };

export interface DataFolder {
  listBodies: () => Promise<Body[]>;
  bodyOfPatient: (patientUuid: string) => Promise<Body | null>;
  admit: (id: string, candidate: AdmissionCandidate, o: DataOptions) => Promise<Body>;
  admitFromChart: (patient: ChartPatient, death: Death, candidate: AdmissionCandidate, o: DataOptions) => Promise<Body>;
  release: (id: string, candidate: ReleaseCandidate, o: DataOptions) => Promise<Body>;
  resetMock: (load?: string) => Promise<unknown>;
  seedBodies: (load: string) => Body[];
}

/**
 * The data folder: `src/data/mortuary.ts` and `src/data/mock/bodies.ts`. With `fresh`,
 * `mortuary.ts` is loaded again as a new copy (its own memory empty), so that what it gives can only
 * have come from the tab's storage.
 */
export async function dataFolder(fresh = ''): Promise<DataFolder> {
  const mortuary = await loadFile(['data', 'mortuary.ts'], fresh);
  const bodies = await loadFile(['data', 'mock', 'bodies.ts']);
  const pick = <K extends keyof DataFolder>(k: K): DataFolder[K] => mortuary[k] as DataFolder[K];
  return {
    listBodies: pick('listBodies'),
    bodyOfPatient: pick('bodyOfPatient'),
    admit: pick('admit'),
    admitFromChart: pick('admitFromChart'),
    release: pick('release'),
    resetMock: pick('resetMock'),
    seedBodies: bodies['seedBodies'] as DataFolder['seedBodies'],
  };
}

// ---- Made-up values and the settings' defaults ----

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
export const OTHER = REL.other;

export const COMPARTMENTS: Compartment[] = [
  { id: 'MC-01', name: 'Compartment 1', capacity: 3 },
  { id: 'MC-02', name: 'Compartment 2', capacity: 3 },
  { id: 'MC-03', name: 'Compartment 3', capacity: 3 },
  { id: 'MC-04', name: 'Compartment 4', capacity: 3 },
];

/** The settings' defaults, as the spec's settings table gives them. */
export const SETTINGS: MortuarySettings = {
  compartments: COMPARTMENTS,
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
  otherRelationship: OTHER,
  requireBurialPermit: true,
};

/** "Load" and "now" of the spec's scenarios: Monday 21 Dec 2026, 10:30 on the clinic's clock. */
export const LOAD = '2026-12-21T10:30';
export const D = '2026-12-21';

/** A day `n` days after (or before) another. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** A date-time `n` minutes after (or before) another (the checks' own arithmetic, on the clinic's clock). */
export function plus(t: string, n: number): string {
  return new Date(Date.parse(`${t}:00Z`) + n * 60_000).toISOString().slice(0, 16);
}

const ATTENDANT = 'Attendant Mock C';
const NURSE = 'Nurse Mock B';
const CLINICIAN = 'Clinician Mock A';

/** A body: awaiting, with nothing recorded after notification, unless told. */
export function body(x: Partial<Body> & { id: string }): Body {
  const number = x.number ?? Number(x.id.replace(/\D/g, ''));
  const identifier = `MOCK-9${String(number).padStart(3, '0')}`;
  return {
    number,
    deceased: { key: identifier, uuid: null, name: 'Made-up Checkpatient', identifier, sex: 'F', age: 60 },
    deathAt: '2026-12-20T08:00',
    cause: null,
    placeOfDeathId: PLACE.hospital,
    notifiedAt: '2026-12-20T08:30',
    notifiedBy: NURSE,
    status: 'awaiting',
    admittedAt: null,
    admittedBy: null,
    compartmentId: null,
    tagNumber: null,
    policeCase: false,
    policeReference: null,
    admissionNote: null,
    releasedAt: null,
    releasedBy: null,
    collector: null,
    permitNumber: null,
    policeCleared: null,
    releaseNote: null,
    ...x,
  };
}
/** An admitted body in a compartment, with a tag, admitted at a time. */
export const held = (id: string, compartmentId: string, admittedAt: string, tagNumber = `T-${id}`, x: Partial<Body> = {}): Body =>
  body({ id, status: 'admitted', compartmentId, admittedAt, admittedBy: ATTENDANT, tagNumber, deathAt: plus(admittedAt, -90), notifiedAt: plus(admittedAt, -60), ...x });
/** A released body, released at a time. */
export const gone = (id: string, releasedAt: string, x: Partial<Body> = {}): Body =>
  held(id, 'MC-01', plus(releasedAt, -1440), `T-${id}`, {
    status: 'released',
    releasedAt,
    releasedBy: ATTENDANT,
    collector: { name: 'Made-up Mockrelative', relationshipId: REL.child, relationshipOther: null, idNumber: 'MOCKID-00001', phone: '0700 000 999' },
    permitNumber: 'BP-MOCK-0001',
    ...x,
  });

const dc = (name: string, identifier: string, sex: Sex, age: number): Deceased => ({ key: identifier, uuid: null, name, identifier, sex, age });

/** The spec's made-up starting list ("The made-up starting list"), dated from `load`: D is load's date, times as written. */
export function seed(load = LOAD): Body[] {
  const d = load.slice(0, 10);
  const at = (days: number, time: string): string => `${addDays(d, days)}T${time}`;
  const notified = (id: string, deceased: Deceased, deathAt: string, placeOfDeathId: string, cause: string | null, notifiedAt: string, notifiedBy: string): Body =>
    body({ id, deceased, deathAt, placeOfDeathId, cause, notifiedAt, notifiedBy });
  const admitted = (b: Body, admittedAt: string, compartmentId: string, tagNumber: string, policeReference: string | null = null): Body => ({
    ...b,
    status: 'admitted',
    admittedAt,
    admittedBy: ATTENDANT,
    compartmentId,
    tagNumber,
    policeCase: policeReference !== null,
    policeReference,
    admissionNote: null,
  });
  const { hospital: H, broughtInDead: B, home: Hm } = PLACE;
  return [
    notified('MB-01', dc('Asha Mockpatient', 'MOCK-3001', 'F', 71), at(0, '06:50'), H, 'Congestive heart failure', at(0, '07:10'), NURSE),
    notified('MB-02', dc('Kassim Mockpatient', 'MOCK-3002', 'M', 38), at(0, '09:40'), B, null, at(0, '09:55'), CLINICIAN),
    admitted(notified('MB-03', dc('Fatuma Mockpatient', 'MOCK-3003', 'F', 84), at(-1, '20:30'), H, 'Pneumonia', at(-1, '20:45'), NURSE), at(-1, '22:15'), 'MC-01', 'T-1203'),
    admitted(notified('MB-04', dc('Joseph Mockpatient', 'MOCK-3004', 'M', 59), at(-2, '11:05'), H, 'Stroke', at(-2, '11:20'), NURSE), at(-2, '12:40'), 'MC-01', 'T-1198'),
    admitted(notified('MB-05', dc('Grace Mockpatient', 'MOCK-3005', 'F', 45), at(-5, '03:20'), H, 'Cervical cancer', at(-5, '03:40'), NURSE), at(-5, '05:00'), 'MC-02', 'T-1187'),
    admitted(notified('MB-06', dc('Daudi Mockpatient', 'MOCK-3006', 'M', 27), at(-9, '23:10'), B, null, at(-9, '23:30'), CLINICIAN), at(-8, '00:30'), 'MC-03', 'T-1160', 'OB/112/2026'),
    admitted(notified('MB-07', dc('Halima Mockpatient', 'MOCK-3007', 'F', 63), at(-3, '16:00'), Hm, null, at(-3, '17:30'), CLINICIAN), at(-3, '18:20'), 'MC-02', 'T-1195'),
    admitted(notified('MB-08', dc('Peter Mockpatient', 'MOCK-3008', 'M', 70), at(-1, '02:15'), H, 'Chronic kidney disease', at(-1, '02:30'), NURSE), at(-1, '04:00'), 'MC-04', 'T-1200'),
    admitted(notified('MB-09', dc('Mary Mockpatient', 'MOCK-3009', 'F', 52), at(-1, '13:30'), H, 'Sepsis', at(-1, '13:50'), NURSE), at(-1, '15:00'), 'MC-04', 'T-1201'),
    admitted(notified('MB-10', dc('Omari Mockpatient', 'MOCK-3010', 'M', 66), at(0, '01:40'), H, 'Myocardial infarction', at(0, '01:55'), NURSE), at(0, '03:10'), 'MC-04', 'T-1202'),
    {
      ...admitted(notified('MB-11', dc('Rose Mockpatient', 'MOCK-3011', 'F', 77), at(-4, '08:00'), H, 'Breast cancer', at(-4, '08:15'), NURSE), at(-4, '09:30'), 'MC-03', 'T-1190'),
      status: 'released',
      releasedAt: at(-1, '14:00'),
      releasedBy: ATTENDANT,
      collector: { name: 'Mwajuma Mockrelative', relationshipId: REL.child, relationshipOther: null, idNumber: 'MOCKID-55012', phone: '0700 000 111' },
      permitNumber: 'BP-MOCK-0091',
      policeCleared: null,
      releaseNote: null,
    },
    {
      ...admitted(notified('MB-12', dc('Samuel Mockpatient', 'MOCK-3012', 'M', 48), at(-12, '19:00'), Hm, null, at(-12, '20:00'), CLINICIAN), at(-12, '21:00'), 'MC-01', 'T-1150', 'OB/098/2026'),
      status: 'released',
      releasedAt: at(-8, '10:00'),
      releasedBy: ATTENDANT,
      collector: { name: 'Esther Mockrelative', relationshipId: REL.spouse, relationshipOther: null, idNumber: 'MOCKID-40877', phone: '+254700000222' },
      permitNumber: 'BP-MOCK-0088',
      policeCleared: true,
      releaseNote: 'Police inquiry closed.',
    },
  ];
}

/** One body of the starting list (at LOAD unless told). */
export function seeded(id: string, load = LOAD): Body {
  const b = seed(load).find((x) => x.id === id);
  if (!b) throw new Error(`no ${id} in the starting list`);
  return b;
}

/** An admission candidate: Compartment 3, now, tag T-1204, in this hospital, not a police case, unless told. */
export function admission(x: Partial<AdmissionCandidate> = {}): AdmissionCandidate {
  return { compartmentId: 'MC-03', admittedAt: LOAD, tagNumber: 'T-1204', placeOfDeathId: PLACE.hospital, policeCase: false, policeReference: '', note: '', ...x };
}
/** An admission candidate with nothing answered. */
export const emptyAdmission = (): AdmissionCandidate => ({ compartmentId: null, admittedAt: null, tagNumber: '', placeOfDeathId: null, policeCase: false, policeReference: '', note: '' });

/** A release candidate: now, Zuhura Mockrelative, Sibling, MOCKID-61203, "0700 000 333", BP-MOCK-0102, unless told. */
export function releasing(x: Partial<ReleaseCandidate> = {}): ReleaseCandidate {
  return {
    releasedAt: LOAD,
    collectorName: 'Zuhura Mockrelative',
    relationshipId: REL.sibling,
    relationshipOther: '',
    idNumber: 'MOCKID-61203',
    phone: '0700 000 333',
    permitNumber: 'BP-MOCK-0102',
    policeCleared: false,
    note: '',
    ...x,
  };
}
/** A release candidate with nothing answered. */
export const emptyRelease = (): ReleaseCandidate => ({
  releasedAt: null,
  collectorName: '',
  relationshipId: null,
  relationshipOther: '',
  idNumber: '',
  phone: '',
  permitNumber: '',
  policeCleared: false,
  note: '',
});

/** Refusals as plain values, `with` only where there is one, so they compare whatever else they carry. */
export const plain = (rs: Refusal[]): Refusal[] => rs.map((x) => (x.with === undefined ? { field: x.field, reason: x.reason } : { field: x.field, reason: x.reason, with: x.with }));
export const r = (field: string, reason: Reason, w?: string): Refusal => (w === undefined ? { field, reason } : { field, reason, with: w });

/** Ids of a list of bodies, in its order. */
export const ids = (bs: Body[]): string[] => bs.map((b) => b.id);
