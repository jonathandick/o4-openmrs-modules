// The module's data folder. In this version it calls no backend: every booking comes from a made-up list
// kept in the tab's `sessionStorage` (`./mock/`), and every change is kept there until the tab is closed
// or the list is reset. The functions have the shape of the calls that would replace the mock (spec, "What
// production would need"), so the screens do not change when it goes. Only this file reads the mock.
import { bookingRefusals, parseDuration, type Candidate, type Refusal } from '../clinical/booking.ts';
import { DEFAULT_SETTINGS, type TheatreSettings } from '../clinical/defaults.ts';
import { nextStatus, ruleOf } from '../clinical/status.ts';
import { formatLocal } from '../clinical/time.ts';
import { inAtRefusal, outAtRefusal, signInRefusal, stopRefusals } from '../clinical/times.ts';
import type { Action, BookedPatient, Booking, SignIn } from '../clinical/types.ts';
import { seedBookings } from './mock/bookings.ts';
import { SURGEONS, type Surgeon } from './mock/surgeons.ts';

export type { Booking } from '../clinical/types.ts';

export const STORAGE_KEY = 'o4-theatre-scheduling-mock';

/** A booking the rules refuse (B1 to B7). */
export class BookingRefused extends Error {
  readonly refusals: Refusal[];
  constructor(refusals: Refusal[]) {
    super(`The booking is refused: ${refusals.map((r) => `${r.field} ${r.reason}`).join(', ')}.`);
    this.name = 'BookingRefused';
    this.refusals = refusals;
  }
}

/** A change of status or a time the rules refuse (S5 to S8, I1, RB1, R3 to R6). */
export class TransitionRefused extends Error {
  readonly rule: string | undefined;
  constructor(message: string, rule?: string) {
    super(message);
    this.name = 'TransitionRefused';
    this.rule = rule;
  }
}

/** The form's values, with the patient and the note. `duration` may be typed text or a number. */
export interface BookingInput {
  patient: BookedPatient;
  procedureId: string | null;
  priority: 'elective' | 'emergency' | null;
  date: string | null;
  theatreId: string | null;
  start: string | null;
  duration: string | number | null;
  surgeonId: string | null;
  anaesthesiaId: string | null;
  note?: string;
}

interface Options {
  by: string;
  now: string;
  settings?: Partial<TheatreSettings>;
}

interface Stored {
  load: string;
  bookings: Booking[];
}

let memory: Stored | undefined;

function storage(): Storage | undefined {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
}

function read(): Stored {
  const area = storage();
  if (area) {
    try {
      const text = area.getItem(STORAGE_KEY);
      if (text) return JSON.parse(text) as Stored;
    } catch {
      // Fall through to a fresh list.
    }
  } else if (memory) {
    return memory;
  }
  const load = formatLocal(new Date());
  return write({ load, bookings: seedBookings(load) });
}

function write(stored: Stored): Stored {
  const area = storage();
  if (area) {
    try {
      area.setItem(STORAGE_KEY, JSON.stringify(stored));
      return stored;
    } catch {
      // Keep it in memory when the tab refuses storage.
    }
  }
  memory = stored;
  return stored;
}

const settingsOf = (options: { settings?: Partial<TheatreSettings> }): TheatreSettings => ({ ...DEFAULT_SETTINGS, ...options.settings });

function find(stored: Stored, id: string): Booking {
  const booking = stored.bookings.find((b) => b.id === id);
  if (!booking) throw new TransitionRefused(`There is no booking ${id}.`);
  return booking;
}

function check(booking: Booking, action: Action) {
  if (nextStatus(booking.status, action) === null) {
    throw new TransitionRefused(`The booking ${booking.id} is ${booking.status}; it cannot take the action ${action}.`, ruleOf(booking.status, action));
  }
}

function replace(stored: Stored, next: Booking): Booking {
  write({ ...stored, bookings: stored.bookings.map((b) => (b.id === next.id ? next : b)) });
  return next;
}

function candidateOf(input: BookingInput): Candidate {
  return {
    patientKey: input.patient.key,
    procedureId: input.procedureId,
    priority: input.priority,
    date: input.date,
    theatreId: input.theatreId,
    start: input.start,
    duration: input.duration === null ? null : String(input.duration),
    surgeonId: input.surgeonId,
    anaesthesiaId: input.anaesthesiaId,
  };
}

function nextBooking(stored: Stored, input: BookingInput, options: Options, rebookedFrom: string | null): Booking {
  const settings = settingsOf(options);
  const refusals = bookingRefusals(candidateOf(input), {
    bookings: stored.bookings,
    theatres: settings.theatres,
    electiveDays: settings.electiveDays,
    minDurationMinutes: settings.minDurationMinutes,
    maxDurationMinutes: settings.maxDurationMinutes,
    now: options.now,
  });
  if (refusals.length > 0) throw new BookingRefused(refusals);
  const number = Math.max(0, ...stored.bookings.map((b) => b.number)) + 1;
  return {
    id: `TB-${String(number).padStart(2, '0')}`,
    number,
    patient: input.patient,
    date: input.date as string,
    theatreId: input.theatreId as string,
    start: input.start as string,
    durationMinutes: parseDuration(String(input.duration), settings.minDurationMinutes, settings.maxDurationMinutes) as number,
    procedureId: input.procedureId as string,
    priority: input.priority as 'elective' | 'emergency',
    surgeonId: input.surgeonId as string,
    anaesthesiaId: input.anaesthesiaId as string,
    note: input.note ?? '',
    status: 'booked',
    bookedAt: options.now,
    bookedBy: options.by,
    inAt: null,
    inBy: null,
    signIn: null,
    outAt: null,
    outBy: null,
    outNote: null,
    stoppedAt: null,
    stoppedBy: null,
    reasonId: null,
    stopNote: null,
    rebookedAs: null,
    rebookedFrom,
  };
}

