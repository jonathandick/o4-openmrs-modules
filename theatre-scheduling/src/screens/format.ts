// Dates, times and names for the screens. Texts come from translations; these only put parts together.
import type { TFunction } from 'i18next';
import { weekday } from '../clinical/time.ts';
import type { Booking, Option } from '../clinical/types.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LONG_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** `Fri 18 Dec` */
export function shortDay(t: TFunction, date: string): string {
  const m = Number(date.slice(5, 7));
  const w = weekday(date);
  return `${t(`weekdayShort${w}`, SHORT_DAYS[w - 1])} ${Number(date.slice(8, 10))} ${t(`month${m}`, MONTHS[m - 1])}`;
}

/** `Fri 18 Dec 2026` */
export function longDay(t: TFunction, date: string): string {
  return `${shortDay(t, date)} ${date.slice(0, 4)}`;
}

/** `16 Dec 2026, 12:00` */
export function dayAndTime(t: TFunction, dateTime: string): string {
  const m = Number(dateTime.slice(5, 7));
  return `${Number(dateTime.slice(8, 10))} ${t(`month${m}`, MONTHS[m - 1])} ${dateTime.slice(0, 4)}, ${dateTime.slice(11, 16)}`;
}

/** `Saturday` */
export function weekdayName(t: TFunction, date: string): string {
  const w = weekday(date);
  return t(`weekdayLong${w}`, LONG_DAYS[w - 1]);
}

export function label(options: Option[], id: string | null): string {
  if (!id) return '';
  return options.find((o) => o.id === id)?.label ?? id;
}

export function personLine(t: TFunction, p: Booking['patient']): string {
  const years = p.age === null ? '' : ` · ${t('ageYears', '{{age}} y', { age: p.age })}`;
  return `${p.identifier} · ${p.sex}${years}`;
}

/** The clinic's clock now, as the browser gives it. */
export { formatLocal } from '../clinical/time.ts';

export const SEX: Record<string, 'F' | 'M' | 'O' | 'U'> = { female: 'F', male: 'M', other: 'O', unknown: 'U' };
