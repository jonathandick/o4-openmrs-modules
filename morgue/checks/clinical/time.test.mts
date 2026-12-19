// Rules T1 and T2 of the spec through `src/clinical/time.ts`: addMinutes, minutesBetween,
// daysBetweenDates and formatDuration (scenario 24's durations). Pure: no clock. Not proven by
// planted faults (a demonstration).
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { timeFns } from './module.mts';

const { addMinutes, minutesBetween, daysBetweenDates, formatDuration } = await timeFns();

describe('addMinutes', () => {
  const cases: [string, number, string][] = [
    ['2026-12-21T07:10', 200, '2026-12-21T10:30'],
    ['2026-12-21T09:55', 35, '2026-12-21T10:30'],
    ['2026-12-20T23:30', 60, '2026-12-21T00:30'],
    ['2026-12-31T23:45', 30, '2027-01-01T00:15'],
    ['2028-02-28T23:00', 120, '2028-02-29T01:00'],
    ['2027-02-28T23:00', 120, '2027-03-01T01:00'],
    ['2026-12-21T10:30', 0, '2026-12-21T10:30'],
    ['2026-12-21T00:10', -20, '2026-12-20T23:50'],
    ['2026-12-21T10:30', -1440, '2026-12-20T10:30'],
  ];
  for (const [from, n, to] of cases) test(`${from} + ${String(n)} min = ${to}`, () => assert.equal(addMinutes(from, n), to));
});

describe('minutesBetween (T1: whole minutes, negative when `to` is earlier)', () => {
  const cases: [string, string, number][] = [
    ['2026-12-21T07:10', '2026-12-21T10:30', 200],
    ['2026-12-21T09:55', '2026-12-21T10:30', 35],
    ['2026-12-21T10:30', '2026-12-21T09:55', -35],
    ['2026-12-21T10:30', '2026-12-21T10:30', 0],
    ['2026-12-20T22:15', '2026-12-21T10:30', 735],
    ['2026-12-31T23:30', '2027-01-01T00:30', 60],
    ['2028-02-28T12:00', '2028-03-01T12:00', 2 * 1440],
    ['2026-12-09T20:00', '2026-12-21T10:30', 11 * 1440 + 870],
  ];
  for (const [from, to, n] of cases) test(`${from} to ${to}: ${String(n)}`, () => assert.equal(minutesBetween(from, to), n));
});

describe('daysBetweenDates (T1: calendar days from date a to date b)', () => {
  const cases: [string, string, number][] = [
    ['2026-12-20', '2026-12-21', 1],
    ['2026-12-21', '2026-12-21', 0],
    ['2026-12-21', '2026-12-20', -1],
    ['2026-12-13', '2026-12-21', 8],
    ['2026-12-09', '2026-12-13', 4],
    ['2026-11-30', '2026-12-01', 1],
    ['2026-12-31', '2027-01-01', 1],
    ['2028-02-28', '2028-03-01', 2],
    ['2027-02-28', '2027-03-01', 1],
    ['2026-01-01', '2027-01-01', 365],
  ];
  for (const [a, b, n] of cases) test(`${a} to ${b}: ${String(n)}`, () => assert.equal(daysBetweenDates(a, b), n));
});

describe('formatDuration (T2: "<d> d <h> h" from 24 hours, "<h> h <m> min" from 60 minutes, "<m> min" under 60)', () => {
  const cases: [number, string][] = [
    [0, '0 min'],
    [1, '1 min'],
    [35, '35 min'],
    [59, '59 min'],
    [60, '1 h 0 min'],
    [61, '1 h 1 min'],
    [200, '3 h 20 min'],
    [735, '12 h 15 min'],
    [1439, '23 h 59 min'],
    [1440, '1 d 0 h'],
    [1499, '1 d 0 h'],
    [1500, '1 d 1 h'],
    [2879, '1 d 23 h'],
    [2880, '2 d 0 h'],
    [11 * 1440 + 870, '11 d 14 h'],
  ];
  for (const [n, s] of cases) test(`${String(n)}: "${s}"`, () => assert.equal(formatDuration(n), s));
});

// The clinic's clock is the browser's, wherever it is. The same answers in a zone behind UTC, one
// far ahead, and one with summer time (calendar days across its change), so a day read as UTC
// midnight and then as local time, or a day counted as 24 hours, is caught.
for (const zone of ['America/Sao_Paulo', 'Pacific/Kiritimati', 'Europe/London']) {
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
    test('daysBetweenDates, across the days summer time starts and ends in Europe', () => {
      assert.equal(daysBetweenDates('2026-12-20', '2026-12-21'), 1);
      assert.equal(daysBetweenDates('2027-03-27', '2027-03-29'), 2);
      assert.equal(daysBetweenDates('2027-10-30', '2027-11-01'), 2);
      assert.equal(daysBetweenDates('2027-03-01', '2027-11-01'), 245);
    });
    test('addMinutes and minutesBetween', () => {
      assert.equal(addMinutes('2026-12-20T23:30', 60), '2026-12-21T00:30');
      assert.equal(addMinutes('2026-12-21T00:10', -20), '2026-12-20T23:50');
      assert.equal(minutesBetween('2026-12-21T07:10', '2026-12-21T10:30'), 200);
    });
  });
}
