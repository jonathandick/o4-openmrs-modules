// S1 to S8, I1, RB1 and A1. The transitions are one table, each line naming its rule.
import type { Action, Booking, OfferedAction, Status } from './types.ts';

export interface Transition {
  rule: string;
  from: Status;
  action: Action;
  /** The status reached, or null when the rule refuses the action. */
  to: Status | null;
}

const FINAL: Status[] = ['done', 'postponed', 'cancelled'];
const ACTIONS: Action[] = ['intoTheatre', 'outOfTheatre', 'postpone', 'cancel'];

export const TRANSITIONS: Transition[] = [
  { rule: 'S1', from: 'booked', action: 'intoTheatre', to: 'inTheatre' },
  { rule: 'S2', from: 'inTheatre', action: 'outOfTheatre', to: 'done' },
  { rule: 'S3', from: 'booked', action: 'postpone', to: 'postponed' },
  { rule: 'S4', from: 'booked', action: 'cancel', to: 'cancelled' },
  // S5: a case in theatre only comes out of theatre.
  { rule: 'S5', from: 'inTheatre', action: 'postpone', to: null },
  { rule: 'S5', from: 'inTheatre', action: 'cancel', to: null },
  // S6: done, postponed and cancelled are final.
  ...FINAL.flatMap((from) => ACTIONS.map((action): Transition => ({ rule: 'S6', from, action, to: null }))),
  // S7: a case goes into theatre first.
  { rule: 'S7', from: 'booked', action: 'outOfTheatre', to: null },
  { rule: 'S8', from: 'inTheatre', action: 'intoTheatre', to: null },
];

/** The status an action leads to, or null when the rules refuse it. */
export function nextStatus(from: Status, action: Action): Status | null {
  return TRANSITIONS.find((t) => t.from === from && t.action === action)?.to ?? null;
}

/** The rule that settles an action from a status. */
export function ruleOf(from: Status, action: Action): string | undefined {
  return TRANSITIONS.find((t) => t.from === from && t.action === action)?.rule;
}

/** A1: the actions offered for a booking, in order. `today` is `YYYY-MM-DD`. */
export function actionsFor(
  booking: Pick<Booking, 'status' | 'date' | 'rebookedAs'>,
  today: string,
): OfferedAction[] {
  switch (booking.status) {
    case 'booked':
      return booking.date === today ? ['intoTheatre', 'postpone', 'cancel', 'view'] : ['postpone', 'cancel', 'view'];
    case 'inTheatre':
      return ['outOfTheatre', 'view'];
    case 'postponed':
      return booking.rebookedAs ? ['view'] : ['rebook', 'view'];
    default:
      return ['view'];
  }
}

/** RB1: a postponed booking with no rebooking. */
export function canRebook(booking: Pick<Booking, 'status' | 'rebookedAs'>): boolean {
  return booking.status === 'postponed' && !booking.rebookedAs;
}

/** An active booking is booked, in theatre or done. */
export function isActive(booking: Pick<Booking, 'status'>): boolean {
  return booking.status === 'booked' || booking.status === 'inTheatre' || booking.status === 'done';
}
