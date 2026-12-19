// What is offered (F1), the time saved (F2) and the answers each form refuses (F3 to F6).
import { dayOf } from './time.ts';
import type { Course, PlanRecord, ProgrammeState, Refusal, Status } from './types.ts';

/** F1. `active` is false when there is no enrolment or it is completed. */
export function offers({
  active,
  status,
  recorded,
  plan,
  course,
}: {
  active: boolean;
  status: Status | 'notRecorded';
  recorded: Status | null;
  plan: PlanRecord | null;
  course: Course;
}): { diagnosis: boolean; plan: boolean; cycle: boolean; status: boolean } {
  if (!active) return { diagnosis: false, plan: false, cycle: false, status: false };
  const notDied = status !== 'died';
  return {
    status: true,
    diagnosis: notDied,
    plan: notDied,
    cycle: notDied && plan !== null && course.given < course.planned && (recorded === 'onTreatment' || recorded === null),
  };
}

/** F2: a date that is today is saved as now, to the minute; a day before today as 12:00 on that day. */
export function recordTime(day: string, now: string): string {
  return day === dayOf(now) ? now.slice(0, 16) : `${day}T12:00`;
}

const blank = (s: string | null | undefined): boolean => s === null || s === undefined || s.trim() === '';

/** A whole number written as digits, in a range, from typed text. */
function wholeIn(text: string | null, min: number, max: number): 'required' | 'range' | null {
  if (blank(text)) return 'required';
  const t = (text ?? '').trim();
  if (!/^\d+$/.test(t)) return 'range';
  const n = Number(t);
  return n < min || n > max ? 'range' : null;
}

/** F3. */
export function diagnosisRefusals({
  diagnosis,
  diagnosed,
  note,
  today,
}: {
  diagnosis: string | null;
  diagnosed: string | null;
  note: string | null;
  today: string;
}): Refusal[] {
  const out: Refusal[] = [];
  if (blank(diagnosis)) out.push({ field: 'diagnosis', reason: 'required' });
  if (blank(diagnosed)) out.push({ field: 'diagnosed', reason: 'required' });
  else if ((diagnosed ?? '') > today) out.push({ field: 'diagnosed', reason: 'future' });
  if ((note ?? '').length > 255) out.push({ field: 'note', reason: 'tooLong' });
  return out;
}

/** F4. `cycles` and `length` are the typed text. */
export function planRefusals({
  name,
  intent,
  cycles,
  length,
  date,
  current,
  today,
}: {
  name: string | null;
  intent: string | null;
  cycles: string | null;
  length: string | null;
  date: string | null;
  current: PlanRecord | null;
  today: string;
}): Refusal[] {
  const out: Refusal[] = [];
  if (blank(name)) out.push({ field: 'name', reason: 'required' });
  else if ((name ?? '').trim().length > 100) out.push({ field: 'name', reason: 'tooLong' });
  if (blank(intent)) out.push({ field: 'intent', reason: 'required' });
  const c = wholeIn(cycles, 1, 30);
  if (c !== null) out.push({ field: 'cycles', reason: c });
  const l = wholeIn(length, 7, 90);
  if (l !== null) out.push({ field: 'length', reason: l });
  if (blank(date)) out.push({ field: 'date', reason: 'required' });
  else if ((date ?? '') > today) out.push({ field: 'date', reason: 'future' });
  else if (current !== null && (date ?? '') < dayOf(current.at)) out.push({ field: 'date', reason: 'beforeCurrent' });
  return out;
}

/** F5. */
export function cycleRefusals({
  outcome,
  date,
  reason,
  newDate,
  note,
  otherReason,
  plan,
  last,
  today,
}: {
  outcome: 'given' | 'deferred' | null;
  date: string | null;
  reason: string | null;
  newDate: string | null;
  note: string | null;
  otherReason: string;
  plan: PlanRecord;
  last: string | null;
  today: string;
}): Refusal[] {
  const out: Refusal[] = [];
  if (outcome === null) out.push({ field: 'outcome', reason: 'required' });
  if (blank(date)) out.push({ field: 'date', reason: 'required' });
  else {
    const d = date ?? '';
    if (d > today) out.push({ field: 'date', reason: 'future' });
    else if (d < dayOf(plan.at)) out.push({ field: 'date', reason: 'beforePlan' });
    else if (last !== null && outcome === 'given' && d <= last) out.push({ field: 'date', reason: 'beforeLast' });
    else if (last !== null && outcome === 'deferred' && d < last) out.push({ field: 'date', reason: 'beforeLast' });
  }
  if (outcome === 'deferred') {
    if (blank(reason)) out.push({ field: 'reason', reason: 'required' });
    if (blank(newDate)) out.push({ field: 'newDate', reason: 'required' });
    else if (!blank(date) && (newDate ?? '') <= (date ?? '')) out.push({ field: 'newDate', reason: 'notAfter' });
    if (!blank(reason) && reason === otherReason && blank(note)) out.push({ field: 'note', reason: 'required' });
  }
  if ((note ?? '').length > 255) out.push({ field: 'note', reason: 'tooLong' });
  return out;
}

/** F6. */
export function statusRefusals({
  status,
  date,
  recorded,
  today,
}: {
  status: string | null;
  date: string | null;
  recorded: ProgrammeState | null;
  today: string;
}): Refusal[] {
  const out: Refusal[] = [];
  if (blank(status)) out.push({ field: 'status', reason: 'required' });
  if (blank(date)) out.push({ field: 'date', reason: 'required' });
  else if ((date ?? '') > today) out.push({ field: 'date', reason: 'future' });
  else if (recorded !== null && (date ?? '') < recorded.start) out.push({ field: 'date', reason: 'beforeCurrent' });
  return out;
}
