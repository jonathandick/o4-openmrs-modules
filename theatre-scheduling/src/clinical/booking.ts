// B1 to B7: what a booking may be saved as. Nothing reads the clock; `now` is handed in.
import { isActive } from './status.ts';
import { addMinutes, isDate, isTime, minutesBetween, weekday } from './time.ts';
import type { Booking, Priority, Theatre } from './types.ts';

export interface Candidate {
  patientKey: string;
  procedureId: string | null;
  priority: Priority | null;
  date: string | null;
  theatreId: string | null;
  start: string | null;
  /** As typed. */
  duration: string | null;
  surgeonId: string | null;
  anaesthesiaId: string | null;
}

export type RefusalReason =
  | 'required'
  | 'outOfRange'
  | 'past'
  | 'closedDay'
  | 'outsideHours'
  | 'theatreOverlap'
  | 'patientOverlap';

export interface Refusal {
  field: string;
  reason: RefusalReason;
  with?: string;
}

export interface BookingContext {
  bookings: Booking[];
  theatres: Theatre[];
  electiveDays: number[];
  minDurationMinutes: number;
  maxDurationMinutes: number;
  now: string;
  excludeId?: string;
}

/** T1: the slot as date-times. */
export function slotOf(booking: Pick<Booking, 'date' | 'start' | 'durationMinutes'>): { start: string; end: string } {
  const start = `${booking.date}T${booking.start}`;
  return { start, end: addMinutes(start, booking.durationMinutes) };
}

/** B6: an In theatre booking occupies its slot's start to the later of its slot's end and now. */
export function occupiedUntil(booking: Booking, now: string): string {
  const { end } = slotOf(booking);
  if (booking.status === 'inTheatre' && minutesBetween(end, now) > 0) return now;
  return end;
}

const blank = (s: string | null | undefined) => s === null || s === undefined || s.trim() === '';

/** The duration as a whole number from the bounds, or null. */
export function parseDuration(typed: string | null, min: number, max: number): number | null {
  if (typed === null) return null;
  const s = typed.trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= min && n <= max ? n : null;
}

/** Every refusal of B1 to B7, in the order of the rules; an empty list means the booking may be saved. */
export function bookingRefusals(candidate: Candidate, context: BookingContext): Refusal[] {
  const refusals: Refusal[] = [];
  const required: [string, string | null][] = [
    ['procedure', candidate.procedureId],
    ['priority', candidate.priority],
    ['date', candidate.date],
    ['theatre', candidate.theatreId],
    ['start', candidate.start],
    ['duration', candidate.duration],
    ['surgeon', candidate.surgeonId],
    ['anaesthesia', candidate.anaesthesiaId],
  ];
  for (const [field, value] of required) if (blank(value)) refusals.push({ field, reason: 'required' });

  const duration = blank(candidate.duration)
    ? null
    : parseDuration(candidate.duration, context.minDurationMinutes, context.maxDurationMinutes);
  if (!blank(candidate.duration) && duration === null) refusals.push({ field: 'duration', reason: 'outOfRange' });

  const { date, theatreId, start, priority } = candidate;
  if (duration === null || priority === null || !isDate(date) || !isTime(start) || blank(theatreId)) return refusals;

  const slotStart = `${date}T${start}`;
  const slotEnd = addMinutes(slotStart, duration);
  if (minutesBetween(context.now, slotStart) < 0) refusals.push({ field: 'start', reason: 'past' });

  if (priority === 'elective') {
    if (!context.electiveDays.includes(weekday(date))) refusals.push({ field: 'date', reason: 'closedDay' });
    const theatre = context.theatres.find((t) => t.id === theatreId);
    if (theatre && (start < theatre.opens || minutesBetween(`${date}T${theatre.closes}`, slotEnd) > 0)) {
      refusals.push({ field: 'start', reason: 'outsideHours' });
    }
  }

  const overlaps = (other: Booking) => {
    const o = slotOf(other);
    return minutesBetween(slotStart, occupiedUntil(other, context.now)) > 0 && minutesBetween(o.start, slotEnd) > 0;
  };
  const order = (a: Booking, b: Booking) => {
    const byStart = slotOf(a).start.localeCompare(slotOf(b).start);
    return byStart !== 0 ? byStart : a.number - b.number;
  };
  const others = context.bookings.filter((b) => isActive(b) && b.id !== context.excludeId);
  const inTheatre = others.filter((b) => b.theatreId === theatreId && overlaps(b)).sort(order);
  for (const b of inTheatre) refusals.push({ field: 'start', reason: 'theatreOverlap', with: b.id });
  const named = new Set(inTheatre.map((b) => b.id));
  const same = others.filter((b) => b.patient.key === candidate.patientKey && !named.has(b.id) && overlaps(b)).sort(order);
  for (const b of same) refusals.push({ field: 'start', reason: 'patientOverlap', with: b.id });
  return refusals;
}
