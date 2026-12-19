// Rules S1 to S3 and W1 of the spec (each line of DUE_TIMES and WINDOWS; scenario 9's edges: a start
// exactly at a due time, an end exactly at one), through what its interface gives
// `src/clinical/schedule.ts`: DUE_TIMES, WINDOWS, dueTimes(order, day) and windowMinutes(perDay).
// Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { A, B, C, D, DUE_TIMES, E, F, G, H, J, WINDOWS, dueTimes, everyHours, on, order, today, windowMinutes, yesterday } from './module.mts';

/** S1 as the spec writes it. */
const S1: Record<number, string[]> = {
  1: ['08:00'],
  2: ['08:00', '20:00'],
  3: ['06:00', '14:00', '22:00'],
  4: ['00:00', '06:00', '12:00', '18:00'],
  6: ['02:00', '06:00', '10:00', '14:00', '18:00', '22:00'],
  8: everyHours(3),
  12: everyHours(2),
  24: everyHours(1),
};
/** W1 as the spec writes it. */
const W1: Record<number, number> = { 1: 120, 2: 60, 3: 60, 4: 60, 6: 60, 8: 30, 12: 30, 24: 30 };

describe('S1: DUE_TIMES, one line per frequency per day, each naming its rule', () => {
  test('exactly the lines 1, 2, 3, 4, 6, 8, 12 and 24', () => {
    assert.deepEqual(DUE_TIMES.map((l) => l.perDay).sort((a, b) => a - b), [1, 2, 3, 4, 6, 8, 12, 24]);
  });
  for (const [perDay, times] of Object.entries(S1)) {
    test(`${perDay} a day: ${times.join(', ')}`, () => {
      const line = DUE_TIMES.find((l) => l.perDay === Number(perDay));
      assert.ok(line, `a line for ${perDay}`);
      assert.equal(line.rule, 'S1');
      assert.deepEqual(line.times, times);
    });
  }
  test('each line has as many times as its frequency per day', () => {
    for (const l of DUE_TIMES) assert.equal(l.times.length, l.perDay, `line ${String(l.perDay)}`);
  });
});

describe('W1: WINDOWS, one line per frequency per day, each naming its rule', () => {
  test('exactly the lines 1, 2, 3, 4, 6, 8, 12 and 24', () => {
    assert.deepEqual(WINDOWS.map((l) => l.perDay).sort((a, b) => a - b), [1, 2, 3, 4, 6, 8, 12, 24]);
  });
  for (const [perDay, minutes] of Object.entries(W1)) {
    test(`${perDay} a day: ${String(minutes)} minutes`, () => {
      const line = WINDOWS.find((l) => l.perDay === Number(perDay));
      assert.ok(line, `a line for ${perDay}`);
      assert.equal(line.rule, 'W1');
      assert.equal(line.minutes, minutes);
    });
  }
});

describe('windowMinutes(perDay)', () => {
  for (const [perDay, minutes] of Object.entries(W1)) {
    test(`${perDay} a day: ${String(minutes)}`, () => assert.equal(windowMinutes(Number(perDay)), minutes));
  }
  for (const perDay of [null, 5, 0.5, 48]) {
    test(`${String(perDay)}: null (not in the table)`, () => assert.equal(windowMinutes(perDay), null));
  }
});

