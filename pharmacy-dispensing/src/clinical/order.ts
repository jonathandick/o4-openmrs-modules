// An order's figures and status (spec rules O1, O2, D1, S1, A1).
import type { DispenseEvent, Order, OrderStatus, Settings } from './types.ts';

const text = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** O2: the order events are kept in: by `at`, then `recordedAt`, then `uuid`, oldest first. */
export function compareEvents(a: DispenseEvent, b: DispenseEvent): number {
  return text(a.at, b.at) || text(a.recordedAt, b.recordedAt) || text(a.uuid, b.uuid);
}

export function sortEvents(events: DispenseEvent[]): DispenseEvent[] {
  return [...events].sort(compareEvents);
}

/** O1: a dispense counts when it has a quantity in the order's own unit. */
export function isCounted(event: DispenseEvent, order: Order): boolean {
  return event.kind === 'dispensed' && event.quantity !== null && event.unitCode === order.quantityUnit.code;
}

export function orderFigures(order: Order): { perFill: number; refills: number; authorised: number; dispensed: number; left: number } {
  const perFill = order.quantity;
  const refills = order.refills;
  const authorised = perFill * (1 + refills);
  let dispensed = 0;
  for (const event of order.events) if (isCounted(event, order)) dispensed += event.quantity as number;
  return { perFill, refills, authorised, dispensed, left: Math.max(0, authorised - dispensed) };
}

/** The latest event of the order (O2), or null. */
export function latestEvent(order: Order): DispenseEvent | null {
  const sorted = sortEvents(order.events);
  return sorted.length === 0 ? null : sorted[sorted.length - 1];
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** D1: the date `days` days before `today`, on the calendar. */
export function sinceDate(today: string, days: number): string {
  const [y, m, d] = today.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d - days));
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function isExpired(prescribedAt: string, today: string, days: number): boolean {
  return prescribedAt.slice(0, 10) < sinceDate(today, days);
}

export interface StatusRule {
  rule: string;
  status: OrderStatus;
  when: (order: Order, today: string, settings: Settings) => boolean;
}

/** S1: the first line that applies gives the order's status. One table, in the spec's order. */
export const ORDER_STATUS_RULES: StatusRule[] = [
  { rule: 'S1a', status: 'dispensed', when: (order) => orderFigures(order).left === 0 || order.backendStatus === 'completed' },
  { rule: 'S1b', status: 'stopped', when: (order) => order.backendStatus === 'cancelled' || order.backendStatus === 'entered-in-error' },
  { rule: 'S1c', status: 'declined', when: (order) => latestEvent(order)?.kind === 'declined' },
  { rule: 'S1d', status: 'expired', when: (order, today, settings) => isExpired(order.prescribedAt, today, settings.expiryDays) },
  { rule: 'S1e', status: 'paused', when: (order) => latestEvent(order)?.kind === 'paused' },
  { rule: 'S1f', status: 'partlyDispensed', when: (order) => orderFigures(order).dispensed > 0 },
  { rule: 'S1g', status: 'awaiting', when: () => true },
];

export function orderStatus(order: Order, today: string, settings: Settings): OrderStatus {
  for (const line of ORDER_STATUS_RULES) if (line.when(order, today, settings)) return line.status;
  return 'awaiting';
}

/** A1: the actions offered for a status. */
export function actionsFor(status: OrderStatus): ('dispense' | 'pause' | 'decline')[] {
  if (status === 'awaiting' || status === 'partlyDispensed') return ['dispense', 'pause', 'decline'];
  if (status === 'paused') return ['dispense', 'decline'];
  return [];
}
