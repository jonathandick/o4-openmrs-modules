// Windows and the state of a dose, and the day's counts (rules W2 to W7).
import type { DoseRecord, DoseState, Kind, Order } from './types.ts';
import { orderKind, ordersOnDay } from './orders.ts';
import { dueTimes, windowMinutes } from './schedule.ts';
import { dayOf, minutesOf, toMinute } from './time.ts';

export interface DoseCell {
  due: string;
  state: DoseState;
  record: DoseRecord | null;
  records: number;
}

export interface MarRow {
  order: Order;
  kind: Kind;
  window: number | null;
  doses: DoseCell[];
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

/** W5: a record whose status is missing is treated as absent. */
const counted = (r: DoseRecord): boolean => r.status === 'given' || r.status === 'notGiven' || r.status === 'held';

/** W2: the records of the same order made for this due time; the latest counts, a later one in the list at a tie. */
export function recordsOfDose(records: DoseRecord[], orderId: string, due: string): { record: DoseRecord | null; count: number } {
  let best: DoseRecord | null = null;
  let count = 0;
  for (const r of records) {
    if (!counted(r) || r.orderId !== orderId || r.scheduled === null || toMinute(r.scheduled) !== due) continue;
    count += 1;
    if (best === null || minutesOf(r.at) >= minutesOf(best.at)) best = r;
  }
  return { record: best, count };
}

/** W3, W4: the state of one dose. */
export function doseState(due: string, window: number, record: DoseRecord | null, now: string): DoseState {
  const dueAt = minutesOf(due);
  if (record !== null) {
    if (record.status === 'notGiven') return 'notGiven';
    if (record.status === 'held') return 'held';
    return minutesOf(record.at) <= dueAt + window ? 'givenOnTime' : 'givenLate';
  }
  const nowAt = minutesOf(now);
  if (nowAt < dueAt - window) return 'upcoming';
  if (nowAt <= dueAt + window) return 'due';
  return 'missed';
}

export function marDay({ orders, records, day, now }: { orders: Order[]; records: DoseRecord[]; day: string; now: string }): {
  rows: MarRow[];
  counts: Counts;
} {
  const counts: Counts = { missed: 0, due: 0, upcoming: 0, givenOnTime: 0, givenLate: 0, notGiven: 0, held: 0, otherGiven: 0 };
  const rows = ordersOnDay(orders, day).map((order): MarRow => {
    const kind = orderKind(order);
    const window = kind === 'scheduled' ? windowMinutes(order.perDay) : null;
    const dues = dueTimes(order, day);
    const doses = dues.map((due): DoseCell => {
      const { record, count } = recordsOfDose(records, order.id, due);
      const state = doseState(due, window ?? 0, record, now);
      counts[state] += 1;
      return { due, state, record, records: count };
    });
    // W6: records with no scheduled time made on the day, and records scheduled on the day for no due time.
    const others = records
      .filter((r) => {
        if (!counted(r) || r.orderId !== order.id) return false;
        if (r.scheduled === null) return dayOf(r.at) === day;
        return dayOf(r.scheduled) === day && !dues.includes(toMinute(r.scheduled));
      })
      .sort((a, b) => minutesOf(a.at) - minutesOf(b.at));
    counts.otherGiven += others.filter((r) => r.status === 'given').length;
    return { order, kind, window, doses, others };
  });
  return { rows, counts };
}
