// Scenario 8: each range at its edges, and the rows that are never marked.
// "Out of range" is `outOfRange(key, value)` of the spec's interface: `true` when marked, and
// nothing true otherwise. Coded rows are given their codes (A, V, P, U; Air, NC, ...).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { EDGES, NEVER } from './expected.mts';
import { outOfRange } from './module.mts';

describe('Scenario 8: each range at its edges', () => {
  for (const { key, marked, notMarked } of EDGES) {
    for (const v of marked) {
      test(`${key} ${String(v)} is marked`, () => assert.equal(outOfRange(key, v), true));
    }
    for (const v of notMarked) {
      test(`${key} ${String(v)} is not marked`, () => assert.ok(!outOfRange(key, v)));
    }
  }
});

describe('Scenario 8: no value of these rows is ever marked', () => {
  for (const { key, values } of NEVER) {
    test(`${key}: ${values.join(', ')}`, () => {
      for (const v of values) assert.ok(!outOfRange(key, v), `${key} ${String(v)}`);
    });
  }
});
