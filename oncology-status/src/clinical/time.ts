// Days are `YYYY-MM-DD` and times `YYYY-MM-DDTHH:MM`, on the clinic's clock. Nothing here reads the clock.
export const dayOf = (time: string): string => time.slice(0, 10);

function dayNumber(day: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (m === null) return Number.NaN;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000;
}

/** Calendar days from `from` to `to`: from 5 Nov to 18 Dec is 43. */
export const daysBetween = (from: string, to: string): number => dayNumber(to) - dayNumber(from);

export function addDays(day: string, n: number): string {
  return new Date((dayNumber(day) + n) * 86400000).toISOString().slice(0, 10);
}
