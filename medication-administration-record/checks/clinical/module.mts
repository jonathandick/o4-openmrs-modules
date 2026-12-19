// Where the checks find the module's clinical folder, and the shapes they give its functions.
//
// The module is the folder named by MAR_MODULE_DIR, or this module's own folder when it is not
// set. Only what "The interface a checks session needs" of the spec names is imported: orders.ts,
// schedule.ts, doses.ts and recording.ts in src/clinical/, and the names they export there.
//
// The shapes below are the spec's, written out here in one place, so that if the builder's
// differ, the difference is in this file and is said in ../README.md.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['MAR_MODULE_DIR'] ?? ownModuleDir);

async function load(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', 'clinical', file)).href)) as Record<string, unknown>;
}

// ---- The shapes the spec gives ----

/** Times are `YYYY-MM-DDTHH:MM` on the clinic's clock, days `YYYY-MM-DD`. */
export interface Order {
  id: string;
  name: string;
  dose: number | null;
  doseUnit: string | null;
  route: string | null;
  frequency: string | null;
  perDay: number | null;
  asNeeded: boolean;
  asNeededCondition: string | null;
  instructions: string | null;
  start: string;
  end: string | null;
  discontinue: boolean;
}
export type Status = 'given' | 'notGiven' | 'held';
export interface DoseRecord {
  id: string;
  orderId: string;
  at: string;
  scheduled: string | null;
  status: Status | null;
  reason: string | null;
  note: string | null;
  by: string | null;
}
export type Kind = 'scheduled' | 'asNeeded' | 'noSetTimes';
export type DoseState = 'upcoming' | 'due' | 'missed' | 'givenOnTime' | 'givenLate' | 'notGiven' | 'held';
export interface Dose {
  due: string;
  state: DoseState;
  record: DoseRecord | null;
  records: number;
}
export interface Row {
  order: Order;
  kind: Kind;
  window: number | null;
  doses: Dose[];
  others: DoseRecord[];
}
export interface Counts {
  missed: number;
  due: number;
  upcoming: number;
  givenOnTime: number;
  givenLate: number;
  notGiven: number;
  held: number;
  otherGiven: number;
}
export interface DueTimesLine {
  rule: string;
  perDay: number;
  times: string[];
}
export interface WindowsLine {
  rule: string;
  perDay: number;
  minutes: number;
}
export type Refusal = null | 'required' | 'future' | 'beforeStart' | 'tooEarly';
export interface FieldRefusal {
  field: 'outcome' | 'reason' | 'note';
  reason: 'required';
}

// ---- orders.ts (O1 to O4) ----

const orders = await load('orders.ts');
export const ordersOnDay = orders['ordersOnDay'] as (orders: Order[], day: string) => Order[];
export const orderKind = orders['orderKind'] as (order: Order) => Kind;

// ---- schedule.ts (S1 to S3, W1) ----

const schedule = await load('schedule.ts');
export const DUE_TIMES = schedule['DUE_TIMES'] as DueTimesLine[];
export const WINDOWS = schedule['WINDOWS'] as WindowsLine[];
export const dueTimes = schedule['dueTimes'] as (order: Order, day: string) => string[];
export const windowMinutes = schedule['windowMinutes'] as (perDay: number | null) => number | null;

// ---- doses.ts (O1 to O3, S2, W2 to W7) ----

const doses = await load('doses.ts');
export const marDay = doses['marDay'] as (a: { orders: Order[]; records: DoseRecord[]; day: string; now: string }) => {
  rows: Row[];
  counts: Counts;
};

// ---- recording.ts (D1 to D4) ----

const recording = await load('recording.ts');
export const canRecord = recording['canRecord'] as (a: {
  order: Order;
  due: string | null;
  records: DoseRecord[];
  day: string;
  now: string;
}) => boolean;
export const givenTimeRefusal = recording['givenTimeRefusal'] as (
  time: string | null,
  o: { order: Order; due: string | null; now: string },
) => Refusal;
export const recordRefusals = recording['recordRefusals'] as (a: {
  outcome: Status | null;
  reason: string | null;
  note: string | null;
  otherReason: string;
  kind: Kind;
}) => FieldRefusal[];

// ---- Made-up values ----

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');
/** CIEL 5622 "Other", the test site's `concepts.otherReason`. */
export const other = ciel(5622);
/** CIEL 1754 "Medications unavailable", a reason for not given. */
export const medicationsUnavailable = ciel(1754);
/** CIEL 170412 "Allow nothing by mouth", a reason for held. */
export const nothingByMouth = ciel(170412);

/** "Today" and "now" of the spec's scenarios: Friday 18 Dec 2026, 11:20. */
export const today = '2026-12-18';
export const yesterday = '2026-12-17';
export const now = '2026-12-18T11:20';

