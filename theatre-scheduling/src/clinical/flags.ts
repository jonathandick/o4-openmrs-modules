// F1 to F3: at most one flag per booking.
import { slotOf } from './booking.ts';
import { addMinutes, minutesBetween } from './time.ts';
import type { Booking } from './types.ts';

export interface Flag {
  flag: 'late' | 'over' | 'open' | null;
  minutes: number | null;
}

export function bookingFlag(
  booking: Booking,
  { now, lateStartMinutes }: { now: string; lateStartMinutes: number },
): Flag {
  const today = now.slice(0, 10);
  if (booking.status === 'booked') {
    if (booking.date < today) return { flag: 'open', minutes: null };
    if (booking.date === today) {
      const late = minutesBetween(slotOf(booking).start, now);
      if (late > lateStartMinutes) return { flag: 'late', minutes: late };
    }
  }
  if (booking.status === 'inTheatre' && booking.inAt) {
    const over = minutesBetween(addMinutes(booking.inAt, booking.durationMinutes), now);
    if (over > 0) return { flag: 'over', minutes: over };
  }
  return { flag: null, minutes: null };
}