describe('S2: a scheduled order’s doses on a day', () => {
  for (const [perDay, times] of Object.entries(S1)) {
    test(`${perDay} a day, started before the day, no end: every time of its line, in order`, () => {
      assert.deepEqual(dueTimes(order('x', { perDay: Number(perDay), start: '2026-12-01T09:00' }), today), on(today, ...times));
    });
  }
  test('scenario 3: A at 00:00, 06:00, 12:00, 18:00; B at 08:00; C at 08:00, 20:00', () => {
    assert.deepEqual(dueTimes(A, today), on(today, '00:00', '06:00', '12:00', '18:00'));
    assert.deepEqual(dueTimes(B, today), on(today, '08:00'));
    assert.deepEqual(dueTimes(C, today), on(today, '08:00', '20:00'));
  });
  test('scenario 12: on the day it started at 07:00, A only from 12:00, B at 08:00, C at 08:00 and 20:00', () => {
    assert.deepEqual(dueTimes(A, yesterday), on(yesterday, '12:00', '18:00'));
    assert.deepEqual(dueTimes(B, yesterday), on(yesterday, '08:00'));
    assert.deepEqual(dueTimes(C, yesterday), on(yesterday, '08:00', '20:00'));
  });
  test('scenario 9: E started 09:00 has 12:00 and 18:00 only', () => assert.deepEqual(dueTimes(E, today), on(today, '12:00', '18:00')));
  test('scenario 9: F ending 12:00 has 00:00 and 06:00 only (a dose exactly at the end is not due)', () => {
    assert.deepEqual(dueTimes(F, today), on(today, '00:00', '06:00'));
  });
  test('scenario 9: G, starting tomorrow 08:00, has none today, and 08:00 tomorrow', () => {
    assert.deepEqual(dueTimes(G, today), []);
    assert.deepEqual(dueTimes(G, '2026-12-19'), on('2026-12-19', '08:00'));
  });
  test('a start exactly at a due time: that dose is due', () => {
    assert.deepEqual(dueTimes(order('x', { perDay: 4, start: '2026-12-18T06:00' }), today), on(today, '06:00', '12:00', '18:00'));
    assert.deepEqual(dueTimes(order('x', { perDay: 1, start: '2026-12-18T08:00' }), today), on(today, '08:00'));
  });
  test('a start one minute after a due time: that dose is not due', () => {
    assert.deepEqual(dueTimes(order('x', { perDay: 4, start: '2026-12-18T06:01' }), today), on(today, '12:00', '18:00'));
  });
  test('an end exactly at a due time: that dose is not due; one minute later, it is', () => {
    assert.deepEqual(dueTimes(order('x', { perDay: 2, end: '2026-12-18T20:00' }), today), on(today, '08:00'));
    assert.deepEqual(dueTimes(order('x', { perDay: 2, end: '2026-12-18T20:01' }), today), on(today, '08:00', '20:00'));
  });
  test("an end at the next day's 00:00 keeps the day's last dose", () => {
    assert.deepEqual(dueTimes(order('x', { perDay: 24, end: '2026-12-19T00:00' }), today), on(today, ...everyHours(1)));
  });
  test('a start and an end within the day', () => {
    assert.deepEqual(dueTimes(order('x', { perDay: 12, start: '2026-12-18T05:00', end: '2026-12-18T12:00' }), today), on(today, '06:00', '08:00', '10:00'));
  });
  test('scenario 13: J every hour from 07:00 today: 07:00 to 23:00', () => {
    assert.deepEqual(dueTimes(J, today), on(today, ...everyHours(1).slice(7)));
  });
  test('an order ended before the day, or starting after it, has none that day', () => {
    assert.deepEqual(dueTimes(order('x', { end: '2026-12-17T20:00' }), today), []);
    assert.deepEqual(dueTimes(order('x', { start: '2026-12-19T00:00' }), today), []);
  });
});

describe('S3: as-needed and no-set-times orders have no due doses', () => {
  test('as needed (scenario 10), whatever its frequency', () => {
    assert.deepEqual(dueTimes(D, today), []);
    assert.deepEqual(dueTimes({ ...D, perDay: 1 }, today), []);
  });
  test('no set times: free text (scenario 11), no frequency, or a frequency not in the table', () => {
    assert.deepEqual(dueTimes(H, today), []);
    assert.deepEqual(dueTimes(order('x', { perDay: null, frequency: null }), today), []);
    assert.deepEqual(dueTimes(order('x', { perDay: 5 }), today), []);
  });
});
