import { describe, expect, it } from 'vitest';
import { marDay } from './doses.ts';
import { orderKind, ordersOnDay } from './orders.ts';
import { canRecord, givenTimeRefusal, recordRefusals, recordTime } from './recording.ts';
import { DUE_TIMES, dueTimes, windowMinutes, WINDOWS } from './schedule.ts';
import type { DoseRecord, Order } from './types.ts';

const order = (id: string, name: string, perDay: number | null, more: Partial<Order> = {}): Order => ({
  id,
  name,
  dose: 500,
  doseUnit: 'mg',
  route: 'Oral',
  frequency: 'Frequency',
  perDay,
  asNeeded: false,
  asNeededCondition: null,
  instructions: null,
  start: '2026-12-17T07:00',
  end: null,
  discontinue: false,
  ...more,
});
const rec = (id: string, orderId: string, at: string, scheduled: string | null, status: DoseRecord['status'] = 'given'): DoseRecord => ({
  id, orderId, at, scheduled, status, reason: null, note: null, by: null,
});
const A = order('A', 'Amoxicillin', 4);
const B = order('B', 'Amlodipine', 1);
const C = order('C', 'Atenolol', 2);
const DAY = '2026-12-18';
const NOW = '2026-12-18T11:20';

describe('O1 to O4: orders on a day', () => {
  it('O3: A to Z ignoring case, then earlier start first', () => {
    const rows = ordersOnDay([order('x', 'atenolol', 2), order('y', 'Amlodipine', 1, { start: '2026-12-17T09:00' }), order('z', 'Amlodipine', 1)], DAY);
    expect(rows.map((o) => o.id)).toEqual(['z', 'y', 'x']);
  });
  it('O1: DISCONTINUE, an end before the day, an end exactly at 00:00 and a start in a later day are off the page', () => {
    const all = [
      order('d', 'D', 1, { discontinue: true }),
      order('e', 'E', 1, { end: '2026-12-17T20:00' }),
      order('f', 'F', 1, { end: '2026-12-18T00:00' }),
      order('g', 'G', 1, { start: '2026-12-19T08:00' }),
      order('h', 'H', 1, { start: '2026-12-19T00:00' }),
      order('i', 'I', 1, { end: '2026-12-18T00:01' }),
      order('j', 'J', 1, { start: '2026-12-18T23:59' }),
    ];
    expect(ordersOnDay(all, DAY).map((o) => o.id)).toEqual(['i', 'j']);
  });
  it('O3: an order with no drug uses the name handed in (the concept)', () => {
    expect(ordersOnDay([order('a', 'Zinc', 1), order('b', 'Acetaminophen', 1)], DAY).map((o) => o.name)).toEqual(['Acetaminophen', 'Zinc']);
  });
  it('O2: kinds', () => {
    expect(orderKind(A)).toBe('scheduled');
    expect(orderKind(order('d', 'D', 4, { asNeeded: true }))).toBe('asNeeded');
    expect(orderKind(order('h', 'H', null, { instructions: '325 mg by mouth at night' }))).toBe('noSetTimes');
    expect(orderKind(order('h', 'H', 5))).toBe('noSetTimes');
  });
});

describe('S1 to S3: due times', () => {
  it('S1: each line of the table', () => {
    const times = (n: number) => DUE_TIMES.find((l) => l.perDay === n)?.times;
    expect(times(1)).toEqual(['08:00']);
    expect(times(2)).toEqual(['08:00', '20:00']);
    expect(times(3)).toEqual(['06:00', '14:00', '22:00']);
    expect(times(4)).toEqual(['00:00', '06:00', '12:00', '18:00']);
    expect(times(6)).toEqual(['02:00', '06:00', '10:00', '14:00', '18:00', '22:00']);
    expect(times(8)).toEqual(['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00']);
    expect(times(12)).toHaveLength(12);
    expect(times(12)?.[11]).toBe('22:00');
    expect(times(24)).toHaveLength(24);
    expect(DUE_TIMES.every((l) => l.rule === 'S1')).toBe(true);
  });
  it('W1: the windows', () => {
    expect([1, 2, 3, 4, 6, 8, 12, 24].map(windowMinutes)).toEqual([120, 60, 60, 60, 60, 30, 30, 30]);
    expect(windowMinutes(5)).toBeNull();
    expect(windowMinutes(null)).toBeNull();
    expect(WINDOWS.every((l) => l.rule === 'W1')).toBe(true);
  });
  it('S2: start exactly at a due time is due; end exactly at one is not', () => {
    expect(dueTimes(order('e', 'E', 4, { start: '2026-12-18T09:00' }), DAY)).toEqual(['2026-12-18T12:00', '2026-12-18T18:00']);
    expect(dueTimes(order('e', 'E', 4, { start: '2026-12-18T12:00' }), DAY)).toEqual(['2026-12-18T12:00', '2026-12-18T18:00']);
    expect(dueTimes(order('f', 'F', 4, { end: '2026-12-18T12:00' }), DAY)).toEqual(['2026-12-18T00:00', '2026-12-18T06:00']);
    expect(dueTimes(order('f', 'F', 4, { end: '2026-12-18T12:01' }), DAY)).toHaveLength(3);
  });
  it('S3: as needed and no set times have none', () => {
    expect(dueTimes(order('d', 'D', 4, { asNeeded: true }), DAY)).toEqual([]);
    expect(dueTimes(order('h', 'H', null), DAY)).toEqual([]);
  });
});

