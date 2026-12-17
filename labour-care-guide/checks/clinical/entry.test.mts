// What is refused before saving, and when a record may start: scenarios 3, 5 and 7 at the level
// of the pure functions `mayStart`, `readNumber` and `refuseTime` of "The slice's interface".
// The browser scenarios check the same on screen. Planted faults 10 and 16 must turn this red.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { mayStart, readNumber, refuseTime } from './module.mts';

describe('Scenario 3: not before 5 cm', () => {
  test('4 cm cannot start a record; 5 to 10 can', () => {
    assert.equal(mayStart(4), false);
    for (const d of [5, 6, 7, 8, 9, 10]) assert.equal(mayStart(d), true, `${String(d)} cm`);
  });
});

describe('Scenario 5: an empty field saves nothing', () => {
  for (const key of ['baselineFhr', 'contractionsPer10Min']) {
    test(`${key}: empty is "empty", never a value`, () => {
      const r = readNumber(key, '');
      assert.equal(r.empty, true);
      assert.equal(r.value, undefined);
      assert.ok(!r.refused, 'an empty field is not refused');
    });
  }
});

describe('Scenario 7: impossible values are refused, alarming ones are not', () => {
  const refused = (key: string, typed: string, min: number, max: number): void => {
    const r = readNumber(key, typed);
    assert.ok(r.refused, `${key} "${typed}" is refused`);
    assert.equal(r.value, undefined);
    assert.equal(r.min, min);
    assert.equal(r.max, max);
  };
  const saved = (key: string, typed: string, value: number): void => {
    const r = readNumber(key, typed);
    assert.ok(!r.refused, `${key} "${typed}" is not refused`);
    assert.equal(r.value, value);
  };

  test('FHR "abc" and FHR 400 are refused; FHR 60 is a value', () => {
    refused('baselineFhr', 'abc', 0, 300);
    refused('baselineFhr', '400', 0, 300);
    refused('baselineFhr', '301', 0, 300);
    refused('baselineFhr', '-1', 0, 300);
    refused('baselineFhr', '140.5', 0, 300);
    saved('baselineFhr', '60', 60);
    saved('baselineFhr', '0', 0);
    saved('baselineFhr', '300', 300);
  });

  test('contractions: 0 to 10 per 10 minutes', () => {
    refused('contractionsPer10Min', '11', 0, 10);
    refused('contractionsPer10Min', 'x', 0, 10);
    saved('contractionsPer10Min', '0', 0);
    saved('contractionsPer10Min', '10', 10);
    saved('contractionsPer10Min', '6', 6);
  });

  test('cervix: 5 to 10', () => {
    refused('cervix', '4', 5, 10);
    refused('cervix', '11', 5, 10);
    saved('cervix', '5', 5);
    saved('cervix', '10', 10);
  });

  const minute = 60_000;
  const diagnosed = Date.UTC(2026, 11, 15, 3, 0); // a made-up morning
  const now = diagnosed + 2 * 60 * minute + 10 * minute + 20_000; // 2 h 10 min 20 s later

  test('a time of observation in the future is refused, compared by the minute', () => {
    assert.equal(refuseTime(now + minute, now, diagnosed), 'inTheFuture');
    assert.equal(refuseTime(now + 60 * minute, now), 'inTheFuture');
    assert.ok(!refuseTime(now + 30_000, now, diagnosed), 'later in the same minute is not the future');
    assert.ok(!refuseTime(now, now, diagnosed));
  });

  test('a time before active labour was diagnosed is refused', () => {
    assert.equal(refuseTime(diagnosed - minute, now, diagnosed), 'beforeActiveLabour');
    assert.ok(!refuseTime(diagnosed, now, diagnosed));
    assert.ok(!refuseTime(diagnosed + 30 * minute, now, diagnosed));
  });
});
