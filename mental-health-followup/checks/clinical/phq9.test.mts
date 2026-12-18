// Rules P1 to P6 of the spec, through what its interface gives `src/clinical/phq9.ts`: the
// table PHQ9_BANDS, phq9Total, sessionScore, phq9Band, itemNinePositive and changeSinceBaseline.
// Pure: no browser, no backend, no clock. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  PHQ9_BANDS,
  changeSinceBaseline,
  itemNinePositive,
  items,
  noItems,
  phq9Band,
  phq9Total,
  sessionScore,
  z,
  type Change,
} from './module.mts';

describe('P3: PHQ9_BANDS, one line per band, as the spec’s table', () => {
  test('five lines, each naming P3, with the spec’s edges and names', () => {
    assert.deepEqual(
      PHQ9_BANDS.map((l) => ({ rule: l.rule, min: l.min, max: l.max, band: l.band })),
      [
        { rule: 'P3', min: 0, max: 4, band: 'minimal' },
        { rule: 'P3', min: 5, max: 9, band: 'mild' },
        { rule: 'P3', min: 10, max: 14, band: 'moderate' },
        { rule: 'P3', min: 15, max: 19, band: 'moderatelySevere' },
        { rule: 'P3', min: 20, max: 27, band: 'severe' },
      ],
    );
  });
  test('phq9Band agrees with the table for every score 0 to 27', () => {
    for (let s = 0; s <= 27; s += 1) {
      const line = PHQ9_BANDS.find((l) => l.min <= s && s <= l.max);
      assert.ok(line, `a line holds ${String(s)}`);
      assert.equal(phq9Band(s), line.band, `score ${String(s)}`);
    }
  });
});

describe('P3: phq9Band at the edges', () => {
  const cases: [number, string][] = [
    [0, 'minimal'],
    [4, 'minimal'],
    [5, 'mild'],
    [9, 'mild'],
    [10, 'moderate'],
    [14, 'moderate'],
    [15, 'moderatelySevere'],
    [19, 'moderatelySevere'],
    [20, 'severe'],
    [27, 'severe'],
  ];
  for (const [score, band] of cases) test(`${String(score)} is ${band}`, () => assert.equal(phq9Band(score), band));
});

describe('P1, P2: phq9Total, the sum when all nine items are answered', () => {
  test('scenario 3: 2,2,2,2,1,2,2,1,0 is 14', () => assert.equal(phq9Total(items(2, 2, 2, 2, 1, 2, 2, 1, 0)), 14));
  test('scenario 7: 2,2,2,2,1,2,2,1,2 is 16 and 1,1,1,1,1,1,1,2,0 is 9', () => {
    assert.equal(phq9Total(items(2, 2, 2, 2, 1, 2, 2, 1, 2)), 16);
    assert.equal(phq9Total(items(1, 1, 1, 1, 1, 1, 1, 2, 0)), 9);
  });
  test('all "Not at all" is 0; all "Nearly every day" is 27', () => {
    assert.equal(phq9Total(items(0, 0, 0, 0, 0, 0, 0, 0, 0)), 0);
    assert.equal(phq9Total(items(3, 3, 3, 3, 3, 3, 3, 3, 3)), 27);
  });
  test('scenario 4: one item unanswered (any one of the nine) gives no total; no prorating (C3)', () => {
    for (let i = 0; i < 9; i += 1) {
      const xs = items(2, 2, 2, 2, 1, 2, 2, 1, 0);
      xs[i] = null;
      assert.equal(phq9Total(xs), null, `item ${String(i + 1)} unanswered`);
    }
  });
  test('none answered gives no total', () => assert.equal(phq9Total(noItems()), null));
  test('an unanswered item is not read as 0: eight items of 0 and one unanswered give no total', () => {
    assert.equal(phq9Total(items(0, 0, 0, 0, 0, 0, 0, 0, null)), null);
  });
});

describe('P2: sessionScore', () => {
  test('all nine items: their sum', () => {
    assert.equal(sessionScore({ items: items(2, 2, 2, 2, 1, 2, 2, 1, 0), savedTotal: null }), 14);
  });
  test('all nine items and a saved total that agrees', () => {
    assert.equal(sessionScore({ items: items(2, 2, 2, 2, 1, 2, 2, 1, 0), savedTotal: 14 }), 14);
  });
  test('all nine items and a saved total that differs: the sum of the items counts', () => {
    assert.equal(sessionScore({ items: items(2, 2, 2, 2, 1, 2, 2, 1, 0), savedTotal: 20 }), 14);
    assert.equal(sessionScore({ items: items(0, 0, 0, 0, 0, 0, 0, 0, 0), savedTotal: 9 }), 0);
  });
  test('scenario 15: no item and a saved total of 11 gives 11', () => {
    assert.equal(sessionScore({ items: noItems(), savedTotal: 11 }), 11);
  });
  test('some items, not all nine, and a saved total: the saved total', () => {
    assert.equal(sessionScore({ items: items(3, 3, 3, 3, 3, null, null, null, null), savedTotal: 6 }), 6);
  });
  test('a saved total of 0 is a score, not "none"', () => {
    assert.equal(sessionScore({ items: noItems(), savedTotal: 0 }), 0);
  });
  test('scenario 15: no item and no total is not scored', () => {
    assert.equal(sessionScore({ items: noItems(), savedTotal: null }), null);
  });
  test('some items and no total is not scored', () => {
    assert.equal(sessionScore({ items: items(1, 1, 1, 1, 1, 1, 1, 1, null), savedTotal: null }), null);
  });
});

