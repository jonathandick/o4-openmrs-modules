// Clock hours in the browser's local time. Times are milliseconds since 1970. Nothing here reads
// the clock: every function is given the time it works on.

const two = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM-DDTHH:MM`, local time: what a date-and-time field holds. */
export function localMinute(time: number): string {
  const d = new Date(time);
  return `${String(d.getFullYear())}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** The clock hour a time falls in, as a column name: `YYYY-MM-DDTHH:00`. (Rule T1.) */
export function columnOf(time: number): string {
  return `${localMinute(time).slice(0, 13)}:00`;
}

/** `HH:MM` as hours and minutes, or undefined when it is not one. */
export function parseClock(text: string): { hours: number; minutes: number } | undefined {
  const match = /^(\d{2}):(\d{2})$/.exec(text);
  if (match === null) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return undefined;
  return { hours, minutes };
}

/**
 * The first moment of the fluid day a time belongs to (rule T1): the latest `startsAt` (`HH:MM`,
 * local) at or before the time. 06:59 with the day starting 07:00 is in the day before.
 * Returns `YYYY-MM-DDTHH:MM`.
 */
export function fluidDayOf(time: number, startsAt: string): string {
  const at = parseClock(startsAt) ?? { hours: 7, minutes: 0 };
  const d = new Date(time);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), at.hours, at.minutes, 0, 0);
  if (start.getTime() > time) start.setDate(start.getDate() - 1);
  return localMinute(start.getTime());
}

/** The 24 clock-hour columns of the fluid day that starts at `dayStart` (`YYYY-MM-DDTHH:MM`). */
export function dayColumns(dayStart: string): string[] {
  const first = new Date(dayStart);
  const columns: string[] = [];
  for (let i = 0; i < 24; i += 1) {
    columns.push(columnOf(new Date(first.getFullYear(), first.getMonth(), first.getDate(), first.getHours() + i).getTime()));
  }
  return columns;
}

/** The start of the fluid day `days` away from the one that starts at `dayStart`. */
export function shiftDay(dayStart: string, days: number): string {
  const d = new Date(dayStart);
  return localMinute(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes()).getTime());
}
