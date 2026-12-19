// The enrolment in the oncology programme (rules E1 to E3) and its recorded state (S2).
import type { Enrolment, ProgrammeState } from './types.ts';

/** E1 to E3: the enrolment used is the latest enrolled (the later in the list on the same date); active until its date completed. */
export function currentEnrolment(enrolments: Enrolment[], today: string): { enrolment: Enrolment; active: boolean } | null {
  let best: Enrolment | null = null;
  for (const e of enrolments) {
    if (best === null || e.enrolled >= best.enrolled) best = e;
  }
  if (best === null) return null;
  const active = best.completed === null || best.completed > today;
  return { enrolment: best, active };
}

/** S2: the state with the latest start not after today; on the same start, the open one, then the later end, then the later in the list. */
export function recordedState(states: ProgrammeState[], today: string): ProgrammeState | null {
  let best: ProgrammeState | null = null;
  for (const s of states) {
    if (s.status === null || s.start > today) continue;
    if (best === null || beats(s, best)) best = s;
  }
  return best;
}

/** Whether `a` wins over `b` (`a` is later in the list, so a tie goes to it). */
function beats(a: ProgrammeState, b: ProgrammeState): boolean {
  if (a.start !== b.start) return a.start > b.start;
  if ((a.end === null) !== (b.end === null)) return a.end === null;
  if (a.end !== null && b.end !== null && a.end !== b.end) return a.end > b.end;
  return true;
}