describe('W2 to W7: the day', () => {
  const day = (records: DoseRecord[], now = NOW, orders = [A, B, C]) => marDay({ orders, records, day: DAY, now });
  const states = (r: ReturnType<typeof marDay>, id: string) => r.rows.find((x) => x.order.id === id)?.doses.map((d) => [d.due.slice(11), d.state]);

  it('scenario 3: the day with A, B and C at 11:20', () => {
    const r = day([]);
    expect(r.rows.map((x) => x.order.id)).toEqual(['B', 'A', 'C']);
    expect(states(r, 'A')).toEqual([['00:00', 'missed'], ['06:00', 'missed'], ['12:00', 'due'], ['18:00', 'upcoming']]);
    expect(states(r, 'B')).toEqual([['08:00', 'missed']]);
    expect(states(r, 'C')).toEqual([['08:00', 'missed'], ['20:00', 'upcoming']]);
    expect(r.counts).toEqual({ missed: 4, due: 1, upcoming: 2, givenOnTime: 0, givenLate: 0, notGiven: 0, held: 0, otherGiven: 0 });
  });
  it('W3: the window edges, both included (scenario 14)', () => {
    const only = [B];
    const at = (now: string) => marDay({ orders: only, records: [], day: DAY, now }).rows[0]?.doses[0]?.state;
    expect(at('2026-12-18T05:59')).toBe('upcoming');
    expect(at('2026-12-18T06:00')).toBe('due');
    expect(at('2026-12-18T09:30')).toBe('due');
    expect(at('2026-12-18T10:00')).toBe('due');
    expect(at('2026-12-18T10:01')).toBe('missed');
  });
  it('W4: on time at the window edge, late a minute after (scenarios 5 and 14)', () => {
    const given = (t: string) => states(day([rec('r', 'B', t, '2026-12-18T08:00')]), 'B')?.[0]?.[1];
    expect(given('2026-12-18T10:00')).toBe('givenOnTime');
    expect(given('2026-12-18T10:01')).toBe('givenLate');
    const a = (t: string) => states(day([rec('r', 'A', t, '2026-12-18T06:00')]), 'A')?.[1]?.[1];
    expect(a('2026-12-18T07:00')).toBe('givenOnTime');
    expect(a('2026-12-18T07:30')).toBe('givenLate');
  });
  it('W4: not given and held are never late or missed', () => {
    const r = day([
      rec('r1', 'B', '2026-12-18T11:20', '2026-12-18T08:00', 'notGiven'),
      rec('r2', 'C', '2026-12-18T11:20', '2026-12-18T08:00', 'held'),
    ]);
    expect(states(r, 'B')).toEqual([['08:00', 'notGiven']]);
    expect(states(r, 'C')?.[0]).toEqual(['08:00', 'held']);
    expect(r.counts.notGiven).toBe(1);
    expect(r.counts.held).toBe(1);
    expect(r.counts.missed).toBe(2);
  });
  it('W2: two records for one dose: the latest time counts; a tie goes to the later in the list (scenario 15)', () => {
    const first = rec('r1', 'A', '2026-12-18T06:10', '2026-12-18T06:00', 'given');
    const second = rec('r2', 'A', '2026-12-18T06:30', '2026-12-18T06:00', 'notGiven');
    const dose = (records: DoseRecord[]) => day(records).rows.find((x) => x.order.id === 'A')?.doses[1];
    expect(dose([first, second])?.state).toBe('notGiven');
    expect(dose([second, first])?.state).toBe('notGiven');
    expect(dose([first, second])?.records).toBe(2);
    const tied = [rec('t1', 'A', '2026-12-18T06:30', '2026-12-18T06:00', 'given'), rec('t2', 'A', '2026-12-18T06:30', '2026-12-18T06:00', 'held')];
    expect(dose(tied)?.state).toBe('held');
    expect(dose(tied.slice().reverse())?.state).toBe('givenOnTime');
  });
  it('W2: the scheduled time is matched to the minute, and a record of another order does not count', () => {
    const r = day([rec('r1', 'B', '2026-12-18T08:05', '2026-12-18T08:00:00.000'), rec('r2', 'C', '2026-12-18T08:05', '2026-12-18T08:00')]);
    expect(states(r, 'B')).toEqual([['08:00', 'givenOnTime']]);
    expect(r.rows.find((x) => x.order.id === 'A')?.doses.every((d) => d.record === null)).toBe(true);
  });
  it('W5: an unknown status is absent (scenario 16)', () => {
    const r = day([rec('r1', 'A', '2026-12-18T06:10', '2026-12-18T06:00', null)]);
    expect(states(r, 'A')?.[1]).toEqual(['06:00', 'missed']);
    expect(r.rows.find((x) => x.order.id === 'A')?.doses[1]?.records).toBe(0);
    expect(r.rows.find((x) => x.order.id === 'A')?.others).toEqual([]);
  });
  it('W6, W7: as-needed and no-set-times doses and records at no due time are other records', () => {
    const D = order('D', 'Acetaminophen', 4, { asNeeded: true, asNeededCondition: 'pain' });
    const H = order('H', 'Aspirin', null, { instructions: 'at night' });
    const r = marDay({
      orders: [D, H, A],
      records: [
        rec('o1', 'D', '2026-12-18T09:40', null),
        rec('o2', 'H', '2026-12-18T09:00', null, 'notGiven'),
        rec('o3', 'D', '2026-12-17T09:40', null),
        rec('o4', 'A', '2026-12-18T07:00', '2026-12-18T07:00'),
        rec('o5', 'Z', '2026-12-18T09:40', null),
      ],
      day: DAY,
      now: NOW,
    });
    expect(r.rows.find((x) => x.order.id === 'D')?.others.map((o) => o.id)).toEqual(['o1']);
    expect(r.rows.find((x) => x.order.id === 'D')?.doses).toEqual([]);
    expect(r.rows.find((x) => x.order.id === 'H')?.others.map((o) => o.id)).toEqual(['o2']);
    expect(r.rows.find((x) => x.order.id === 'A')?.others.map((o) => o.id)).toEqual(['o4']);
    expect(r.counts.otherGiven).toBe(2);
    expect(r.counts.missed).toBe(2);
  });
  it('scenario 13: every hour at 11:20', () => {
    const J = order('J', 'Albuterol', 24, { start: '2026-12-18T07:00' });
    const at = (records: DoseRecord[]) => marDay({ orders: [J], records, day: DAY, now: NOW }).rows[0]?.doses;
    const doses = at([]);
    expect(doses?.find((d) => d.due.endsWith('10:00'))?.state).toBe('missed');
    expect(doses?.find((d) => d.due.endsWith('11:00'))?.state).toBe('due');
    expect(doses?.find((d) => d.due.endsWith('12:00'))?.state).toBe('upcoming');
    expect(doses).toHaveLength(17);
    const late = at([rec('r', 'J', '2026-12-18T11:10', '2026-12-18T10:00'), rec('q', 'J', '2026-12-18T11:20', '2026-12-18T11:00')]);
    expect(late?.find((d) => d.due.endsWith('10:00'))?.state).toBe('givenLate');
    expect(late?.find((d) => d.due.endsWith('11:00'))?.state).toBe('givenOnTime');
  });
  it('the previous day (scenario 12)', () => {
    const r = marDay({
      orders: [A, B, C],
      records: [rec('r', 'A', '2026-12-17T18:20', '2026-12-17T18:00')],
      day: '2026-12-17',
      now: NOW,
    });
    expect(r.rows.find((x) => x.order.id === 'A')?.doses.map((d) => [d.due.slice(11), d.state])).toEqual([['12:00', 'missed'], ['18:00', 'givenOnTime']]);
    expect(r.rows.find((x) => x.order.id === 'C')?.doses.map((d) => d.state)).toEqual(['missed', 'missed']);
  });
});

