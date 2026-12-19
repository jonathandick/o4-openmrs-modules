// Where the checks find the module's clinical and data folders, and the shapes they give them.
//
// The module is the folder named by TS_MODULE_DIR, or this module's own folder when it is not set.
// Only what "The interface a checks session needs" of the spec names is imported: time.ts,
// status.ts, booking.ts, times.ts, flags.ts and list.ts in src/clinical/, theatre.ts in src/data/,
// bookings.ts and surgeons.ts in src/data/mock/, and the names they export there. Each test file
// loads only the files it needs, so a missing file fails its own tests and no others.
//
// The shapes below are the spec's, written out here in one place, so that if the builder's differ,
// the difference is in this file and is said in ../README.md. Every person, booking and value is
// made up (the spec's starting list).
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['TS_MODULE_DIR'] ?? ownModuleDir);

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
export const STORAGE_KEY = 'o4-theatre-scheduling-mock';

async function loadFile(path: string[], fresh = ''): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', ...path)).href + fresh)) as Record<string, unknown>;
}

// ---- The shapes the spec gives (dates `YYYY-MM-DD`, times `HH:MM`, date-times `YYYY-MM-DDTHH:MM`) ----

export type Status = 'booked' | 'inTheatre' | 'done' | 'postponed' | 'cancelled';
export const STATUSES: Status[] = ['booked', 'inTheatre', 'done', 'postponed', 'cancelled'];
export type Action = 'intoTheatre' | 'outOfTheatre' | 'postpone' | 'cancel';
export const ACTIONS: Action[] = ['intoTheatre', 'outOfTheatre', 'postpone', 'cancel'];
export type Offered = Action | 'rebook' | 'view';
export type Priority = 'elective' | 'emergency';
export type Sex = 'F' | 'M' | 'O' | 'U';

export interface Patient {
  key: string;
  uuid: string | null;
  name: string;
  identifier: string;
  sex: Sex;
  age: number | null;
}
export interface SignIn {
  identity: boolean;
  siteMarked: boolean;
  anaesthesiaCheck: boolean;
}
export interface Booking {
  id: string;
  number: number;
  patient: Patient;
  date: string;
  theatreId: string;
  start: string;
  durationMinutes: number;
  procedureId: string;
  priority: Priority;
  surgeonId: string;
  anaesthesiaId: string;
  note: string;
  status: Status;
  bookedAt: string;
  bookedBy: string;
  inAt: string | null;
  inBy: string | null;
  signIn: SignIn | null;
  outAt: string | null;
  outBy: string | null;
  outNote: string | null;
  stoppedAt: string | null;
  stoppedBy: string | null;
  reasonId: string | null;
  stopNote: string | null;
  rebookedAs: string | null;
  rebookedFrom: string | null;
}
export interface Theatre {
  id: string;
  name: string;
  opens: string;
  closes: string;
}
export interface Candidate {
  patientKey: string;
  procedureId: string | null;
  priority: Priority | null;
  date: string | null;
  theatreId: string | null;
  start: string | null;
  duration: string | null;
  surgeonId: string | null;
  anaesthesiaId: string | null;
}
export type BookingReason = 'required' | 'outOfRange' | 'past' | 'closedDay' | 'outsideHours' | 'theatreOverlap' | 'patientOverlap';
export interface BookingRefusal {
  field: string;
  reason: BookingReason;
  with?: string;
}
export interface BookingContext {
  bookings: Booking[];
  theatres: Theatre[];
  electiveDays: number[];
  minDurationMinutes: number;
  maxDurationMinutes: number;
  now: string;
  excludeId?: string;
}
export interface Transition {
  rule: string;
  from: Status | Status[];
  action: Action | Action[];
  to: Status | null;
}
export type Flag = 'late' | 'over' | 'open';
export interface TheatreDay {
  theatreId: string;
  bookings: Booking[];
  cases: number;
  bookedMinutes: number;
  hoursMinutes: number;
  percent: number | null;
  closed: boolean;
}

