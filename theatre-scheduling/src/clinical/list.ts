// L1, L2, U1 and U2: what each page lists.
import { slotOf } from './booking.ts';
import { isActive } from './status.ts';
import { minutesBetween, weekday } from './time.ts';
import type { Booking, Theatre } from './types.ts';

export interface TheatreDay {
  theatreId: string;
  bookings: Booking[];
  cases: number;
  bookedMinutes: number;
  hoursMinutes: number;
  percent: number | null;
  closed: boolean;
}

const bySlot = (a: Booking, b: Booking) => {
  const byStart = slotOf(a).start.localeCompare(slotOf(b).start);
  return byStart !== 0 ? byStart : a.number - b.number;
};

/** L1 and U1: per theatre, in order, the day's bookings and how much of the theatre's hours is booked. */
export function dayList(
  bookings: Booking[],
  date: string,
  { theatres, electiveDays }: { theatres: Theatre[]; electiveDays: number[] },
): TheatreDay[] {
  return theatres.map((theatre) => {
    const mine = bookings.filter((b) => b.date === date && b.theatreId === theatre.id).sort(bySlot);
    const active = mine.filter(isActive);
    const opens = `${date}T${theatre.opens}`;
    const closes = `${date}T${theatre.closes}`;
    let bookedMinutes = 0;
    for (const b of active) {
      const slot = slotOf(b);
      const from = slot.start > opens ? slot.start : opens;
      const to = slot.end < closes ? slot.end : closes;
      bookedMinutes += Math.max(0, minutesBetween(from, to));
    }
    const hoursMinutes = Math.max(0, minutesBetween(opens, closes));
    const closed = !electiveDays.includes(weekday(date));
    return {
      theatreId: theatre.id,
      bookings: mine,
      cases: active.length,
      bookedMinutes,
      hoursMinutes,
      percent: closed || hoursMinutes === 0 ? null : Math.floor((bookedMinutes * 100) / hoursMinutes + 0.5),
      closed,
    };
  });
}

/** U2: Booked bookings dated before today: their count and distinct dates, oldest first. */
export function openEarlier(bookings: Booking[], today: string): { count: number; dates: string[] } {
  const open = bookings.filter((b) => b.status === 'booked' && b.date < today);
  return { count: open.length, dates: [...new Set(open.map((b) => b.date))].sort() };
}

/** L2: the patient's bookings: open ones oldest first, then the rest newest first. */
export function patientList(bookings: Booking[], patientKey: string): { open: Booking[]; closed: Booking[] } {
  const mine = bookings.filter((b) => b.patient.key === patientKey);
  const open = mine.filter((b) => b.status === 'booked' || b.status === 'inTheatre').sort(bySlot);
  const closed = mine
    .filter((b) => b.status !== 'booked' && b.status !== 'inTheatre')
    .sort((a, b) => -bySlot(a, b));
  return { open, closed };
}
