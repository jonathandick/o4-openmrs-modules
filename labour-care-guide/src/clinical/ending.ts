// Ending a record (amendment 1, section 3): the five reasons, and what each asks. All of this is
// the module's own; the Guide has no place for it. A mode of birth is recorded, never proposed.
import { refuseTime, type TimeRefusal } from './entry.ts';

export const END_REASONS = [
  'spontaneousVaginalBirth',
  'assistedVaginalBirth',
  'caesareanBirth',
  'transferred',
  'startedInError',
] as const;
export type EndReason = (typeof END_REASONS)[number];

/** Whether the reason closes the record with a birth. */
export const isBirth = (
  reason: EndReason,
): reason is 'spontaneousVaginalBirth' | 'assistedVaginalBirth' | 'caesareanBirth' =>
  reason === 'spontaneousVaginalBirth' ||
  reason === 'assistedVaginalBirth' ||
  reason === 'caesareanBirth';

/** Whether the reason asks for a time (of birth, or of leaving). */
export const asksForTime = (reason: EndReason) => reason !== 'startedInError';

export type EndProblem = 'noReason' | 'noTime' | 'noErrorReason' | TimeRefusal;

/**
 * What stops the record from being ended, or nothing (E1, E2). A time is refused only if it is
 * in the future or before active labour was diagnosed; where she went may be left empty.
 */
export function endProblem(
  reason: EndReason | undefined,
  endedAt: number | undefined,
  errorReason: string,
  now: number,
  activeLabourDiagnosedAt: number,
): EndProblem | undefined {
  if (reason === undefined) return 'noReason';
  if (reason === 'startedInError') return errorReason.trim() === '' ? 'noErrorReason' : undefined;
  if (endedAt === undefined) return 'noTime';
  return refuseTime(endedAt, now, activeLabourDiagnosedAt);
}
