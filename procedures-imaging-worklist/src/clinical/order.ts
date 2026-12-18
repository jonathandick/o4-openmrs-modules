// The order of each tab (spec, L1 to L4) and when an order became due.
import { toMinutes } from './time.ts';
import type { Status } from './status.ts';

export type Urgency = 'STAT' | 'ROUTINE' | 'ON_SCHEDULED_DATE';

export interface SortableOrder {
  id: string;
  number: number;
  urgency: Urgency;
  orderedAt: string;
  scheduledDate: string | null;
  startedAt: string | null;
  doneAt: string | null;
  notDoneAt: string | null;
}

/** L1's due time: when the order was made for Stat and Routine, 00:00 of its date for Scheduled. */
export function dueAt(order: Pick<SortableOrder, 'urgency' | 'orderedAt' | 'scheduledDate'>): string {
  if (order.urgency === 'ON_SCHEDULED_DATE' && order.scheduledDate !== null) return `${order.scheduledDate}T00:00`;
  return order.orderedAt;
}

const minutes = (time: string | null): number => (time === null ? 0 : toMinutes(time));
const byNumber = (a: SortableOrder, b: SortableOrder) => a.number - b.number;

/** Orders in the order of the tab (L1 to L2 for Ordered and In progress, L3 for Done and Not done; L4 breaks ties). */
export function sortForTab<T extends SortableOrder>(tab: Status, orders: readonly T[], now: string): T[] {
  const nowMinutes = toMinutes(now);
  const copy = [...orders];
  switch (tab) {
    case 'ordered': {
      // 0: Stat. 1: Routine and Scheduled once due. 2: Scheduled not yet due.
      const group = (o: T) => (o.urgency === 'STAT' ? 0 : toMinutes(dueAt(o)) > nowMinutes ? 2 : 1);
      return copy.sort((a, b) => {
        const ga = group(a);
        const gb = group(b);
        if (ga !== gb) return ga - gb;
        if (ga === 0) return minutes(a.orderedAt) - minutes(b.orderedAt) || byNumber(a, b);
        if (ga === 1) return toMinutes(dueAt(a)) - toMinutes(dueAt(b)) || byNumber(a, b);
        return (
          toMinutes(dueAt(a)) - toMinutes(dueAt(b)) || minutes(a.orderedAt) - minutes(b.orderedAt) || byNumber(a, b)
        );
      });
    }
    case 'inProgress':
      return copy.sort((a, b) => {
        const sa = a.urgency === 'STAT' ? 0 : 1;
        const sb = b.urgency === 'STAT' ? 0 : 1;
        return sa - sb || minutes(a.startedAt) - minutes(b.startedAt) || byNumber(a, b);
      });
    case 'done':
      return copy.sort((a, b) => minutes(b.doneAt) - minutes(a.doneAt) || byNumber(a, b));
    case 'notDone':
      return copy.sort((a, b) => minutes(b.notDoneAt) - minutes(a.notDoneAt) || byNumber(a, b));
  }
}