// ---- src/clinical/ ----

export async function timeFns() {
  const m = await loadFile(['clinical', 'time.ts']);
  return {
    addMinutes: m['addMinutes'] as (dateTime: string, minutes: number) => string,
    minutesBetween: m['minutesBetween'] as (from: string, to: string) => number,
    weekday: m['weekday'] as (date: string) => number,
    formatDuration: m['formatDuration'] as (minutes: number) => string,
  };
}

export async function statusFns() {
  const m = await loadFile(['clinical', 'status.ts']);
  return {
    TRANSITIONS: m['TRANSITIONS'] as Transition[],
    nextStatus: m['nextStatus'] as (from: Status, action: Action) => Status | null,
    actionsFor: m['actionsFor'] as (booking: Booking, today: string) => Offered[],
  };
}

export async function bookingFns() {
  const m = await loadFile(['clinical', 'booking.ts']);
  return {
    slotOf: m['slotOf'] as (booking: Booking) => { start: string; end: string },
    occupiedUntil: m['occupiedUntil'] as (booking: Booking, now: string) => string,
    bookingRefusals: m['bookingRefusals'] as (candidate: Candidate, context: BookingContext) => BookingRefusal[],
  };
}

export async function timesFns() {
  const m = await loadFile(['clinical', 'times.ts']);
  return {
    inAtRefusal: m['inAtRefusal'] as (inAt: string, o: { date: string; now: string }) => 'beforeDay' | 'future' | null,
    outAtRefusal: m['outAtRefusal'] as (outAt: string, o: { inAt: string; now: string }) => 'beforeIn' | 'future' | null,
    stopRefusals: m['stopRefusals'] as (
      stop: { reasonId: string | null; note: string | null },
      otherReason: string,
    ) => { field: string; reason: 'required' }[],
    signInRefusal: m['signInRefusal'] as (signIn: SignIn) => { field: string; reason: 'required' } | null,
  };
}

export async function flagFns() {
  const m = await loadFile(['clinical', 'flags.ts']);
  return {
    bookingFlag: m['bookingFlag'] as (
      booking: Booking,
      o: { now: string; lateStartMinutes: number },
    ) => { flag: Flag | null; minutes: number | null },
  };
}

export async function listFns() {
  const m = await loadFile(['clinical', 'list.ts']);
  return {
    dayList: m['dayList'] as (bookings: Booking[], date: string, o: { theatres: Theatre[]; electiveDays: number[] }) => TheatreDay[],
    openEarlier: m['openEarlier'] as (bookings: Booking[], today: string) => { count: number; dates: string[] },
    patientList: m['patientList'] as (bookings: Booking[], patientKey: string) => { open: Booking[]; closed: Booking[] },
  };
}

// ---- src/data/ ----

/** What the checks hand the data folder's calls besides the spec's `{ by, now }`: the settings (read: see ../README.md). */
export type DataOptions = { by: string; now: string } & Partial<typeof SETTINGS>;
/** A candidate as the data folder's `bookTheatre` and `rebook` take it (read: see ../README.md). */
export type DataCandidate = Candidate & { patient: Patient; note: string };

export interface DataFolder {
  listBookings: () => Promise<Booking[]>;
  listSurgeons: () => Promise<{ id: string; name: string }[]>;
  bookTheatre: (candidate: DataCandidate, o: DataOptions) => Promise<Booking>;
  rebook: (id: string, candidate: DataCandidate, o: DataOptions) => Promise<Booking>;
  intoTheatre: (id: string, o: DataOptions & { inAt: string; signIn: SignIn }) => Promise<Booking>;
  outOfTheatre: (id: string, o: DataOptions & { outAt: string; note: string }) => Promise<Booking>;
  postpone: (id: string, o: DataOptions & { reasonId: string | null; note: string }) => Promise<Booking>;
  cancel: (id: string, o: DataOptions & { reasonId: string | null; note: string }) => Promise<Booking>;
  resetMock: (load?: string) => Promise<unknown>;
  seedBookings: (load: string) => Booking[];
  SURGEONS: { id: string; name: string }[];
}

