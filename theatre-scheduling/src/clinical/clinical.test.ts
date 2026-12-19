import { describe, expect, it } from 'vitest';
import { bookingRefusals, occupiedUntil, slotOf, type Candidate } from './booking.ts';
import { DEFAULT_SETTINGS, OTHER_REASON } from './defaults.ts';
import { bookingFlag } from './flags.ts';
import { dayList, openEarlier, patientList } from './list.ts';
import { actionsFor, nextStatus, TRANSITIONS } from './status.ts';
import { addMinutes, formatDuration, minutesBetween, weekday } from './time.ts';
import { inAtRefusal, outAtRefusal, signInRefusal, stopRefusals } from './times.ts';
import type { Booking } from './types.ts';
import { seedBookings } from '../data/mock/bookings.ts';

const NOW = '2026-12-21T10:30';
const seeds = seedBookings(NOW);
const get = (id: string): Booking => seeds.find((b) => b.id === id) as Booking;
const ctx = (more: Partial<Parameters<typeof bookingRefusals>[1]> = {}) => ({
  bookings: seeds,
  theatres: DEFAULT_SETTINGS.theatres,
  electiveDays: DEFAULT_SETTINGS.electiveDays,
  minDurationMinutes: 15,
  maxDurationMinutes: 720,
  now: NOW,
  ...more,
});
const cand = (more: Partial<Candidate> = {}): Candidate => ({
  patientKey: 'NEW-1',
  procedureId: 'p',
  priority: 'elective',
  date: '2026-12-22',
  theatreId: 'T2',
  start: '12:00',
  duration: '60',
  surgeonId: 's',
  anaesthesiaId: 'a',
  ...more,
});
const reasons = (c: Partial<Candidate>, more = {}) => bookingRefusals(cand(c), ctx(more)).map((r) => `${r.field}:${r.reason}${r.with ? `:${r.with}` : ''}`);

describe('time T1 to T3', () => {
  it('adds and subtracts minutes across days', () => {
    expect(addMinutes('2026-12-22T23:30', 60)).toBe('2026-12-23T00:30');
    expect(minutesBetween('2026-12-21T10:30', '2026-12-21T10:29')).toBe(-1);
  });
  it('numbers the weekdays from Monday', () => {
    expect(weekday('2026-12-21')).toBe(1);
    expect(weekday('2026-12-26')).toBe(6);
    expect(weekday('2026-12-27')).toBe(7);
  });
  it('formats durations', () => {
    expect(formatDuration(59)).toBe('59 min');
    expect(formatDuration(60)).toBe('1 h 0 min');
    expect(formatDuration(90)).toBe('1 h 30 min');
    expect(formatDuration(360)).toBe('6 h 0 min');
  });
});

describe('status S1 to S8, A1', () => {
  it('moves as the table says', () => {
    expect(nextStatus('booked', 'intoTheatre')).toBe('inTheatre');
    expect(nextStatus('inTheatre', 'outOfTheatre')).toBe('done');
    expect(nextStatus('booked', 'postpone')).toBe('postponed');
    expect(nextStatus('booked', 'cancel')).toBe('cancelled');
  });
  it('refuses S5 to S8', () => {
    expect(nextStatus('inTheatre', 'postpone')).toBeNull();
    expect(nextStatus('inTheatre', 'cancel')).toBeNull();
    for (const from of ['done', 'postponed', 'cancelled'] as const) {
      for (const a of ['intoTheatre', 'outOfTheatre', 'postpone', 'cancel'] as const) expect(nextStatus(from, a)).toBeNull();
    }
    expect(nextStatus('booked', 'outOfTheatre')).toBeNull();
    expect(nextStatus('inTheatre', 'intoTheatre')).toBeNull();
  });
  it('names every rule S1 to S8', () => {
    expect([...new Set(TRANSITIONS.map((t) => t.rule))].sort()).toEqual(['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8']);
  });
  it('offers A1 actions', () => {
    const today = '2026-12-21';
    expect(actionsFor(get('TB-03'), today)).toEqual(['intoTheatre', 'postpone', 'cancel', 'view']);
    expect(actionsFor(get('TB-10'), today)).toEqual(['postpone', 'cancel', 'view']);
    expect(actionsFor(get('TB-02'), today)).toEqual(['outOfTheatre', 'view']);
    expect(actionsFor(get('TB-01'), today)).toEqual(['view']);
    expect(actionsFor(get('TB-08'), today)).toEqual(['view']);
    expect(actionsFor(get('TB-07'), today)).toEqual(['rebook', 'view']);
    expect(actionsFor({ ...get('TB-07'), rebookedAs: 'TB-13' }, today)).toEqual(['view']);
  });
});

