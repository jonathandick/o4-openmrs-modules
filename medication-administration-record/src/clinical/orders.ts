// Orders on the page (rules O1 to O4).
import type { Order } from './types.ts';
import { DUE_TIMES } from './schedule.ts';
import { addDays } from './time.ts';

/** O2: as needed, else scheduled when its frequency per day is a line of DUE_TIMES, else no set times. */
export function orderKind(order: Order): 'scheduled' | 'asNeeded' | 'noSetTimes' {
  if (order.asNeeded) return 'asNeeded';
  if (order.perDay !== null && DUE_TIMES.some((line) => line.perDay === order.perDay)) return 'scheduled';
  return 'noSetTimes';
}

const nameOf = (order: Order): string => order.name.toLowerCase();

/** O1: the orders whose period overlaps the day and are not DISCONTINUE, in the order of O3. */
export function ordersOnDay(orders: Order[], day: string): Order[] {
  const dayStart = `${day}T00:00`;
  const nextDayStart = `${addDays(day, 1)}T00:00`;
  return orders
    .filter((o) => !o.discontinue && o.start < nextDayStart && (o.end === null || o.end > dayStart))
    .sort((a, b) => {
      const byName = nameOf(a).localeCompare(nameOf(b), 'en');
      if (byName !== 0) return byName;
      return a.start < b.start ? -1 : a.start > b.start ? 1 : 0;
    });
}

export type { DoseRecord, DoseState, Kind, Order, Status } from './types.ts';
