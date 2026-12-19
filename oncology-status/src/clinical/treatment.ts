// The diagnosis (D1), the plan and its cycles (T1 to T7).
import { addDays, dayOf, daysBetween } from './time.ts';
import type { Course, CycleRecord, DiagnosisRecord, Next, PlanRecord } from './types.ts';

/** T7: a cycle is overdue more than this many days after its due date. */
export const GRACE_DAYS = { rule: 'T7', days: 3 } as const;

/** D1: the record with the latest time; at the same time, the later in the list. */
export function currentDiagnosis(records: DiagnosisRecord[]): DiagnosisRecord | null {
  let best: DiagnosisRecord | null = null;
  for (const r of records) if (best === null || r.at >= best.at) best = r;
  return best;
}

const wholeFrom1 = (n: number | null): n is number => n !== null && Number.isInteger(n) && n >= 1;

/** T1: the complete plan record with the latest time; an incomplete one is ignored. */
export function currentPlan(records: PlanRecord[]): PlanRecord | null {
  let best: PlanRecord | null = null;
  for (const r of records) {
    if (r.name === null || r.name.trim() === '' || r.intent === null || !wholeFrom1(r.cycles) || !wholeFrom1(r.lengthDays)) continue;
    if (best === null || r.at >= best.at) best = r;
  }
  return best;
}

/** T7: the state of a due date on a day. */
export function dueState(due: string, today: string): { dueState: 'notYetDue' | 'due' | 'overdue'; daysLate: number | null } {
  const late = daysBetween(due, today);
  if (late < 0) return { dueState: 'notYetDue', daysLate: null };
  if (late <= GRACE_DAYS.days) return { dueState: 'due', daysLate: null };
  return { dueState: 'overdue', daysLate: late };
}

const EMPTY: Course = { rows: [], given: 0, planned: 0, last: null, complete: false, moreThanPlanned: false, next: null };

/** T2 to T7: the cycles of the current plan, counted, and the next cycle. */
export function course({ plan, cycles, today }: { plan: PlanRecord | null; cycles: CycleRecord[]; today: string }): Course {
  if (plan === null || plan.cycles === null || plan.lengthDays === null) return EMPTY;
  const planDay = dayOf(plan.at);
  // T2, T3: cycle records with an outcome, on or after the plan's day, in order of time (stable: list order at the same time).
  const mine = cycles
    .map((record, index) => ({ record, index }))
    .filter(({ record }) => record.outcome !== null && dayOf(record.at) >= planDay)
    .sort((a, b) => (a.record.at < b.record.at ? -1 : a.record.at > b.record.at ? 1 : a.index - b.index))
    .map(({ record }) => record);
  let given = 0;
  let lastIndex = -1;
  const rows = mine.map((record, i) => {
    if (record.outcome === 'given') {
      given += 1;
      lastIndex = i;
      return { record, day: dayOf(record.at), number: given };
    }
    return { record, day: dayOf(record.at), number: null };
  });
  const planned = plan.cycles;
  const last = lastIndex === -1 ? null : (rows[lastIndex]?.day ?? null);
  const complete = given >= planned;
  let next: Next | null = null;
  if (!complete) {
    // T6: the latest deferral after the last cycle given that has a new date; else the last cycle plus the cycle length; else none.
    const after = mine.slice(lastIndex + 1).filter((r) => r.outcome === 'deferred' && r.newDate !== null);
    const deferral = after.length === 0 ? null : (after[after.length - 1] ?? null);
    const due = deferral !== null ? deferral.newDate : last !== null ? addDays(last, plan.lengthDays) : null;
    next = {
      number: given + 1,
      due,
      ...(due === null ? { dueState: null, daysLate: null } : dueState(due, today)),
      deferral,
    };
  }
  return { rows, given, planned, last, complete, moreThanPlanned: given > planned, next };
}