describe('D1 to D5: recording', () => {
  const base = { records: [] as DoseRecord[], day: DAY, now: NOW };
  it('D1: due and missed doses with no record can be recorded; not yet due and recorded ones cannot', () => {
    expect(canRecord({ ...base, order: A, due: '2026-12-18T12:00' })).toBe(true);
    expect(canRecord({ ...base, order: A, due: '2026-12-18T06:00' })).toBe(true);
    expect(canRecord({ ...base, order: A, due: '2026-12-18T18:00' })).toBe(false);
    expect(canRecord({ ...base, order: A, due: '2026-12-18T12:00', records: [rec('r', 'A', NOW, '2026-12-18T12:00')] })).toBe(false);
    expect(canRecord({ ...base, order: A, due: '2026-12-18T12:00', records: [rec('r', 'A', NOW, '2026-12-18T12:00', null)] })).toBe(true);
    expect(canRecord({ ...base, order: A, due: '2026-12-18T12:30' })).toBe(false);
    expect(canRecord({ ...base, order: A, due: null })).toBe(false);
  });
  it('D1: a dose of a previous day that is missed can be recorded', () => {
    expect(canRecord({ ...base, order: A, due: '2026-12-17T12:00', day: '2026-12-17' })).toBe(true);
  });
  it('D1: an as-needed or no-set-times dose, from today only and while the order is active', () => {
    const D = order('D', 'D', 4, { asNeeded: true });
    expect(canRecord({ ...base, order: D, due: null })).toBe(true);
    expect(canRecord({ ...base, order: D, due: null, day: '2026-12-17' })).toBe(false);
    expect(canRecord({ ...base, order: order('D', 'D', 4, { asNeeded: true, end: '2026-12-18T11:20' }), due: null })).toBe(false);
    expect(canRecord({ ...base, order: order('D', 'D', 4, { asNeeded: true, start: '2026-12-18T11:21' }), due: null })).toBe(false);
    expect(canRecord({ ...base, order: order('H', 'H', null), due: null })).toBe(true);
    expect(canRecord({ ...base, order: D, due: '2026-12-18T12:00' })).toBe(false);
  });
  it('D2: scenario 8: too early, accepted, future, required, before start', () => {
    const ctx = { order: A, due: '2026-12-18T12:00', now: NOW };
    expect(givenTimeRefusal('2026-12-18T10:59', ctx)).toBe('tooEarly');
    expect(givenTimeRefusal('2026-12-18T11:00', ctx)).toBeNull();
    expect(givenTimeRefusal('2026-12-18T11:20', ctx)).toBeNull();
    expect(givenTimeRefusal('2026-12-18T11:21', ctx)).toBe('future');
    expect(givenTimeRefusal(null, ctx)).toBe('required');
    expect(givenTimeRefusal('', ctx)).toBe('required');
    const D = order('D', 'D', 4, { asNeeded: true, start: '2026-12-18T09:00' });
    expect(givenTimeRefusal('2026-12-18T08:59', { order: D, due: null, now: NOW })).toBe('beforeStart');
    expect(givenTimeRefusal('2026-12-18T09:00', { order: D, due: null, now: NOW })).toBeNull();
  });
  it('D2: the order of the refusals: future before beforeStart before tooEarly', () => {
    const ctx = { order: order('A', 'A', 4, { start: '2026-12-18T09:00' }), due: '2026-12-18T12:00', now: '2026-12-18T08:00' };
    expect(givenTimeRefusal('2026-12-18T08:30', ctx)).toBe('future');
    expect(givenTimeRefusal('2026-12-18T07:30', ctx)).toBe('beforeStart');
    expect(givenTimeRefusal('2026-12-18T09:30', { ...ctx, now: NOW })).toBe('tooEarly');
  });
  it('D3, D4: reason and note', () => {
    const o = { otherReason: 'other', kind: 'scheduled' as const };
    expect(recordRefusals({ ...o, outcome: null, reason: null, note: null })).toEqual([{ field: 'outcome', reason: 'required' }]);
    expect(recordRefusals({ ...o, outcome: 'given', reason: null, note: null })).toEqual([]);
    expect(recordRefusals({ ...o, outcome: 'notGiven', reason: null, note: null })).toEqual([{ field: 'reason', reason: 'required' }]);
    expect(recordRefusals({ ...o, outcome: 'held', reason: 'other', note: '  ' })).toEqual([{ field: 'note', reason: 'required' }]);
    expect(recordRefusals({ ...o, outcome: 'held', reason: 'other', note: 'Made-up: pulse 48' })).toEqual([]);
    expect(recordRefusals({ ...o, outcome: 'notGiven', reason: 'vomiting', note: null })).toEqual([]);
    expect(recordRefusals({ ...o, kind: 'asNeeded', outcome: 'held', reason: 'x', note: null })).toEqual([{ field: 'outcome', reason: 'required' }]);
    expect(recordRefusals({ ...o, kind: 'noSetTimes', outcome: 'given', reason: null, note: null })).toEqual([]);
  });
  it('D5: the record time', () => {
    expect(recordTime('given', '2026-12-18T11:15', NOW)).toBe('2026-12-18T11:15');
    expect(recordTime('notGiven', '2026-12-18T11:15', NOW)).toBe(NOW);
    expect(recordTime('held', '', '2026-12-18T11:20:44')).toBe(NOW);
  });
});
