// Rules T1 to T3 of the spec through `src/clinical/time.ts`: addMinutes, minutesBetween, weekday
// and formatDuration. Pure: no clock. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { timeFns } from './module.mts';

const { addMinutes, minutesBetween, weekday, formatDuration } = await timeFns();

describe('addMinutes (T1: a slot is from date T start to that plus its minutes)', () => {
  const cases: [string, number, string][] = [
    ['2026-12-21T08:00', 90, '2026-12-21T09:30'],
    ['2026-12-21T09:30', 60, '2026-12-21T10:30'],
    ['2026-12-21T06:40', 50, '2026-12-21T07:30'],
    ['2026-12-21T09:25', 60, '2026-12-21T10:25'],
    ['2026-12-22T23:30', 60, '2026-12-23T00:30'],
    ['2026-12-22T00:00', 720, '2026-12-22T12:00'],
    ['2026-12-31T23:45', 30, '2027-01-01T00:15'],
    ['2028-02-28T23:00', 120, '2028-02-29T01:00'],
    ['2027-02-28T23:00', 120, '2027-03-01T01:00'],
    ['2026-12-21T10:30', 0, '2026-12-21T10:30'],
    ['2026-12-21T00:10', -20, '2026-12-20T23:50'],
  ];
  for (const [from, n, to] of cases) test(`${from} + ${String(n)} min = ${to}`, () => assert.equal(addMinutes(from, n), to));
});

describe('minutesBetween: whole minutes, negative when `to` is earlier', () => {
  const cases: [string, string, number][] = [
    ['2026-12-21T09:00', '2026-12-21T10:30', 90],
    ['2026-12-21T10:30', '2026-12-21T09:00', -90],
    ['2026-12-21T10:30', '2026-12-21T10:30', 0],
    ['2026-12-21T09:25', '2026-12-21T10:30', 65],
    ['2026-12-18T14:00', '2026-12-21T10:30', 3 * 1440 - 210],
    ['2026-12-31T23:30', '2027-01-01T00:30', 60],
    ['2028-02-28T12:00', '2028-03-01T12:00', 2 * 1440],
  ];
  for (const [from, to, n] of cases) test(`${from} to ${to}: ${String(n)}`, () => assert.equal(minutesBetween(from, to), n));
});

describe('weekday (T3: 1 Monday to 7 Sunday)', () => {
  const cases: [string, number][] = [
    ['2026-12-21', 1],
    ['2026-12-22', 2],
    ['2026-12-23', 3],
    ['2026-12-24', 4],
    ['2026-12-18', 5],
    ['2026-12-26', 6],
    ['2026-12-27', 7],
    ['2028-02-29', 2],
    ['2027-01-03', 7],
  ];
  for (const [d, n] of cases) test(`${d} is ${String(n)}`, () => assert.equal(weekday(d), n));
});

describe('formatDuration (T2: "<h> h <m> min" from 60, "<m> min" under 60)', () => {
  const cases: [number, string][] = [
    [0, '0 min'],
    [5, '5 min'],
    [30, '30 min'],
    [45, '45 min'],
    [59, '59 min'],
    [60, '1 h 0 min'],
    [61, '1 h 1 min'],
    [90, '1 h 30 min'],
    [300, '5 h 0 min'],
    [360, '6 h 0 min'],
    [540, '9 h 0 min'],
    [720, '12 h 0 min'],
    [1500, '25 h 0 min'],
  ];
  for (const [n, s] of cases) test(`${String(n)}: "${s}"`, () => assert.equal(formatDuration(n), s));
});

// The clinic's clock is the browser's, wherever it is. The same answers in a zone behind UTC and
// one far ahead (neither has summer time), so a day read as UTC midnight and then as local time is
// caught.
for (const zone of ['America/Sao_Paulo', 'Pacific/Kiritimati']) {
  describe(`the same in the zone ${zone}`, () => {
    let was: string | undefined;
    before(() => {
      was = process.env['TZ'];
      process.env['TZ'] = zone;
    });
    after(() => {
      if (was === undefined) delete process.env['TZ'];
      else process.env['TZ'] = was;
    });
    test('weekday', () => {
      assert.deepEqual(['2026-12-21', '2026-12-26', '2026-12-27', '2026-12-18'].map(weekday), [1, 6, 7, 5]);
    });
    test('addMinutes and minutesBetween', () => {
      assert.equal(addMinutes('2026-12-22T23:30', 60), '2026-12-23T00:30');
      assert.equal(addMinutes('2026-12-21T00:10', -20), '2026-12-20T23:50');
      assert.equal(minutesBetween('2026-12-21T09:25', '2026-12-21T10:30'), 65);
    });
  });
}
