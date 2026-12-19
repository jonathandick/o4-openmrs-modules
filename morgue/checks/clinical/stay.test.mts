// Rules H1 and H2 of the spec through `src/clinical/stay.ts`: daysHeld, STAY_BANDS and stayBand
// (scenarios 6, 7 and 24). Pure: "until" is handed in. Not proven by planted faults (a
// demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { LOAD, seed, stayFns } from './module.mts';

const { daysHeld, STAY_BANDS, stayBand } = await stayFns();

describe('daysHeld (H1: calendar days + 1, the day of admission day 1)', () => {
  const cases: [string, string, number][] = [
    ['2026-12-21T00:00', '2026-12-21T23:59', 1],
    ['2026-12-20T23:59', '2026-12-21T00:00', 2],
    ['2026-12-21T10:30', '2026-12-21T10:30', 1],
    ['2026-12-21T03:10', LOAD, 1],
    ['2026-12-20T22:15', LOAD, 2],
    ['2026-12-19T12:40', LOAD, 3],
    ['2026-12-18T18:20', LOAD, 4],
    ['2026-12-16T05:00', LOAD, 6],
    ['2026-12-13T00:30', LOAD, 9],
    ['2026-12-17T09:30', '2026-12-20T14:00', 4],
    ['2026-12-09T21:00', '2026-12-13T10:00', 5],
    ['2026-12-31T23:00', '2027-01-01T01:00', 2],
    ['2028-02-28T12:00', '2028-03-01T12:00', 3],
  ];
  for (const [a, u, n] of cases) test(`${a} to ${u}: ${String(n)}`, () => assert.equal(daysHeld(a, u), n));
  test('the starting list at load: MB-04 3, MB-03 2, MB-05 6, MB-07 4, MB-06 9, MB-08 2, MB-09 2, MB-10 1; MB-11 4, MB-12 5', () => {
    const want: Record<string, number> = { 'MB-03': 2, 'MB-04': 3, 'MB-05': 6, 'MB-06': 9, 'MB-07': 4, 'MB-08': 2, 'MB-09': 2, 'MB-10': 1, 'MB-11': 4, 'MB-12': 5 };
    for (const b of seed()) {
      if (b.status === 'awaiting') continue;
      const until = b.status === 'released' ? (b.releasedAt as string) : LOAD;
      assert.equal(daysHeld(b.admittedAt as string, until), want[b.id], b.id);
    }
  });
});

describe('STAY_BANDS and stayBand (H2)', () => {
  test('STAY_BANDS is short 1 to 3, medium 4 to 7, long from 8', () => {
    assert.deepEqual(
      STAY_BANDS.map((b) => ({ band: b.band, from: b.from, to: b.to })),
      [
        { band: 'short', from: 1, to: 3 },
        { band: 'medium', from: 4, to: 7 },
        { band: 'long', from: 8, to: null },
      ],
    );
  });
  const cases: [number, string][] = [
    [1, 'short'],
    [2, 'short'],
    [3, 'short'],
    [4, 'medium'],
    [5, 'medium'],
    [6, 'medium'],
    [7, 'medium'],
    [8, 'long'],
    [9, 'long'],
    [30, 'long'],
    [400, 'long'],
  ];
  for (const [n, band] of cases) test(`${String(n)}: ${band}`, () => assert.equal(stayBand(n), band));
});
