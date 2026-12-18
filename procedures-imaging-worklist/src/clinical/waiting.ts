// How long an Ordered order has waited and whether that is too long (spec, W1 to W4).
import { dueAt, type Urgency } from './order.ts';
import { toMinutes } from './time.ts';

export interface WaitingOrder {
  urgency: Urgency;
  orderedAt: string;
  scheduledDate: string | null;
}

export interface WaitingSettings {
  now: string;
  statWaitMinutes: number;
  routineWaitHours: number;
}

export type Waiting = { notYetDue: true } | { notYetDue: false; minutes: number; over: 'stat' | 'routine' | null };

export function waiting(order: WaitingOrder, settings: WaitingSettings): Waiting {
  const due = toMinutes(dueAt(order));
  const now = toMinutes(settings.now);
  if (order.urgency === 'ON_SCHEDULED_DATE' && now < due) return { notYetDue: true };
  const minutes = Math.max(0, now - due);
  if (order.urgency === 'STAT') {
    return { notYetDue: false, minutes, over: minutes > settings.statWaitMinutes ? 'stat' : null };
  }
  return { notYetDue: false, minutes, over: minutes > settings.routineWaitHours * 60 ? 'routine' : null };
}

/** A length of minutes as hours and minutes: 80 is `{ hours: 1, minutes: 20 }`. */
export function splitMinutes(total: number): { hours: number; minutes: number } {
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

/** A threshold in words' parts (W2): under 60 minutes in minutes, otherwise in hours (90 minutes is 1.5 h). */
export function thresholdParts(minutes: number): { unit: 'min' | 'h'; value: number } {
  if (minutes < 60) return { unit: 'min', value: minutes };
  return { unit: 'h', value: Math.round((minutes / 60) * 100) / 100 };
}
