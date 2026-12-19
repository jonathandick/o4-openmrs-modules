// I1. Pure.
import { isDate } from './time.ts';

/** Whole years from the birth date to `onDate` (a birthday on that date counts as reached); null when the birth date is not known. */
export function ageInYears(birthDate: string | null | undefined, onDate: string): number | null {
  if (!isDate(birthDate)) return null;
  const on = onDate.slice(0, 10);
  let age = Number(on.slice(0, 4)) - Number(birthDate.slice(0, 4));
  if (on.slice(5) < birthDate.slice(5)) age -= 1;
  return age < 0 ? null : age;
}