/** An order, scheduled unless told: drug and frequency as given, started 17 Dec 2026 07:00, no end. */
export function order(id: string, o: Partial<Order> = {}): Order {
  return {
    id,
    name: o.name ?? `Made-up drug ${id}`,
    dose: o.dose ?? 1,
    doseUnit: o.doseUnit ?? 'mg',
    route: o.route ?? 'Oral',
    frequency: o.frequency ?? 'Every six hours',
    perDay: o.perDay === undefined ? 4 : o.perDay,
    asNeeded: o.asNeeded ?? false,
    asNeededCondition: o.asNeededCondition ?? null,
    instructions: o.instructions ?? null,
    start: o.start ?? '2026-12-17T07:00',
    end: o.end ?? null,
    discontinue: o.discontinue ?? false,
  };
}

/** The scenarios' orders A, B and C, and the others they name. */
export const A = order('order-a', { name: 'Amoxicillin 500mg', dose: 500, frequency: 'Every six hours', perDay: 4 });
export const B = order('order-b', { name: 'Amlodipine 5mg', dose: 5, frequency: 'Once daily', perDay: 1 });
export const C = order('order-c', { name: 'Atenolol 50mg', dose: 50, frequency: 'Twice daily', perDay: 2 });
/** D, as needed for pain, started 17 Dec 07:00 (scenario 10); `D18` started 18 Dec 09:00 (scenario 8). */
export const D = order('order-d', { name: 'Acetaminophen 325 mg', dose: 650, frequency: 'Every six hours', perDay: 4, asNeeded: true, asNeededCondition: 'pain' });
export const D18 = { ...D, start: '2026-12-18T09:00' };
export const E = order('order-e', { name: 'Advil 400mg', dose: 400, perDay: 4, start: '2026-12-18T09:00' });
export const F = order('order-f', { name: 'Allegra 180mg', dose: 180, perDay: 4, end: '2026-12-18T12:00' });
export const G = order('order-g', { name: 'Azithromycin', dose: 500, frequency: 'Once daily', perDay: 1, start: '2026-12-19T08:00' });
export const H = order('order-h', {
  name: 'Aspirin 325mg',
  dose: null,
  doseUnit: null,
  route: null,
  frequency: null,
  perDay: null,
  instructions: '325 mg by mouth at night',
});
export const J = order('order-j', { name: 'Albuterol Inhalation 2.5mg/3ml', dose: 2.5, route: 'Inhalation', frequency: 'Every hour', perDay: 24, start: '2026-12-18T07:00' });

let n = 0;
/** A record of a dose: given unless told, by a made-up nurse. */
export function rec(o: Order, at: string, x: Partial<Omit<DoseRecord, 'orderId' | 'at'>> = {}): DoseRecord {
  n += 1;
  return {
    id: x.id ?? `record-${String(n)}`,
    orderId: o.id,
    at,
    scheduled: x.scheduled === undefined ? null : x.scheduled,
    status: x.status === undefined ? 'given' : x.status,
    reason: x.reason ?? null,
    note: x.note ?? null,
    by: x.by ?? 'Madeup Nurse',
  };
}

/** The day's page for these orders and records (18 Dec 2026 at 11:20 unless told). */
export const day = (os: Order[], records: DoseRecord[] = [], o: { day?: string; now?: string } = {}) =>
  marDay({ orders: os, records, day: o.day ?? today, now: o.now ?? now });

/** A row of a day's page by its order. */
export function rowOf(page: { rows: Row[] }, o: Order): Row {
  const r = page.rows.find((x) => x.order.id === o.id);
  if (!r) throw new Error(`no row for ${o.id}`);
  return r;
}

/** The dose of a row at a due time. */
export function doseAt(r: Row, due: string): Dose {
  const d = r.doses.find((x) => x.due === due);
  if (!d) throw new Error(`no dose of ${r.order.id} due ${due}; it has ${JSON.stringify(r.doses.map((x) => x.due))}`);
  return d;
}

/** A row's doses as `[due, state]`. */
export const states = (r: Row): [string, DoseState][] => r.doses.map((d) => [d.due, d.state]);

/** Counts with every number 0 but those given. */
export const counts = (c: Partial<Counts> = {}): Counts => ({
  missed: 0,
  due: 0,
  upcoming: 0,
  givenOnTime: 0,
  givenLate: 0,
  notGiven: 0,
  held: 0,
  otherGiven: 0,
  ...c,
});

/** A day's times as `YYYY-MM-DDTHH:MM`. */
export const on = (d: string, ...hhmm: string[]): string[] => hhmm.map((t) => `${d}T${t}`);
/** Every `step` hours from 00:00 to the end of the day, as `HH:MM`. */
export const everyHours = (step: number): string[] =>
  Array.from({ length: 24 / step }, (_, i) => `${String(i * step).padStart(2, '0')}:00`);
