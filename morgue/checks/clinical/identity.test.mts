// Rule I1 of the spec through `src/clinical/identity.ts`: ageInYears (scenario 24's ages). Pure:
// the date is handed in. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { identityFns } from './module.mts';

const { ageInYears } = await identityFns();

describe('ageInYears (I1: whole years to the date given, a birthday on that date reached)', () => {
  const cases: [string, string, number][] = [
    ['1955-12-21', '2026-12-21', 71],
    ['1955-12-22', '2026-12-21', 70],
    ['1955-12-20', '2026-12-21', 71],
    ['1990-05-02', '2026-12-18', 36],
    ['1990-12-19', '2026-12-18', 35],
    ['1990-12-18', '2026-12-18', 36],
    ['2026-12-21', '2026-12-21', 0],
    ['2025-12-22', '2026-12-21', 0],
    ['2025-12-21', '2026-12-21', 1],
    ['1960-01-31', '2026-01-30', 65],
    ['1960-01-31', '2026-02-01', 66],
  ];
  for (const [birth, on, n] of cases) test(`born ${birth}, on ${on}: ${String(n)}`, () => assert.equal(ageInYears(birth, on), n));
  test('null when the birth date is not known', () => assert.equal(ageInYears(null, '2026-12-21'), null));
});
