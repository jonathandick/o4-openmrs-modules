// Due times and windows (rules S1 to S3, W1). The tables are the code's; each line names its rule.
import type { Order } from './types.ts';
import { orderKind } from './orders.ts';

const every = (hours: number): string[] =>
  Array.from({ length: 24 / hours }, (_, i) => `${String(i * hours).padStart(2, '0')}:00`);

/** S1: the standard times by frequency per day. */
export const DUE_TIMES: Array<{ rule: 'S1'; perDay: number; times: string[] }> = [
  { rule: 'S1', perDay: 1, times: ['08:00'] },
  { rule: 'S1', perDay: 2, times: ['08:00', '20:00'] },
  { rule: 'S1', perDay: 3, times: ['06:00', '14:00', '22:00'] },
  { rule: 'S1', perDay: 4, times: ['00:00', '06:00', '12:00', '18:00'] },
  { rule: 'S1', perDay: 6, times: ['02:00', '06:00', '10:00', '14:00', '18:00', '22:00'] },
  { rule: 'S1', perDay: 8, times: every(3) },
  { rule: 'S1', perDay: 12, times: every(2) },
  { rule: 'S1', perDay: 24, times: every(1) },
];

/** W1: the window either side of a due time, in minutes, by frequency per day. */
export const WINDOWS: Array<{ rule: 'W1'; perDay: number; minutes: number }> = [
  { rule: 'W1', perDay: 1, minutes: 120 },
  { rule: 'W1', perDay: 2, minutes: 60 },
  { rule: 'W1', perDay: 3, minutes: 60 },
  { rule: 'W1', perDay: 4, minutes: 60 },
  { rule: 'W1', perDay: 6, minutes: 60 },
  { rule: 'W1', perDay: 8, minutes: 30 },
  { rule: 'W1', perDay: 12, minutes: 30 },
  { rule: 'W1', perDay: 24, minutes: 30 },
];

export function windowMinutes(perDay: number | null): number | null {
  return WINDOWS.find((line) => line.perDay === perDay)?.minutes ?? null;
}

/** S2, S3: a scheduled order's doses on the day: at or after its start, before its end. */
export function dueTimes(order: Order, day: string): string[] {
  if (orderKind(order) !== 'scheduled') return [];
  const line = DUE_TIMES.find((l) => l.perDay === order.perDay);
  if (line === undefined) return [];
  return line.times.map((t) => `${day}T${t}`).filter((due) => due >= order.start && (order.end === null || due < order.end));
}
