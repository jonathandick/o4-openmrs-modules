// Calendar-day arithmetic on `YYYY-MM-DD` strings, the clinic's calendar (rule V6). Nothing here
// reads the clock: today is always given.

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** True for a real calendar day written `YYYY-MM-DD`. */
export function isDay(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (m === null) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

/**
 * Rule V6: `months` calendar months after a day. A day the month lacks (31 Aug + 6 months) is that
 * month's last day.
 */
export function addMonths(day: string, months: number): string {
  const [y, mo, d] = day.split('-').map(Number) as [number, number, number];
  const index = y * 12 + (mo - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${pad(year, 4)}-${pad(month)}-${pad(Math.min(d, last))}`;
}
