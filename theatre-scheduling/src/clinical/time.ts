// T1 to T3. Pure: no clock is read here.
const pad = (n: number, width = 2) => String(n).padStart(width, '0');

function parts(dateTime: string): number[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(dateTime);
  if (!m) return [Number.NaN, Number.NaN, Number.NaN, Number.NaN, Number.NaN];
  return m.slice(1).map(Number);
}

function toMillis(dateTime: string): number {
  const [y, mo, d, h, mi] = parts(dateTime);
  return Date.UTC(y, mo - 1, d, h, mi);
}

/** `YYYY-MM-DDTHH:MM` plus `minutes` (negative allowed). */
export function addMinutes(dateTime: string, minutes: number): string {
  const d = new Date(toMillis(dateTime) + minutes * 60000);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** Whole minutes from `from` to `to`; negative when `to` is earlier. */
export function minutesBetween(from: string, to: string): number {
  return Math.round((toMillis(to) - toMillis(from)) / 60000);
}

/** T3: Monday is 1, Sunday is 7. `date` is `YYYY-MM-DD`. */
export function weekday(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 ? 7 : day;
}

/** T2: "<h> h <m> min" from 60 minutes, "<m> min" under 60. */
export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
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

export const isDate = (s: string | null | undefined): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toMillis(`${s}T00:00`));
export const isTime = (s: string | null | undefined): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** A person's age in whole years on `today` (both `YYYY-MM-DD`), or null when the birth date is not a date. */
export function ageInYears(birthDate: string | null | undefined, today: string): number | null {
  if (!isDate(birthDate)) return null;
  let age = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  if (today.slice(5) < birthDate.slice(5)) age -= 1;
  return age < 0 ? null : age;
}