/**
 * The data folder: `src/data/theatre.ts`, `src/data/mock/bookings.ts`, `src/data/mock/surgeons.ts`.
 * With `fresh`, `theatre.ts` is loaded again as a new copy (its own memory empty), so that what it
 * gives can only have come from the tab's storage.
 */
export async function dataFolder(fresh = ''): Promise<DataFolder> {
  const theatre = await loadFile(['data', 'theatre.ts'], fresh);
  const bookings = await loadFile(['data', 'mock', 'bookings.ts']);
  const surgeons = await loadFile(['data', 'mock', 'surgeons.ts']);
  const pick = <K extends keyof DataFolder>(k: K): DataFolder[K] => theatre[k] as DataFolder[K];
  return {
    listBookings: pick('listBookings'),
    listSurgeons: pick('listSurgeons'),
    bookTheatre: pick('bookTheatre'),
    rebook: pick('rebook'),
    intoTheatre: pick('intoTheatre'),
    outOfTheatre: pick('outOfTheatre'),
    postpone: pick('postpone'),
    cancel: pick('cancel'),
    resetMock: pick('resetMock'),
    seedBookings: bookings['seedBookings'] as DataFolder['seedBookings'],
    SURGEONS: surgeons['SURGEONS'] as DataFolder['SURGEONS'],
  };
}

// ---- Made-up values and the settings' defaults ----

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

export const THEATRES: Theatre[] = [
  { id: 'T1', name: 'Theatre 1', opens: '08:00', closes: '17:00' },
  { id: 'T2', name: 'Theatre 2', opens: '08:00', closes: '17:00' },
  { id: 'MT', name: 'Minor theatre', opens: '08:00', closes: '13:00' },
];
export const ELECTIVE_DAYS = [1, 2, 3, 4, 5];

export const PROC = {
  hernia: ciel(161791),
  laparotomy: ciel(161789),
  hysterectomy: ciel(161830),
  femur: ciel(162014),
  caesarean: ciel(159739),
  tubal: ciel(1472),
  debridement: ciel(163961),
  appendectomy: ciel(161768),
  mva: ciel(159728),
  cataract: ciel(161865),
};
export const ANAES = { general: ciel(161909), spinal: ciel(160326), epidural: ciel(161912), local: ciel(161914), sedation: ciel(164244) };
export const REASON = {
  didNotAttend: ciel(164143),
  declined: ciel(127750),
  notFit: ciel(168353),
  equipment: ciel(165386),
  supplies: ciel(165183),
  timeRanOut: 'THEATRE-TIME-RAN-OUT',
  other: ciel(5622),
};
export const OTHER = REASON.other;
export const SURGEON = { A: 'MOCK-SURGEON-A', B: 'MOCK-SURGEON-B', C: 'MOCK-SURGEON-C' };

