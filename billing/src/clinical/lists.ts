// Today's bills, a patient's bills, the totals and the day's bounds (spec, rules L1, L2, U1, U2, D1).
import type { Bill, Status } from './types.ts';
import { billFigures } from './bill.ts';

/** L1: newest first; ties by receipt number, the greater first, compared as text. */
export function dayList(bills: Bill[]): Bill[] {
  return [...bills].sort((a, b) => {
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
    if (a.receiptNumber !== b.receiptNumber) return a.receiptNumber < b.receiptNumber ? 1 : -1;
    return 0;
  });
}

/** L2: the same order. */
export function patientList(bills: Bill[]): Bill[] {
  return dayList(bills);
}

export type Tab = 'all' | Status;

export function filterByStatus(bills: Bill[], tab: Tab): Bill[] {
  return tab === 'all' ? bills : bills.filter((bill) => billFigures(bill).status === tab);
}

export interface DayTotals {
  bills: number;
  billed: number;
  collected: number;
  waived: number;
  outstanding: number;
  byStatus: Record<Status, number>;
}

/** U1 */
export function dayTotals(bills: Bill[]): DayTotals {
  const totals: DayTotals = { bills: bills.length, billed: 0, collected: 0, waived: 0, outstanding: 0, byStatus: { pending: 0, partlyPaid: 0, paid: 0, waived: 0 } };
  for (const bill of bills) {
    const f = billFigures(bill);
    totals.billed += f.total;
    totals.collected += f.paid;
    totals.waived += f.waived;
    totals.outstanding += f.balance;
    totals.byStatus[f.status] += 1;
  }
  return totals;
}

/** U2 */
export function patientTotals(bills: Bill[]): { owing: number; unpaid: number } {
  let owing = 0;
  let unpaid = 0;
  for (const bill of bills) {
    const { balance } = billFigures(bill);
    owing += balance;
    if (balance > 0) unpaid += 1;
  }
  return { owing, unpaid };
}

/** D1: the first and last instants of a date on a clock `offsetMinutes` east of UTC. */
export function dayBounds(date: string, offsetMinutes: number): [string, string] {
  const sign = offsetMinutes < 0 ? '-' : '+';
  const abs = Math.abs(offsetMinutes);
  const zone = `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}${String(abs % 60).padStart(2, '0')}`;
  return [`${date}T00:00:00.000${zone}`, `${date}T23:59:59.999${zone}`];
}
