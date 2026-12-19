// R3 to R6: the times and reasons recorded with a change of status.
import { minutesBetween } from './time.ts';
import type { SignIn } from './types.ts';

/** R3: null, 'beforeDay' (before 00:00 of the booking's day) or 'future' (after now), in that order. */
export function inAtRefusal(inAt: string, { date, now }: { date: string; now: string }): 'beforeDay' | 'future' | null {
  if (minutesBetween(`${date}T00:00`, inAt) < 0) return 'beforeDay';
  if (minutesBetween(now, inAt) > 0) return 'future';
  return null;
}

/** R4: null, 'beforeIn' or 'future', in that order. */
export function outAtRefusal(outAt: string, { inAt, now }: { inAt: string; now: string }): 'beforeIn' | 'future' | null {
  if (minutesBetween(inAt, outAt) < 0) return 'beforeIn';
  if (minutesBetween(now, outAt) > 0) return 'future';
  return null;
}

/** R5: a reason is required, and a note after the "other" reason. */
export function stopRefusals(
  { reasonId, note }: { reasonId: string | null; note: string | null },
  otherReason: string,
): { field: 'reason' | 'note'; reason: 'required' }[] {
  if (!reasonId) return [{ field: 'reason', reason: 'required' }];
  if (reasonId === otherReason && (note ?? '').trim() === '') return [{ field: 'note', reason: 'required' }];
  return [];
}

/** R6: all three sign-in checks must be ticked. */
export function signInRefusal(signIn: Partial<SignIn> | null | undefined): { field: 'signIn'; reason: 'required' } | null {
  return signIn?.identity && signIn.siteMarked && signIn.anaesthesiaCheck ? null : { field: 'signIn', reason: 'required' };
}