/** The settings' defaults, as the spec's settings table gives those the data folder could need. */
export const SETTINGS = {
  theatres: THEATRES,
  electiveDays: ELECTIVE_DAYS,
  lateStartMinutes: 30,
  minDurationMinutes: 15,
  maxDurationMinutes: 720,
  defaultDurationMinutes: 60,
  stopReasons: Object.values(REASON).map((id) => ({ id, label: id })),
  otherReason: OTHER,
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

const pt = (name: string, identifier: string, sex: Sex, age: number): Patient => ({ key: identifier, uuid: null, name, identifier, sex, age });
const ALL_TICKED: SignIn = { identity: true, siteMarked: true, anaesthesiaCheck: true };
export { ALL_TICKED };

/** A booking: Booked, with every recorded field empty, unless told. */
export function booking(x: Partial<Booking> & { id: string }): Booking {
  const number = x.number ?? Number(x.id.replace(/\D/g, ''));
  return {
    number,
    patient: pt('Made-up Checkpatient', `MOCK-9${String(number).padStart(3, '0')}`, 'F', 40),
    date: D,
    theatreId: 'T1',
    start: '08:00',
    durationMinutes: 60,
    procedureId: PROC.hernia,
    priority: 'elective',
    surgeonId: SURGEON.A,
    anaesthesiaId: ANAES.general,
    note: '',
    status: 'booked',
    bookedAt: '2026-12-16T12:00',
    bookedBy: 'Clinician Mock A',
    inAt: null,
    inBy: null,
    signIn: null,
    outAt: null,
    outBy: null,
    outNote: null,
    stoppedAt: null,
    stoppedBy: null,
    reasonId: null,
    stopNote: null,
    rebookedAs: null,
    rebookedFrom: null,
    ...x,
  };
}

/**
 * The spec's made-up starting list ("The made-up starting list"), dated from `load`: D is load's
 * date, times as written. The fields the spec leaves unsaid are as `booking` gives them: `note` ''
 * (not checked against the module's seeds), `signIn` of TB-05 all ticked (not checked either).
 */
export function seed(load = LOAD): Booking[] {
  const d = load.slice(0, 10);
  const at = (days: number, time: string): string => `${addDays(d, days)}T${time}`;
  const base = (id: string, date: string, theatreId: string, start: string, durationMinutes: number, procedureId: string, priority: Priority, anaesthesiaId: string, surgeonId: string, patient: Patient): Booking =>
    booking({ id, date, theatreId, start, durationMinutes, procedureId, priority, anaesthesiaId, surgeonId, patient, bookedAt: at(-5, '12:00'), bookedBy: 'Clinician Mock A' });
  const D0 = d;
  return [
    {
      ...base('TB-01', D0, 'T1', '08:00', 90, PROC.hernia, 'elective', ANAES.general, SURGEON.A, pt('Juma Mockpatient', 'MOCK-2001', 'M', 52)),
      status: 'done',
      signIn: ALL_TICKED,
      inAt: at(0, '08:05'),
      inBy: 'Nurse Mock B',
      outAt: at(0, '09:20'),
      outBy: 'Nurse Mock B',
      outNote: 'Mesh repair, no complications.',
    },
    {
      ...base('TB-02', D0, 'T1', '09:30', 60, PROC.laparotomy, 'emergency', ANAES.general, SURGEON.A, pt('Baraka Mockpatient', 'MOCK-2002', 'M', 34)),
      bookedAt: at(0, '09:10'),
      status: 'inTheatre',
      signIn: ALL_TICKED,
      inAt: at(0, '09:25'),
      inBy: 'Nurse Mock B',
    },
    base('TB-03', D0, 'T1', '11:00', 120, PROC.hysterectomy, 'elective', ANAES.spinal, SURGEON.B, pt('Rehema Mockpatient', 'MOCK-2003', 'F', 47)),
    base('TB-04', D0, 'T1', '14:00', 90, PROC.femur, 'elective', ANAES.spinal, SURGEON.C, pt('Hamisi Mockpatient', 'MOCK-2004', 'M', 29)),
    {
      ...base('TB-05', D0, 'T2', '06:40', 50, PROC.caesarean, 'emergency', ANAES.spinal, SURGEON.B, pt('Zawadi Mockpatient', 'MOCK-2005', 'F', 26)),
      bookedAt: at(0, '06:20'),
      status: 'done',
      signIn: ALL_TICKED,
      inAt: at(0, '06:45'),
      inBy: 'Nurse Mock C',
      outAt: at(0, '07:35'),
      outBy: 'Nurse Mock C',
      outNote: 'Live baby; uterus closed in two layers.',
    },
    base('TB-06', D0, 'T2', '09:00', 45, PROC.tubal, 'elective', ANAES.spinal, SURGEON.B, pt('Neema Mockpatient', 'MOCK-2006', 'F', 33)),
    {
      ...base('TB-07', D0, 'T2', '10:00', 60, PROC.debridement, 'elective', ANAES.general, SURGEON.C, pt('Faraji Mockpatient', 'MOCK-2007', 'M', 41)),
      status: 'postponed',
      stoppedAt: at(0, '08:40'),
      stoppedBy: 'Nurse Mock C',
      reasonId: REASON.supplies,
      stopNote: 'No sterile major set until 14:00.',
    },
    {
      ...base('TB-08', D0, 'T2', '13:00', 60, PROC.appendectomy, 'elective', ANAES.general, SURGEON.A, pt('Pendo Mockpatient', 'MOCK-2008', 'F', 19)),
      status: 'cancelled',
      stoppedAt: at(0, '09:50'),
      stoppedBy: 'Clinician Mock A',
      reasonId: REASON.declined,
      stopNote: '',
    },
    base('TB-09', D0, 'MT', '10:45', 30, PROC.mva, 'elective', ANAES.sedation, SURGEON.C, pt('Amani Mockpatient', 'MOCK-2009', 'F', 24)),
    base('TB-10', addDays(d, 1), 'T1', '08:00', 60, PROC.cataract, 'elective', ANAES.local, SURGEON.B, pt('Imani Mockpatient', 'MOCK-2010', 'F', 67)),
    base('TB-11', addDays(d, 1), 'T1', '09:00', 90, PROC.hernia, 'elective', ANAES.spinal, SURGEON.A, pt('Bakari Mockpatient', 'MOCK-2011', 'M', 58)),
    base('TB-12', addDays(d, -3), 'T2', '14:00', 60, PROC.hernia, 'elective', ANAES.general, SURGEON.A, pt('Salim Mockpatient', 'MOCK-2012', 'M', 63)),
  ];
}

/** One booking of the starting list (at LOAD unless told). */
export function seeded(id: string, load = LOAD): Booking {
  const b = seed(load).find((x) => x.id === id);
  if (!b) throw new Error(`no ${id} in the starting list`);
  return b;
}

/** A candidate: a made-up patient MOCK-9900, hernia repair, Elective, 22 Dec 2026, Theatre 2, 10:00, "60", Surgeon Mock A, Spinal, unless told. */
export function cand(x: Partial<Candidate> = {}): Candidate {
  return {
    patientKey: 'MOCK-9900',
    procedureId: PROC.hernia,
    priority: 'elective',
    date: '2026-12-22',
    theatreId: 'T2',
    start: '10:00',
    duration: '60',
    surgeonId: SURGEON.A,
    anaesthesiaId: ANAES.spinal,
    ...x,
  };
}

/** The context `bookingRefusals` is given: the starting list at LOAD, the defaults, now = LOAD, unless told. */
export function ctx(x: Partial<BookingContext> = {}): BookingContext {
  return {
    bookings: seed(),
    theatres: THEATRES,
    electiveDays: ELECTIVE_DAYS,
    minDurationMinutes: 15,
    maxDurationMinutes: 720,
    now: LOAD,
    ...x,
  };
}

/** Refusals as plain values, `with` only where there is one, so they compare whatever else they carry. */
export const plain = (rs: BookingRefusal[]): BookingRefusal[] =>
  rs.map((r) => (r.with === undefined ? { field: r.field, reason: r.reason } : { field: r.field, reason: r.reason, with: r.with }));
export const r = (field: string, reason: BookingReason, w?: string): BookingRefusal => (w === undefined ? { field, reason } : { field, reason, with: w });

/** Ids of a list of bookings, in its order. */
export const ids = (bs: Booking[]): string[] => bs.map((b) => b.id);