/** Every booking. */
export function listBookings(): Promise<Booking[]> {
  return Promise.resolve(read().bookings.map((b) => ({ ...b })));
}

/** The mocked surgeons. */
export function listSurgeons(): Promise<Surgeon[]> {
  return Promise.resolve(SURGEONS.map((s) => ({ ...s })));
}

/** Books a theatre: checks B1 to B7 again, resolves with the new booking or rejects with `BookingRefused`. */
export function bookTheatre(input: BookingInput, options: Options): Promise<Booking> {
  try {
    const stored = read();
    const booking = nextBooking(stored, input, options, null);
    write({ ...stored, bookings: [...stored.bookings, booking] });
    return Promise.resolve({ ...booking });
  } catch (error) {
    return Promise.reject(error);
  }
}

/** RB1: rebooks a postponed booking as a new one. */
export function rebook(id: string, input: BookingInput, options: Options): Promise<Booking> {
  try {
    const stored = read();
    const old = find(stored, id);
    if (old.status !== 'postponed' || old.rebookedAs) {
      throw new TransitionRefused(`The booking ${id} cannot be rebooked.`, 'RB1');
    }
    const booking = nextBooking(stored, input, options, id);
    write({
      ...stored,
      bookings: [...stored.bookings.map((b) => (b.id === id ? { ...b, rebookedAs: booking.id } : b)), booking],
    });
    return Promise.resolve({ ...booking });
  } catch (error) {
    return Promise.reject(error);
  }
}

/** S1, I1, R3, R6. */
export function intoTheatre(id: string, args: { inAt: string; by: string; signIn: SignIn; now: string }): Promise<Booking> {
  try {
    const stored = read();
    const booking = find(stored, id);
    check(booking, 'intoTheatre');
    if (booking.date !== args.now.slice(0, 10)) throw new TransitionRefused(`The booking ${id} is not dated today.`, 'I1');
    const refused = inAtRefusal(args.inAt, { date: booking.date, now: args.now });
    if (refused) throw new TransitionRefused(`The time into theatre is refused: ${refused}.`, 'R3');
    if (signInRefusal(args.signIn)) throw new TransitionRefused('All three sign-in checks are needed.', 'R6');
    return Promise.resolve(
      replace(stored, { ...booking, status: 'inTheatre', inAt: args.inAt, inBy: args.by, signIn: { ...args.signIn } }),
    );
  } catch (error) {
    return Promise.reject(error);
  }
}

/** S2, R4. */
export function outOfTheatre(id: string, args: { outAt: string; by: string; note?: string; now: string }): Promise<Booking> {
  try {
    const stored = read();
    const booking = find(stored, id);
    check(booking, 'outOfTheatre');
    const refused = outAtRefusal(args.outAt, { inAt: booking.inAt ?? args.outAt, now: args.now });
    if (refused) throw new TransitionRefused(`The time out of theatre is refused: ${refused}.`, 'R4');
    return Promise.resolve(replace(stored, { ...booking, status: 'done', outAt: args.outAt, outBy: args.by, outNote: args.note ?? '' }));
  } catch (error) {
    return Promise.reject(error);
  }
}

function stop(action: 'postpone' | 'cancel', id: string, args: { by: string; reasonId: string | null; note?: string; now: string; otherReason?: string }): Promise<Booking> {
  try {
    const stored = read();
    const booking = find(stored, id);
    check(booking, action);
    const refusals = stopRefusals({ reasonId: args.reasonId, note: args.note ?? '' }, args.otherReason ?? DEFAULT_SETTINGS.otherReason);
    if (refusals.length > 0) throw new TransitionRefused(`The reason is refused: ${refusals[0].field} is required.`, 'R5');
    return Promise.resolve(
      replace(stored, {
        ...booking,
        status: action === 'postpone' ? 'postponed' : 'cancelled',
        stoppedAt: args.now,
        stoppedBy: args.by,
        reasonId: args.reasonId,
        stopNote: args.note ?? '',
      }),
    );
  } catch (error) {
    return Promise.reject(error);
  }
}

/** S3, R5. */
export function postpone(id: string, args: { by: string; reasonId: string | null; note?: string; now: string; otherReason?: string }): Promise<Booking> {
  return stop('postpone', id, args);
}

/** S4, R5. */
export function cancel(id: string, args: { by: string; reasonId: string | null; note?: string; now: string; otherReason?: string }): Promise<Booking> {
  return stop('cancel', id, args);
}

/** The starting list again, dated from `load` (default: now). */
export function resetMock(load?: string | Date): Promise<void> {
  const text = load === undefined ? formatLocal(new Date()) : typeof load === 'string' ? load : formatLocal(load);
  write({ load: text, bookings: seedBookings(text) });
  return Promise.resolve();
}

