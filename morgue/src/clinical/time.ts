// T1, T2. Pure: no clock is read here. Dates are `YYYY-MM-DD`, date-times `YYYY-MM-DDTHH:MM`.
const pad = (n: number, width = 2) => String(n).padStart(width, '0');

function toMillis(dateTime: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(dateTime);
  if (!m) return Number.NaN;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0));
}

/** `YYYY-MM-DDTHH:MM` plus `minutes` (negative allowed). */
export function addMinutes(dateTime: string, minutes: number): string {
  const d = new Date(toMillis(dateTime) + minutes * 60000);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** T1: whole minutes from `from` to `to`; negative when `to` is earlier. */
export function minutesBetween(from: string, to: string): number {
  return Math.round((toMillis(to) - toMillis(from)) / 60000);
}

/** T1: calendar days from date `a` to date `b` (both `YYYY-MM-DD`). */
export function daysBetweenDates(a: string, b: string): number {
  return Math.round((toMillis(b.slice(0, 10)) - toMillis(a.slice(0, 10))) / 86400000);
}

/** T2: "<d> d <h> h" from 24 hours, "<h> h <m> min" from 60 minutes, "<m> min" under 60. */
export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  if (total >= 1440) return `${Math.floor(total / 1440)} d ${Math.floor((total % 1440) / 60)} h`;
  if (total < 60) return `${total} min`;
  return `${Math.floor(total / 60)} h ${total % 60} min`;
}

/** The days of `date` plus `days`. */
export function addDays(date: string, days: number): string {
  return addMinutes(`${date}T00:00`, days * 1440).slice(0, 10);
}

/** The browser's clock as `YYYY-MM-DDTHH:MM`. The only place a clock value is turned into text. */
export function formatLocal(d: Date): string {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 1 (Monday) to 7 (Sunday). */
export function weekday(date: string): number {
  const day = new Date(toMillis(date.slice(0, 10))).getUTCDay();
  return day === 0 ? 7 : day;
}

export const isDate = (s: string | null | undefined): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toMillis(s));
export const isDateTime = (s: string | null | undefined): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) && !Number.isNaN(toMillis(s));
