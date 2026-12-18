// Calendar-day arithmetic on `YYYY-MM-DD` strings, the clinic's calendar. Nothing here reads the
// clock: today is always given.

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** True for a real calendar day written `YYYY-MM-DD`. */
export function isDay(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (m === null) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

/** `n` calendar months after a day; a day the month lacks (31 Aug + 6 months) is that month's last day. */
export function addMonths(day: string, n: number): string {
  const [y, mo, d] = day.split('-').map(Number) as [number, number, number];
  const index = y * 12 + (mo - 1) + n;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${pad(year, 4)}-${pad(month)}-${pad(Math.min(d, last))}`;
}

/** `n` days after a day. */
export function addDays(day: string, n: number): string {
  const [y, mo, d] = day.split('-').map(Number) as [number, number, number];
  const at = new Date(Date.UTC(y, mo - 1, d + n));
  return `${pad(at.getUTCFullYear(), 4)}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`;
}

export type DateRefusal = 'future' | 'beforeBirth' | 'beforeTest';

/**
 * Why a date is refused, checked in this order: in the future; before the patient's birth date;
 * before `notBefore` (the date of the test, for a linkage date). `null` when it is accepted: the
 * birth date itself and today are accepted. `birthDate` and `notBefore` may be `null`.
 */
export function dateRefusal(
  date: string,
  { today, birthDate, notBefore }: { today: string; birthDate: string | null; notBefore: string | null },
): DateRefusal | null {
  if (date > today) return 'future';
  if (birthDate !== null && date < birthDate) return 'beforeBirth';
  if (notBefore !== null && date < notBefore) return 'beforeTest';
  return null;
}
