// Dates, times and lists for the screens. Texts come from translations; these only put parts together.
import type { TFunction } from 'i18next';
import type { Bill } from '../clinical/types.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** `Mon 21 Dec 2026` from `YYYY-MM-DD`. */
export function longDay(t: TFunction, date: string): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${t(`weekdayShort${w}`, DAYS[w])} ${d} ${t(`month${m}`, MONTHS[m - 1])} ${y}`;
}

/** `Mon 21 Dec 2026, 10:30` from `YYYY-MM-DDTHH:MM`. */
export function dayTime(t: TFunction, dateTime: string): string {
  return `${longDay(t, dateTime.slice(0, 10))}, ${dateTime.slice(11, 16)}`;
}

/** Today on the browser's clock, `YYYY-MM-DD`. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "Consultation, Malaria rapid test ×2": the services in line order, with the quantity after one above 1. */
export function itemsText(bill: Bill): string {
  return bill.lines.map((l) => (l.quantity > 1 ? `${l.serviceName} ×${l.quantity}` : l.serviceName)).join(', ');
}
