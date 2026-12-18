// The module's data folder. In this version it calls nothing: every order comes from a made-up
// list held in the browser's memory (`./mock/`), and every change is kept there until the page is
// reloaded. The functions have the shape of the calls that would replace the mock (spec, "What
// production would need"), so the screens do not change when it goes.
//
// Only this file reads the mock; no screen imports from `./mock/`.
import { nextStatus, ruleOf, type Action } from '../clinical/status.ts';
import { formatLocal } from '../clinical/time.ts';
import { seedOrders, type Order, type Result } from './mock/orders.ts';
import { newStudy } from './mock/studies.ts';

export type { Order, Result, Kind } from './mock/orders.ts';
export type { Study } from './mock/studies.ts';

/** A transition the rules refuse (T5, T6), or an order that is not there. */
export class TransitionRefused extends Error {
  readonly rule: string | undefined;
  constructor(message: string, rule?: string) {
    super(message);
    this.name = 'TransitionRefused';
    this.rule = rule;
  }
}

let orders: Order[] | undefined;

function current(): Order[] {
  orders ??= seedOrders(formatLocal(new Date()));
  return orders;
}

function find(id: string, action: Action): { order: Order; index: number } {
  const list = current();
  const index = list.findIndex((o) => o.id === id);
  if (index < 0) throw new TransitionRefused(`There is no order ${id}.`);
  const order = list[index];
  if (nextStatus(order.status, action) === null) {
    throw new TransitionRefused(
      `The order ${id} is ${order.status}; it cannot take the action ${action}.`,
      ruleOf(order.status, action),
    );
  }
  return { order, index };
}

function replace(index: number, next: Order): Order {
  current()[index] = next;
  return next;
}

/** Every order, with its status and what was recorded. */
export function listOrders(): Promise<Order[]> {
  return Promise.resolve(current().map((o) => ({ ...o })));
}

/** T1. */
export function startOrder(id: string, args: { at: string; by: string }): Promise<Order> {
  try {
    const { order, index } = find(id, 'start');
    return Promise.resolve(
      replace(index, {
        ...order,
        status: 'inProgress',
        startedAt: args.at,
        startedBy: args.by,
        study: order.kind === 'imaging' ? newStudy(order.id) : null,
      }),
    );
  } catch (error) {
    return Promise.reject(error as Error);
  }
}

/** T2. */
export function recordResult(id: string, args: { doneAt: string; by: string; result: Result }): Promise<Order> {
  try {
    const { order, index } = find(id, 'recordResult');
    return Promise.resolve(
      replace(index, { ...order, status: 'done', doneAt: args.doneAt, doneBy: args.by, result: { ...args.result } }),
    );
  } catch (error) {
    return Promise.reject(error as Error);
  }
}

/** T3 and T4. `reason` is the reason's text; `startedAt` is kept. */
export function markNotDone(
  id: string,
  args: { at: string; by: string; reason: string; note?: string | null },
): Promise<Order> {
  try {
    const { order, index } = find(id, 'notDone');
    const note = args.note?.trim();
    return Promise.resolve(
      replace(index, {
        ...order,
        status: 'notDone',
        notDoneAt: args.at,
        notDoneBy: args.by,
        notDoneReason: args.reason,
        notDoneNote: note === undefined || note === '' ? null : note,
      }),
    );
  } catch (error) {
    return Promise.reject(error as Error);
  }
}

/** Back to the starting list, dated from `load` (default: now): what a reload does. */
export function resetMock(load: string = formatLocal(new Date())): void {
  orders = seedOrders(load);
}
