// Where the checks find the module's clinical and data folders, and the shapes they give them.
//
// The module is the folder named by PIW_MODULE_DIR, or this module's own folder when it is not
// set. Only what "The interface a checks session needs" of the spec names is imported:
// status.ts, order.ts, waiting.ts and checks.ts in src/clinical/, orders.ts in src/data/ and
// orders.ts in src/data/mock/, and the names they export there.
//
// The shapes below are the spec's, written out here in one place, so that if the builder's
// differ, the difference is in this file and is said in ../README.md.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['PIW_MODULE_DIR'] ?? ownModuleDir);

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

async function loadFile(...path: string[]): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', ...path)).href)) as Record<string, unknown>;
}

// ---- Shared shapes ----

export type Status = 'ordered' | 'inProgress' | 'done' | 'notDone';
export type Action = 'start' | 'recordResult' | 'notDone';
export type Urgency = 'STAT' | 'ROUTINE' | 'ON_SCHEDULED_DATE';
export type Tab = Status;

/** An order as `sortForTab`, `dueAt` and `waiting` take it (the spec's shape). Times `YYYY-MM-DDTHH:MM`. */
export interface Order {
  id: string;
  number: number;
  urgency: Urgency;
  orderedAt: string;
  scheduledDate: string | null; // YYYY-MM-DD (read: the date alone; see ../README.md)
  startedAt: string | null;
  doneAt: string | null;
  notDoneAt: string | null;
}

// ---- status.ts ----

export interface TransitionLine {
  rule: string;
  from: Status;
  action: Action;
  to: Status | null;
}

const status = await loadFile('clinical', 'status.ts');
export const TRANSITIONS = status['TRANSITIONS'] as TransitionLine[];
export const nextStatus = status['nextStatus'] as (from: Status, action: Action) => Status | null;

// ---- order.ts ----

const order = await loadFile('clinical', 'order.ts');
export const sortForTab = order['sortForTab'] as (tab: Tab, orders: Order[], now: string) => Order[];
export const dueAt = order['dueAt'] as (o: Order) => string;

// ---- waiting.ts ----

export type Waiting = { notYetDue: true } | { notYetDue: false; minutes: number; over: 'stat' | 'routine' | null };

const waitingFile = await loadFile('clinical', 'waiting.ts');
export const waiting = waitingFile['waiting'] as (
  o: Order,
  s: { now: string; statWaitMinutes: number; routineWaitHours: number },
) => Waiting;

// ---- checks.ts ----

const checks = await loadFile('clinical', 'checks.ts');
export const doneAtRefusal = checks['doneAtRefusal'] as (
  doneAt: string,
  o: { startedAt: string; now: string },
) => null | 'beforeStart' | 'future';
export const isBlank = checks['isBlank'] as (text: string) => boolean;

// ---- The data folder (loaded only by the data tests, so a fault there does not stop the rest) ----

/** An order as the data folder gives it. Only the names the spec gives are read. */
export type DataOrder = Order & { status: Status; kind?: string; startedBy?: unknown; [k: string]: unknown };

export interface DataFolder {
  listOrders: () => DataOrder[] | Promise<DataOrder[]>;
  startOrder: (id: string, o: { at: string; by: string }) => DataOrder | Promise<DataOrder>;
  recordResult: (id: string, o: { doneAt: string; by: string; result: Record<string, string> }) => DataOrder | Promise<DataOrder>;
  markNotDone: (id: string, o: { at: string; by: string; reason: string; note: string }) => DataOrder | Promise<DataOrder>;
  resetMock: () => void | Promise<void>;
  seedOrders: (load: unknown) => DataOrder[];
}

export async function dataFolder(): Promise<DataFolder> {
  const orders = await loadFile('data', 'orders.ts');
  const mock = await loadFile('data', 'mock', 'orders.ts');
  return {
    listOrders: orders['listOrders'] as DataFolder['listOrders'],
    startOrder: orders['startOrder'] as DataFolder['startOrder'],
    recordResult: orders['recordResult'] as DataFolder['recordResult'],
    markNotDone: orders['markNotDone'] as DataFolder['markNotDone'],
    resetMock: orders['resetMock'] as DataFolder['resetMock'],
    seedOrders: mock['seedOrders'] as DataFolder['seedOrders'],
  };
}

// ---- Made-up values and time arithmetic ----

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');

/** The defaults of the two numbers, as the spec's settings table gives them. */
export const defaults = { statWaitMinutes: 60, routineWaitHours: 24 };

/** "Now" of the spec's scenarios and mockups: Friday 18 Dec 2026, 10:30. */
export const load = '2026-12-18T10:30';

const pad = (n: number): string => String(n).padStart(2, '0');
/** A clinic time as minutes since 1970 on the wall clock (no zone: the clinic's clock). */
export function minutesOf(t: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(t);
  if (!m) throw new Error(`not a YYYY-MM-DDTHH:MM time: ${JSON.stringify(t)}`);
  return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!) / 60_000;
}
/** A clinic time from minutes since 1970 on the wall clock. */
export function timeOf(minutes: number): string {
  const d = new Date(minutes * 60_000);
  return `${String(d.getUTCFullYear())}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
/** A clinic time `minutes` before `t`. */
export const minus = (t: string, minutes: number): string => timeOf(minutesOf(t) - minutes);
/** A clinic time `minutes` after `t`. */
export const plus = (t: string, minutes: number): string => timeOf(minutesOf(t) + minutes);
export const H = 60;
export const DAY = 24 * H;

let n = 0;
/** A made-up order. Ordered at 09:00 on 18 Dec 2026, routine, nothing recorded, unless told. */
export function order_(o: Partial<Order> = {}): Order {
  n += 1;
  return {
    id: o.id ?? `TEST-${pad(n)}`,
    number: o.number ?? 100 + n,
    urgency: o.urgency ?? 'ROUTINE',
    orderedAt: o.orderedAt ?? '2026-12-18T09:00',
    scheduledDate: o.scheduledDate ?? null,
    startedAt: o.startedAt ?? null,
    doneAt: o.doneAt ?? null,
    notDoneAt: o.notDoneAt ?? null,
  };
}

/** The ids, in the order given back. */
export const ids = (orders: { id: string }[]): string[] => orders.map((o) => o.id);

/** The spec's text, from this folder. */
export const specText = readFileSync(join(ownModuleDir, 'specs', 'procedures-imaging-worklist.md'), 'utf8');
