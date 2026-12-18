// Calendar-day arithmetic on `YYYY-MM-DD` strings, the clinic's calendar, and the refusals of a
// date (rules G1 and M2). Nothing here reads the clock: today is always given.

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** True for a real calendar day written `YYYY-MM-DD`. */
export function isDay(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (m === null) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

const parts = (day: string): [number, number, number] => day.slice(0, 10).split('-').map(Number) as [number, number, number];

/** `n` days after a day (before it when negative). */
export function addDays(day: string, n: number): string {
  const [y, mo, d] = parts(day);
  const at = new Date(Date.UTC(y, mo - 1, d + n));
  return `${pad(at.getUTCFullYear(), 4)}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`;
}

/** The whole days from one day to another (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = parts(from);
  const [ty, tm, td] = parts(to);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

/**
 * Rule G1. The age in months on a date: the whole calendar months from the birth date, one fewer
 * when the day of the month is earlier than the birth day.
 */
export function ageInMonths(birthDate: string, date: string): number {
  const [by, bm, bd] = parts(birthDate);
  const [y, m, d] = parts(date);
  return y * 12 + m - (by * 12 + bm) - (d < bd ? 1 : 0);
}

export type DateRefusalReason = 'future' | 'beforeBirth' | 'outsideAge' | 'notAfterLast' | 'beforeLast';

export interface DateRules {
  form: 'admit' | 'visit' | 'discharge';
  today: string;
  birthDate: string | null;
  /** The day of the latest measurement of the open episode (a visit or a discharge is dated against it). */
  latestMeasurement: string | null;
  /** The day of the latest discharge (an admission is dated against it). */
  latestDischarge: string | null;
}

/**
 * Rule M2. Why a date is refused, checked in this order: in the future (`future`); an admission
 * before the birth date (`beforeBirth`); an admission outside 6 to 59 months (`outsideAge`); a
 * visit on or before the latest measurement (`notAfterLast`); a discharge before the latest
 * measurement, or an admission before the latest discharge (`beforeLast`). `null` when accepted.
 */
export function dateRefusal(date: string, rules: DateRules): DateRefusalReason | null {
  if (date > rules.today) return 'future';
  if (rules.form === 'admit' && rules.birthDate !== null) {
    if (date < rules.birthDate) return 'beforeBirth';
    const months = ageInMonths(rules.birthDate, date);
    if (months < 6 || months > 59) return 'outsideAge';
  }
  if (rules.form === 'visit' && rules.latestMeasurement !== null && date <= rules.latestMeasurement) return 'notAfterLast';
  if (rules.form === 'discharge' && rules.latestMeasurement !== null && date < rules.latestMeasurement) return 'beforeLast';
  if (rules.form === 'admit' && rules.latestDischarge !== null && date < rules.latestDischarge) return 'beforeLast';
  return null;
}
