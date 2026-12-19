// Dates (spec rules A4, F4 to F6). `YYYY-MM-DD` strings compare as text; nothing here reads the clock.
export type DateRefusal = 'future' | 'beforeStart';

export const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s);

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export function parseDay(date: string): { y: number; m: number; d: number } {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number) as [number, number, number];
  return { y, m, d };
}

export function formatDay(y: number, m: number, d: number): string {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

export const daysInMonth = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Calendar months added to a date; a day the month lacks becomes the month's last day. */
export function addMonths(date: string, n: number): string {
  const { y, m, d } = parseDay(date);
  const index = y * 12 + (m - 1) + n;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return formatDay(year, month, Math.min(d, daysInMonth(year, month)));
}

export function addDays(date: string, n: number): string {
  const { y, m, d } = parseDay(date);
  const moved = new Date(Date.UTC(y, m - 1, d + n));
  return formatDay(moved.getUTCFullYear(), moved.getUTCMonth() + 1, moved.getUTCDate());
}

/** F4, F5, F6: in this order, after today ('future'), before `notBefore` ('beforeStart'). The same day is accepted. */
export function dateRefusal(date: string, rules: { today: string; notBefore: string | null }): DateRefusal | null {
  if (date > rules.today) return 'future';
  if (rules.notBefore !== null && date < rules.notBefore) return 'beforeStart';
  return null;
}
