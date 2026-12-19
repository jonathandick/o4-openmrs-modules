// Times are `YYYY-MM-DDTHH:MM` and days `YYYY-MM-DD`, on the clinic's clock. Nothing here reads the clock.
export function minutesOf(time: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(time);
  if (m === null) return Number.NaN;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])) / 60000;
}

export function timeOfMinutes(minutes: number): string {
  return new Date(minutes * 60000).toISOString().slice(0, 16);
}

export const dayOf = (time: string): string => time.slice(0, 10);

export function addDays(day: string, n: number): string {
  return timeOfMinutes(minutesOf(`${day}T00:00`) + n * 1440).slice(0, 10);
}

/** The time to the minute: seconds and anything after are dropped. */
export const toMinute = (time: string): string => time.slice(0, 16);
