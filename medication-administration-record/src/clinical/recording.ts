// Recording a dose (rules D1 to D5).
import type { DoseRecord, Kind, Order } from './types.ts';
import { recordsOfDose } from './doses.ts';
import { orderKind } from './orders.ts';
import { dueTimes, windowMinutes } from './schedule.ts';
import { dayOf, minutesOf, toMinute } from './time.ts';

/** D1: what can be recorded. */
export function canRecord({
  order,
  due,
  records,
  day,
  now,
}: {
  order: Order;
  due: string | null;
  records: DoseRecord[];
  day: string;
  now: string;
}): boolean {
  const kind = orderKind(order);
  if (kind === 'scheduled') {
    if (due === null || !dueTimes(order, day).includes(due)) return false;
    if (recordsOfDose(records, order.id, due).count > 0) return false;
    const window = windowMinutes(order.perDay) ?? 0;
    return minutesOf(now) >= minutesOf(due) - window;
  }
  if (due !== null) return false;
  if (day !== dayOf(now)) return false;
  return order.start <= now && (order.end === null || order.end > now);
}

export type TimeRefusal = 'required' | 'future' | 'beforeStart' | 'tooEarly';

/** D2: the time given, refused in this order. */
export function givenTimeRefusal(
  time: string | null,
  { order, due, now }: { order: Order; due: string | null; now: string },
): TimeRefusal | null {
  if (time === null || time.trim() === '' || Number.isNaN(minutesOf(time))) return 'required';
  const at = minutesOf(time);
  if (at > minutesOf(now)) return 'future';
  if (toMinute(time) < order.start) return 'beforeStart';
  if (due !== null && at < minutesOf(due) - (windowMinutes(order.perDay) ?? 0)) return 'tooEarly';
  return null;
}

export type Outcome = 'given' | 'notGiven' | 'held';

/** D3, D4: the answers still missing. */
export function recordRefusals({
  outcome,
  reason,
  note,
  otherReason,
  kind,
}: {
  outcome: Outcome | null | '';
  reason: string | null;
  note: string | null;
  otherReason: string;
  kind: Kind;
}): Array<{ field: 'outcome' | 'reason' | 'note'; reason: 'required' }> {
  const refusals: Array<{ field: 'outcome' | 'reason' | 'note'; reason: 'required' }> = [];
  const offered: Outcome[] = kind === 'scheduled' ? ['given', 'notGiven', 'held'] : ['given'];
  if (outcome === null || outcome === '' || !offered.includes(outcome)) return [{ field: 'outcome', reason: 'required' }];
  if (outcome !== 'given') {
    if (reason === null || reason === '') refusals.push({ field: 'reason', reason: 'required' });
    else if (reason === otherReason && (note === null || note.trim() === '')) refusals.push({ field: 'note', reason: 'required' });
  }
  return refusals;
}

/** D5: the record's time: the time given for Given, otherwise now to the minute. */
export function recordTime(outcome: Outcome, timeGiven: string, now: string): string {
  return outcome === 'given' ? toMinute(timeGiven) : toMinute(now);
}
