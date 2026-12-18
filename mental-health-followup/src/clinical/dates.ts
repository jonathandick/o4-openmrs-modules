// Dates (spec rules D1, D2). `YYYY-MM-DD` strings compare as text; nothing here reads the clock.
export type DateRefusal = 'future' | 'beforeBirth' | 'beforeEarlier';

/** D1: in this order: future, before the birth date, before an earlier date. The same date is accepted. */
export function dateRefusal(
  date: string,
  rules: { today: string; birthDate: string | null; notBefore: string | null },
): DateRefusal | null {
  if (date > rules.today) return 'future';
  if (rules.birthDate !== null && date < rules.birthDate) return 'beforeBirth';
  if (rules.notBefore !== null && date < rules.notBefore) return 'beforeEarlier';
  return null;
}

/** D2: the next session must be after the date of the session. */
export function nextSessionRefusal(next: string, sessionDate: string): 'notAfterSession' | null {
  return next <= sessionDate ? 'notAfterSession' : null;
}

export const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s);