describe('booking B1 to B7', () => {
  it('is accepted when free', () => expect(reasons({})).toEqual([]));
  it('requires each field in order (B1)', () => {
    expect(reasons({ procedureId: ' ', priority: null, date: null, theatreId: '', start: null, duration: null, surgeonId: null, anaesthesiaId: ' ' })).toEqual([
      'procedure:required', 'priority:required', 'date:required', 'theatre:required', 'start:required', 'duration:required', 'surgeon:required', 'anaesthesia:required',
    ]);
  });
  it('bounds the minutes (B2)', () => {
    for (const bad of ['14', '721', '60.5', 'abc']) expect(reasons({ duration: bad })).toEqual(['duration:outOfRange']);
    for (const good of ['15', '720']) expect(reasons({ duration: good, priority: 'emergency', start: '00:00', theatreId: 'T2' })).toEqual([]);
  });
  it('refuses the past, not now (B3)', () => {
    expect(reasons({ priority: 'emergency', date: '2026-12-21', start: '10:29', theatreId: 'T2' })).toEqual(['start:past']);
    expect(reasons({ priority: 'emergency', date: '2026-12-21', start: '10:30', theatreId: 'T2' })).toEqual([]);
  });
  it('holds elective to the days and hours (B4, B5)', () => {
    expect(reasons({ date: '2026-12-26', theatreId: 'T1', start: '16:30' })).toEqual(['date:closedDay', 'start:outsideHours']);
    expect(reasons({ date: '2026-12-26', theatreId: 'T1', start: '16:30', priority: 'emergency' })).toEqual([]);
    expect(reasons({ theatreId: 'MT', start: '12:30', duration: '30' })).toEqual([]);
    expect(reasons({ theatreId: 'MT', start: '12:45', duration: '30' })).toEqual(['start:outsideHours']);
    expect(reasons({ theatreId: 'MT', start: '07:55', duration: '30' })).toEqual(['start:outsideHours']);
    expect(reasons({ theatreId: 'MT', start: '08:00', duration: '30' })).toEqual([]);
    expect(reasons({ date: '2026-12-26', theatreId: 'T1', start: '10:00' }, { electiveDays: [1, 2, 3, 4, 5, 6] })).toEqual([]);
    expect(reasons({ theatreId: 'T2', start: '23:30', priority: 'emergency' })).toEqual([]);
  });
  it('refuses a theatre overlap, in order, and allows touching (B6)', () => {
    expect(reasons({ theatreId: 'T1', start: '08:30' })).toEqual(['start:theatreOverlap:TB-10', 'start:theatreOverlap:TB-11']);
    expect(reasons({ theatreId: 'T1', start: '10:30' })).toEqual([]);
    expect(reasons({ theatreId: 'T1', start: '07:00', duration: '60' })).toEqual(['start:outsideHours']);
  });
  it('keeps a postponed or cancelled slot free (B6)', () => {
    expect(reasons({ priority: 'emergency', date: '2026-12-21', theatreId: 'T2', start: '10:30' })).toEqual([]);
    expect(reasons({ priority: 'emergency', date: '2026-12-21', theatreId: 'T2', start: '13:00' })).toEqual([]);
  });
  it('holds a case in theatre until now when it runs over (B6)', () => {
    expect(occupiedUntil(get('TB-02'), NOW)).toBe('2026-12-21T10:30');
    expect(occupiedUntil(get('TB-02'), '2026-12-21T09:40')).toBe('2026-12-21T10:30');
    expect(reasons({ priority: 'emergency', date: '2026-12-21', theatreId: 'T1', start: '10:30', duration: '30' })).toEqual([]);
    expect(reasons({ priority: 'emergency', date: '2026-12-21', theatreId: 'T1', start: '10:30', duration: '60' })).toEqual(['start:theatreOverlap:TB-03']);
  });
  it('refuses the same patient twice, not one already named (B7)', () => {
    expect(reasons({ patientKey: 'MOCK-2010', theatreId: 'T2', start: '08:00' })).toEqual(['start:patientOverlap:TB-10']);
    expect(reasons({ patientKey: 'MOCK-2010', theatreId: 'T1', start: '08:00' })).toEqual(['start:theatreOverlap:TB-10']);
    expect(slotOf(get('TB-10'))).toEqual({ start: '2026-12-22T08:00', end: '2026-12-22T09:00' });
  });
});

