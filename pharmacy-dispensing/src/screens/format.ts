// Dates, times and quantities for the screens. Texts come from translations; these only put parts together.
import type { TFunction } from 'i18next';
import { formatQuantity } from '../clinical/quantity.ts';
import type { Order } from '../clinical/types.ts';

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

/** `Mon 21 Dec 2026, 10:30` from `YYYY-MM-DDTHH:MM…`. */
export function dayTime(t: TFunction, dateTime: string): string {
  return `${longDay(t, dateTime.slice(0, 10))}, ${dateTime.slice(11, 16)}`;
}

/** Today on the browser's clock, `YYYY-MM-DD`. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "11 Tablet": a quantity in hundredths with the order's unit. */
export function withUnit(hundredths: number, order: Order): string {
  return `${formatQuantity(hundredths)} ${order.quantityUnit.name}`.trim();
}

/** The drug of an order as shown: its name, or its concept's name and "(any formulation)". */
export function drugLabel(t: TFunction, order: Order): string {
  if (order.drug) return order.drug.name;
  return t('anyFormulation', '{{name}} (any formulation)', { name: order.concept?.name ?? '', interpolation: { escapeValue: false } });
}
