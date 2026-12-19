// The status the page shows (rules S3 to S5), lost to follow-up (L1, L2) and when the next cycle is shown (T8).
import { daysBetween } from './time.ts';
import type { Next, ProgrammeState, Status } from './types.ts';

/** C6: lost to follow-up, in days. L1: a cycle overdue by more than this; L2: no visit of any kind for more than this. */
export const LOST_TO_FOLLOW_UP = [
  { rule: 'L1', days: 28 },
  { rule: 'L2', days: 180 },
] as const;

export interface PatientStatus {
  status: Status | 'notRecorded';
  since: string | null;
  workedOut: null | { rule: 'L1' | 'L2'; from: string; days: number };
  recorded: Status | null;
}

export function patientStatus({
  recorded,
  enrolled,
  dead,
  deathDate,
  next,
  lastContact,
  today,
}: {
  recorded: ProgrammeState | null;
  enrolled: string;
  dead: boolean;
  deathDate: string | null;
  next: Next | null;
  lastContact: string | null;
  today: string;
}): PatientStatus {
  const recordedStatus = recorded?.status ?? null;
  // S3
  if (dead) {
    return { status: 'died', since: deathDate ?? (recordedStatus === 'died' ? (recorded?.start ?? null) : null), workedOut: null, recorded: recordedStatus };
  }
  if (recordedStatus === 'died') return { status: 'died', since: recorded?.start ?? null, workedOut: null, recorded: recordedStatus };
  // S4
  const l1 = LOST_TO_FOLLOW_UP[0].days;
  const l2 = LOST_TO_FOLLOW_UP[1].days;
  if (recordedStatus !== 'lostToFollowUp') {
    if ((recordedStatus === 'onTreatment' || recordedStatus === null) && next !== null && next.due !== null) {
      const days = daysBetween(next.due, today);
      if (days > l1) return { status: 'lostToFollowUp', since: null, workedOut: { rule: 'L1', from: next.due, days }, recorded: recordedStatus };
    }
    const from = lastContact ?? enrolled;
    const days = daysBetween(from, today);
    if (days > l2) return { status: 'lostToFollowUp', since: null, workedOut: { rule: 'L2', from, days }, recorded: recordedStatus };
  }
  // S5
  if (recorded === null || recordedStatus === null) return { status: 'notRecorded', since: null, workedOut: null, recorded: null };
  return { status: recordedStatus, since: recorded.start, workedOut: null, recorded: recordedStatus };
}

/** T8: the next cycle and its state are shown only while the recorded status is On treatment or none and the status shown is not Died. */
export function showNext({ recorded, status }: { recorded: Status | null; status: Status | 'notRecorded' }): boolean {
  return (recorded === 'onTreatment' || recorded === null) && status !== 'died';
}