describe('times R3 to R6', () => {
  it('checks the time into theatre', () => {
    const o = { date: '2026-12-21', now: NOW };
    expect(inAtRefusal('2026-12-20T23:59', o)).toBe('beforeDay');
    expect(inAtRefusal('2026-12-21T00:00', o)).toBeNull();
    expect(inAtRefusal('2026-12-21T10:31', o)).toBe('future');
    expect(inAtRefusal('2026-12-21T10:30', o)).toBeNull();
  });
  it('checks the time out of theatre', () => {
    const o = { inAt: '2026-12-21T09:25', now: NOW };
    expect(outAtRefusal('2026-12-21T09:24', o)).toBe('beforeIn');
    expect(outAtRefusal('2026-12-21T09:25', o)).toBeNull();
    expect(outAtRefusal('2026-12-21T10:31', o)).toBe('future');
  });
  it('needs a reason, and a note for Other', () => {
    expect(stopRefusals({ reasonId: null, note: '' }, OTHER_REASON)).toEqual([{ field: 'reason', reason: 'required' }]);
    expect(stopRefusals({ reasonId: OTHER_REASON, note: '  ' }, OTHER_REASON)).toEqual([{ field: 'note', reason: 'required' }]);
    expect(stopRefusals({ reasonId: OTHER_REASON, note: 'x' }, OTHER_REASON)).toEqual([]);
    expect(stopRefusals({ reasonId: 'r', note: '' }, OTHER_REASON)).toEqual([]);
  });
  it('needs all three sign-in checks', () => {
    expect(signInRefusal({ identity: true, siteMarked: true, anaesthesiaCheck: false })).toEqual({ field: 'signIn', reason: 'required' });
    expect(signInRefusal(null)).not.toBeNull();
    expect(signInRefusal({ identity: true, siteMarked: true, anaesthesiaCheck: true })).toBeNull();
  });
});

describe('flags F1 to F3', () => {
  const f = (b: Booking, now: string) => bookingFlag(b, { now, lateStartMinutes: 30 });
  it('late only after 30 minutes', () => {
    expect(f(get('TB-06'), '2026-12-21T09:30').flag).toBeNull();
    expect(f(get('TB-06'), '2026-12-21T09:31')).toEqual({ flag: 'late', minutes: 31 });
    expect(f(get('TB-06'), NOW)).toEqual({ flag: 'late', minutes: 90 });
    expect(bookingFlag(get('TB-06'), { now: NOW, lateStartMinutes: 120 }).flag).toBeNull();
  });
  it('over only after the expected minutes from the time in', () => {
    expect(f(get('TB-02'), '2026-12-21T10:25').flag).toBeNull();
    expect(f(get('TB-02'), '2026-12-21T10:26')).toEqual({ flag: 'over', minutes: 1 });
    expect(f(get('TB-02'), NOW)).toEqual({ flag: 'over', minutes: 5 });
  });
  it('left open when booked on an earlier day', () => {
    expect(f(get('TB-12'), NOW)).toEqual({ flag: 'open', minutes: null });
    expect(f(get('TB-10'), NOW).flag).toBeNull();
    expect(f(get('TB-03'), NOW).flag).toBeNull();
    expect(f(get('TB-01'), NOW).flag).toBeNull();
  });
});

describe('lists L1, L2, U1, U2', () => {
  const settings = { theatres: DEFAULT_SETTINGS.theatres, electiveDays: DEFAULT_SETTINGS.electiveDays };
  it('lists a day by theatre and slot', () => {
    const day = dayList(seeds, '2026-12-21', settings);
    expect(day.map((t) => t.bookings.map((b) => b.id))).toEqual([['TB-01', 'TB-02', 'TB-03', 'TB-04'], ['TB-05', 'TB-06', 'TB-07', 'TB-08'], ['TB-09']]);
  });
  it('works out how much is booked', () => {
    const day = dayList(seeds, '2026-12-21', settings);
    expect(day.map((t) => [t.cases, t.bookedMinutes, t.hoursMinutes, t.percent, t.closed])).toEqual([
      [4, 360, 540, 67, false],
      [2, 45, 540, 8, false],
      [1, 30, 300, 10, false],
    ]);
  });
  it('counts a closed day without a percent', () => {
    const day = dayList(seeds, '2026-12-26', settings);
    expect(day.every((t) => t.closed && t.cases === 0 && t.percent === null)).toBe(true);
  });
  it('counts only minutes within the hours', () => {
    const early = { ...get('TB-05'), id: 'X', start: '07:40', durationMinutes: 50 };
    expect(dayList([early], '2026-12-21', settings)[1].bookedMinutes).toBe(30);
  });
  it('gathers the earlier days left open', () => {
    expect(openEarlier(seeds, '2026-12-21')).toEqual({ count: 1, dates: ['2026-12-18'] });
    expect(openEarlier(seeds, '2026-12-18')).toEqual({ count: 0, dates: [] });
  });
  it("orders a patient's bookings", () => {
    const a = { ...get('TB-10'), id: 'TB-13', number: 13, patient: get('TB-10').patient, date: '2026-12-23' };
    const b = { ...get('TB-10'), id: 'TB-14', number: 14, status: 'postponed' as const };
    const c = { ...get('TB-10'), id: 'TB-15', number: 15, date: '2026-12-24' };
    const list = patientList([c, b, a, get('TB-10')], 'MOCK-2010');
    expect(list.open.map((x) => x.id)).toEqual(['TB-10', 'TB-13', 'TB-15']);
    expect(list.closed.map((x) => x.id)).toEqual(['TB-14']);
  });
});
