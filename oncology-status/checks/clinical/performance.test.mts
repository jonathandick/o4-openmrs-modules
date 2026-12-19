// Rules P1 and P2 of the spec (scenarios 6 and 7; a value of 6 or 2.5 ignored), through what its
// interface gives `src/clinical/performance.ts`: ECOG_GRADES and latestEcog. P3 (its day and the
// days since it) is the page's; the browser scenarios 6 and 7 read it.
// Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ECOG_GRADES, latestEcog, type EcogRecord } from './module.mts';

describe('P1: ECOG_GRADES, the grades and their words (Oken 1982)', () => {
  const words: [number, string][] = [
    [0, 'Fully active, able to carry on all pre-disease performance without restriction.'],
    [1, 'Restricted in physically strenuous activity but ambulatory and able to carry out work of a light or sedentary nature.'],
    [2, 'Ambulatory and capable of all self-care but unable to carry out any work activities; up and about more than 50% of waking hours.'],
    [3, 'Capable of only limited self-care; confined to bed or chair more than 50% of waking hours.'],
    [4, 'Completely disabled; cannot carry on any self-care; totally confined to bed or chair.'],
    [5, 'Dead.'],
  ];
  test('six lines, grades 0 to 5 in order', () => assert.deepEqual(ECOG_GRADES.map((l) => l.grade), [0, 1, 2, 3, 4, 5]));
  for (const [grade, w] of words) {
    test(`grade ${String(grade)}: its words, naming rule P1`, () => {
      const line = ECOG_GRADES.find((l) => l.grade === grade);
      assert.deepEqual(line && { rule: line.rule, grade: line.grade, words: line.words }, { rule: 'P1', grade, words: w });
    });
  }
});

const e = (at: string, value: number): EcogRecord => ({ at, value });

describe('P2: the latest performance status', () => {
  test('none: null ("Performance status not recorded")', () => assert.equal(latestEcog([]), null));
  test('scenario 6: one, grade 1', () => assert.deepEqual(latestEcog([e('2026-12-18T10:00', 1)]), e('2026-12-18T10:00', 1)));
  test('scenario 7: grade 1 with the cycle of 10 Dec, grade 2 at Vitals on 15 Dec: grade 2, whatever the list order', () => {
    const cycle = e('2026-12-10T10:00', 1);
    const vitals = e('2026-12-15T10:00', 2);
    assert.deepEqual(latestEcog([cycle, vitals]), vitals);
    assert.deepEqual(latestEcog([vitals, cycle]), vitals);
  });
  test('the latest observation time decides, not the value', () => {
    assert.deepEqual(latestEcog([e('2026-12-15T10:00', 0), e('2026-12-15T10:01', 4), e('2026-12-14T23:59', 3)]), e('2026-12-15T10:01', 4));
  });
  test('at the same time, the later in the list', () => {
    const a = e('2026-12-15T10:00', 1);
    const b = e('2026-12-15T10:00', 3);
    assert.equal(latestEcog([a, b])?.value, 3);
    assert.equal(latestEcog([b, a])?.value, 1);
  });
  test('grades 0 and 5 count', () => {
    assert.deepEqual(latestEcog([e('2026-12-01T10:00', 2), e('2026-12-02T10:00', 0)]), e('2026-12-02T10:00', 0));
    assert.deepEqual(latestEcog([e('2026-12-01T10:00', 2), e('2026-12-02T10:00', 5)]), e('2026-12-02T10:00', 5));
  });
  for (const odd of [6, 2.5, -1]) {
    test(`a value of ${String(odd)} is ignored, though it is later`, () => {
      const good = e('2026-12-10T10:00', 1);
      assert.deepEqual(latestEcog([good, e('2026-12-15T10:00', odd)]), good);
      assert.equal(latestEcog([e('2026-12-15T10:00', odd)]), null);
    });
  }
});
