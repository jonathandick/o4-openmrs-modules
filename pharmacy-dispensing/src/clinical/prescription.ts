// Prescriptions and lists (spec rules P1 to P4, L1 to L3, C1, C2).
import { compareEvents, orderStatus, sortEvents } from './order.ts';
import type { DispenseEvent, Order, OrderStatus, Prescription, Settings } from './types.ts';

export type PrescriptionStatus = 'toDispense' | 'paused' | 'done';
export type Tab = 'toDispense' | 'paused' | 'all';

const text = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const isToDispense = (s: OrderStatus) => s === 'awaiting' || s === 'partlyDispensed';

/** P1 */
export function prescriptionStatus(statuses: OrderStatus[]): PrescriptionStatus {
  if (statuses.some(isToDispense)) return 'toDispense';
  if (statuses.some((s) => s === 'paused')) return 'paused';
  return 'done';
}

/** P2 */
export function orderCounts(statuses: OrderStatus[]): { toDispense: number; paused: number; done: number } {
  const toDispense = statuses.filter(isToDispense).length;
  const paused = statuses.filter((s) => s === 'paused').length;
  return { toDispense, paused, done: statuses.length - toDispense - paused };
}

/** P4: by the number formed by the last run of digits in the order number; none last; ties by number text, then uuid. */
function numberOf(orderNumber: string): number | null {
  const runs = orderNumber.match(/\d+/g);
  return runs ? Number(runs[runs.length - 1]) : null;
}

export function ordersInPrescription(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => {
    const x = numberOf(a.orderNumber);
    const y = numberOf(b.orderNumber);
    if (x !== y) {
      if (x === null) return 1;
      if (y === null) return -1;
      if (x !== y) return x - y;
    }
    return text(a.orderNumber, b.orderNumber) || text(a.uuid, b.uuid);
  });
}

/** P3 */
export function drugNames(prescription: Prescription): string[] {
  const names = new Set<string>();
  for (const order of prescription.orders) {
    const name = order.drug?.name ?? order.concept?.name ?? '';
    if (name !== '') names.add(name);
  }
  return [...names].sort((a, b) => text(a.toLowerCase(), b.toLowerCase()) || text(a, b));
}

export function prescriberNames(prescription: Prescription): string[] {
  const names: string[] = [];
  for (const order of ordersInPrescription(prescription.orders)) {
    if (order.prescriber !== '' && !names.includes(order.prescriber)) names.push(order.prescriber);
  }
  return names;
}

/** L1 */
export function prescriptionList(prescriptions: Prescription[]): Prescription[] {
  return [...prescriptions].sort((a, b) => text(b.prescribedAt, a.prescribedAt) || text(b.encounterUuid, a.encounterUuid));
}

export function byTab(prescriptions: Prescription[], tab: Tab, today: string, settings: Settings): Prescription[] {
  if (tab === 'all') return prescriptions;
  return prescriptions.filter((p) => prescriptionStatus(p.orders.map((o) => orderStatus(o, today, settings))) === tab);
}

/** L2 */
export function matchesSearch(prescription: Prescription, search: string): boolean {
  const needle = search.trim().toLowerCase();
  if (needle === '') return true;
  return prescription.patient.name.toLowerCase().includes(needle) || prescription.patient.identifier.toLowerCase().includes(needle);
}

/** L3 */
export function lastDispensed(prescription: Prescription): { at: string; by: string | null } | null {
  const events = sortEvents(prescription.orders.flatMap((o) => o.events).filter((e) => e.kind === 'dispensed'));
  const last = events[events.length - 1];
  return last ? { at: last.at, by: last.by } : null;
}

/** C1 */
export function chartOrders(orders: Order[]): Order[] {
  const inOrder = ordersInPrescription(orders);
  return [...orders].sort((a, b) => text(b.prescribedAt, a.prescribedAt) || inOrder.indexOf(b) - inOrder.indexOf(a));
}

/** C2 */
export function chartEvents(orders: Order[]): { event: DispenseEvent; order: Order }[] {
  const all = orders.flatMap((order) => order.events.map((event) => ({ event, order })));
  return all.sort((a, b) => compareEvents(b.event, a.event));
}
