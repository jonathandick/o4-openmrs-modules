// Times are `YYYY-MM-DDTHH:MM` on the clinic's clock. These functions work on that text alone:
// no clock is read, no time zone is involved, so a day with a clock change is a day like another.

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** Minutes since 1970-01-01T00:00 of the text, counted as if every day had 24 hours. */
export function toMinutes(time: string): number {
  const match = PATTERN.exec(time);
  if (match === null) throw new Error(`not a time of the form YYYY-MM-DDTHH:MM: ${time}`);
  const [, y, mo, d, h, mi] = match.map(Number);
  return Date.UTC(y, mo - 1, d, h, mi) / 60000;
}

/** The text of a count of minutes since 1970-01-01T00:00. */
export function fromMinutes(minutes: number): string {
  return new Date(minutes * 60000).toISOString().slice(0, 16);
}

/** The time `delta` minutes after `time` (before, when negative). */
export function shiftMinutes(time: string, delta: number): string {
  return fromMinutes(toMinutes(time) + delta);
}

/** The date `days` after `date` (`YYYY-MM-DD`). */
export function addDays(date: string, days: number): string {
  return shiftMinutes(`${date}T00:00`, days * 1440).slice(0, 10);
}

/** The time as local text from the parts a `Date` gives: used by the one caller that reads a clock. */
export function formatLocal(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}
