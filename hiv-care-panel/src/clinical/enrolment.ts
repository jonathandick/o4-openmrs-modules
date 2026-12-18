// What the enrol and discontinue forms refuse, as typed (spec, "What the user sees" 6 and 7), and
// the patient's enrolment state. Pure; today is given.

export type DateRefusal = 'future' | 'beforeBirth' | 'beforeEnrolment' | 'missing';

export function refuseEnrolDate(date: string, today: string, birthDate?: string | null): DateRefusal | undefined {
  if (!date) return 'missing';
  if (date > today) return 'future';
  if (birthDate && date < birthDate) return 'beforeBirth';
  return undefined;
}

export function refuseDiscontinueDate(date: string, today: string, enrolled: string): DateRefusal | undefined {
  if (!date) return 'missing';
  if (date > today) return 'future';
  if (date < enrolled) return 'beforeEnrolment';
  return undefined;
}

export interface Enrolment {
  id: string;
  /** `YYYY-MM-DD` */
  enrolled: string;
  /** `YYYY-MM-DD`, or empty while active */
  completed: string;
  reasonId: string;
  reasonName: string;
  programName: string;
}

export type EnrolmentState = 'none' | 'active' | 'ended';

export function enrolmentState(enrolments: readonly Enrolment[]): EnrolmentState {
  if (enrolments.some((e) => !e.completed)) return 'active';
  return enrolments.length > 0 ? 'ended' : 'none';
}

/** The active enrolment, or failing that nothing. */
export const activeEnrolment = (enrolments: readonly Enrolment[]) => enrolments.find((e) => !e.completed);

/** The enrolment that ended last. */
export function lastEnded(enrolments: readonly Enrolment[]): Enrolment | undefined {
  return enrolments
    .filter((e) => e.completed)
    .sort((a, b) => b.completed.localeCompare(a.completed) || b.enrolled.localeCompare(a.enrolled))[0];
}