describe('P6: itemNinePositive', () => {
  test('1, 2 and 3 are positive', () => {
    assert.equal(itemNinePositive(1), true);
    assert.equal(itemNinePositive(2), true);
    assert.equal(itemNinePositive(3), true);
  });
  test('0 "Not at all" is not', () => assert.equal(itemNinePositive(0), false));
  test('unanswered is not', () => assert.equal(itemNinePositive(null), false));
});

/** The change with -0 read as 0, and the three fields only. */
function change(baseline: number, latest: number, scoredSessions = 2): Change | null {
  const c = changeSinceBaseline({ baseline, latest, scoredSessions });
  return c === null ? null : { points: z(c.points)!, percent: z(c.percent), outcome: c.outcome };
}

describe('P4: change since baseline, in points and per cent', () => {
  test('scenario 7: 16 to 9 is −7 and −44% (−43.75 rounded), neither response nor remission', () => {
    assert.deepEqual(change(16, 9), { points: -7, percent: -44, outcome: null });
  });
  test('with one scored session there is no change ("—")', () => {
    assert.equal(changeSinceBaseline({ baseline: 14, latest: 14, scoredSessions: 1 }), null);
    assert.equal(changeSinceBaseline({ baseline: 16, latest: 16, scoredSessions: 1 }), null);
  });
  test('three or more scored sessions count as at least two', () => {
    assert.deepEqual(change(16, 8, 3), { points: -8, percent: -50, outcome: 'response' });
  });
  test('a rise keeps its sign: 6 to 9 is +3 and +50%', () => {
    assert.deepEqual(change(6, 9), { points: 3, percent: 50, outcome: null });
  });
  test('no change: 0 points and 0%', () => assert.deepEqual(change(12, 12), { points: 0, percent: 0, outcome: null }));
  test('a baseline of 0: points, and no per cent', () => {
    assert.deepEqual(change(0, 3), { points: 3, percent: null, outcome: null });
    assert.deepEqual(change(0, 0), { points: 0, percent: null, outcome: null });
  });
  test('halves are rounded away from zero, the sign kept', () => {
    assert.equal(change(8, 7)?.percent, -13, '−12.5% is −13%');
    assert.equal(change(8, 9)?.percent, 13, '+12.5% is +13%');
    assert.equal(change(16, 14)?.percent, -13, '−12.5% is −13%');
    assert.equal(change(16, 18)?.percent, 13, '+12.5% is +13%');
    assert.equal(change(8, 5)?.percent, -38, '−37.5% is −38%');
  });
  test('other roundings to the nearest whole number', () => {
    assert.equal(change(9, 2)?.percent, -78, '−77.8% is −78%');
    assert.equal(change(3, 2)?.percent, -33, '−33.3% is −33%');
    assert.equal(change(3, 1)?.percent, -67, '−66.7% is −67%');
    assert.equal(change(7, 8)?.percent, 14, '+14.3% is +14%');
    assert.equal(change(1, 27)?.percent, 2600);
  });
});

describe('P5: response and remission (scenario 8)', () => {
  test('baseline 16, latest 8: −8, −50%, Response (at most half)', () => {
    assert.deepEqual(change(16, 8), { points: -8, percent: -50, outcome: 'response' });
  });
  test('baseline 16, latest 4: Remission (below 5)', () => {
    assert.deepEqual(change(16, 4), { points: -12, percent: -75, outcome: 'remission' });
  });
  test('baseline 9, latest 2: −7, −78%, neither (baseline below 10)', () => {
    assert.deepEqual(change(9, 2), { points: -7, percent: -78, outcome: null });
  });
  test('baseline 10 is judged: 5 is Response, 4 is Remission, 6 is neither', () => {
    assert.equal(change(10, 5)?.outcome, 'response');
    assert.equal(change(10, 4)?.outcome, 'remission');
    assert.equal(change(10, 6)?.outcome, null);
  });
  test('baseline 15: 7 is at most half (7.5), 8 is not', () => {
    assert.equal(change(15, 7)?.outcome, 'response');
    assert.equal(change(15, 8)?.outcome, null);
  });
  test('a latest of 5 is not Remission: below 5 means 4 or less', () => {
    assert.equal(change(16, 5)?.outcome, 'response');
    assert.equal(change(27, 5)?.outcome, 'response');
  });
  test('a latest of 0 is Remission', () => assert.equal(change(20, 0)?.outcome, 'remission'));
  test('baseline below 10: never Response or Remission, however low the latest', () => {
    assert.equal(change(9, 0)?.outcome, null);
    assert.equal(change(5, 1)?.outcome, null);
  });
  test('a rise is neither', () => assert.equal(change(12, 20)?.outcome, null));
  test('one scored session: nothing at all, not even with a baseline of 10 or more', () => {
    assert.equal(changeSinceBaseline({ baseline: 20, latest: 20, scoredSessions: 1 }), null);
  });
});
