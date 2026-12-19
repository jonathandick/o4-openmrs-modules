// The order's fulfiller status after an event (spec rule F3).
import { orderStatus } from './order.ts';
import type { DispenseEvent, EventKind, Order, Settings } from './types.ts';

/** The status the backend should hold once `event` is added to the order's events, or null (cleared). */
export function fulfillerAfter(
  order: Order,
  event: { kind: EventKind; quantity: number | null; unitCode: string | null },
  today: string,
  settings: Settings,
): 'COMPLETED' | 'ON_HOLD' | 'DECLINED' | null {
  const added: DispenseEvent = {
    uuid: '',
    orderUuid: order.uuid,
    kind: event.kind,
    at: '9999-12-31T23:59',
    recordedAt: '9999-12-31T23:59',
    drug: null,
    quantity: event.quantity,
    unitCode: event.unitCode,
    unitName: null,
    substitution: null,
    reason: null,
    by: null,
    location: null,
  };
  const status = orderStatus({ ...order, events: [...order.events, added] }, today, settings);
  if (status === 'dispensed') return 'COMPLETED';
  if (status === 'paused') return 'ON_HOLD';
  if (status === 'declined') return 'DECLINED';
  return null;
}
