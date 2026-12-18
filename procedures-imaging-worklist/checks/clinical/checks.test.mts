// Values refused, rules R1 and R2 of the spec, through what the spec's interface gives
// `src/clinical/checks.ts`: doneAtRefusal and isBlank. Pure: "now" is handed in. Not proven by
// planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { doneAtRefusal, isBlank, specText } from './module.mts';

// Scenario 11: MOCK-05, started 10:20; now 10:30.
const startedAt = '2026-12-18T10:20';
const now = '2026-12-18T10:30';
const r = (doneAt: string, o: { startedAt?: string; now?: string } = {}) =>
  doneAtRefusal(doneAt, { startedAt: o.startedAt ?? startedAt, now: o.now ?? now });

describe('The spec', () => {
  test('has rules R1 and R2', () => {
    for (const x of ['R1', 'R2']) assert.match(specText, new RegExp(`\\| ${x} \\|`), x);
  });
});

describe('R1: doneAtRefusal', () => {
  test('scenario 11: 10:19 beforeStart, 10:20 accepted, 10:31 future, 10:30 accepted', () => {
    assert.equal(r('2026-12-18T10:19'), 'beforeStart');
    assert.equal(r('2026-12-18T10:20'), null);
    assert.equal(r('2026-12-18T10:31'), 'future');
    assert.equal(r('2026-12-18T10:30'), null);
  });

  test('between start and now: accepted', () => assert.equal(r('2026-12-18T10:25'), null));

  test('a day before the start: beforeStart; a day after now: future', () => {
    assert.equal(r('2026-12-17T10:25'), 'beforeStart');
    assert.equal(r('2026-12-19T10:25'), 'future');
  });

  test('a start the day before, done across midnight: accepted', () => {
    assert.equal(r('2026-12-18T00:05', { startedAt: '2026-12-17T23:50', now: '2026-12-18T00:10' }), null);
  });

  test('compares times, not text alone: across a month and a year end', () => {
    assert.equal(r('2026-12-31T23:59', { startedAt: '2026-12-31T23:00', now: '2027-01-01T00:30' }), null);
    assert.equal(r('2027-01-01T00:31', { startedAt: '2026-12-31T23:00', now: '2027-01-01T00:30' }), 'future');
    assert.equal(r('2026-11-30T23:59', { startedAt: '2026-12-01T00:00', now: '2026-12-01T09:00' }), 'beforeStart');
  });

  test('start and now the same minute: only that minute is accepted', () => {
    assert.equal(r('2026-12-18T10:30', { startedAt: now }), null);
    assert.equal(r('2026-12-18T10:29', { startedAt: now }), 'beforeStart');
    assert.equal(r('2026-12-18T10:31', { startedAt: now }), 'future');
  });

  test('beforeStart is checked before future (a start after now, given by mistake)', () => {
    // Started 10:40 with now 10:30: 10:35 is both before the start and in the future.
    assert.equal(r('2026-12-18T10:35', { startedAt: '2026-12-18T10:40' }), 'beforeStart');
  });

  test('"now" is handed in, not read from the clock', () => {
    // A year that has not come: accepted when now is later still.
    assert.equal(r('2030-06-01T12:00', { startedAt: '2030-06-01T11:00', now: '2030-06-01T12:00' }), null);
    // A time long past is "future" when now is given before it.
    assert.equal(r('2020-01-01T12:01', { startedAt: '2020-01-01T11:00', now: '2020-01-01T12:00' }), 'future');
  });
});

describe('R2: isBlank', () => {
  test('empty: blank', () => assert.equal(isBlank(''), true));
  test('only spaces: blank', () => assert.equal(isBlank('   '), true));
  test('a word: not blank', () => assert.equal(isBlank('Normal'), false));
  test('a word with spaces round it: not blank', () => assert.equal(isBlank('  x  '), false));
  test('a single character: not blank', () => assert.equal(isBlank('.'), false));
});
