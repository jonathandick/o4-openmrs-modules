// The rows table and scenario 18 (check plan: "a test that reads this spec's rows table and the
// module's table and fails if the printed column, the edges or the units differ").
//
// - The module's `ROWS_TABLE` has the spec's 21 rows, in order, with the spec's keys, units and
//   sources, character for character.
// - Scenario 18: each line's `printed` is the checks' reading of "Out of range when" (expected.mts).
// - The edges: every number the spec's "Out of range when" cell names is an edge of `outOfRange`,
//   read from the spec's text here, not from expected.mts.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { KEYS, PRINTED } from './expected.mts';
import { ROWS_TABLE, outOfRange, tableAfter } from './module.mts';

const specRows = tableAfter('## The rows');
const unquote = (s: string | undefined): string => (s ?? '').replace(/`/g, '');

describe("The rows table: the module's is the spec's", () => {
  test("the spec's table has 21 rows, numbered 1 to 21, with the keys the checks expect", () => {
    assert.deepEqual(specRows.map((r) => r[0]), KEYS.map((_, i) => String(i + 1)));
    assert.deepEqual(specRows.map((r) => unquote(r[2])), [...KEYS]);
  });

  test("the module's table has the same 21 rows in the same order", () => {
    assert.equal(ROWS_TABLE.length, 21);
    assert.deepEqual(ROWS_TABLE.map((l) => l.row), KEYS.map((_, i) => i + 1));
    assert.deepEqual(ROWS_TABLE.map((l) => l.key), [...KEYS]);
  });

  for (const [i, cells] of specRows.entries()) {
    test(`row ${cells[0] ?? '?'} (${unquote(cells[2])}): its unit and source are the spec's, character for character`, () => {
      const line = ROWS_TABLE[i];
      assert.ok(line, `the module has a line for row ${cells[0] ?? '?'}`);
      assert.equal(line.unit, cells[3], 'unit');
      assert.equal(line.source, cells[6], 'source');
      assert.ok(
        line.label === cells[1] || (line.label.length > 0 && (cells[1] ?? '').startsWith(line.label)),
        `label "${line.label}" is the spec's "${cells[1] ?? ''}" or its beginning`,
      );
    });

    test(`row ${cells[0] ?? '?'}: its module's limits and "out of range when" say what the spec says`, () => {
      const line = ROWS_TABLE[i];
      assert.ok(line);
      const specLimits = cells[4] ?? '';
      if (typeof line.moduleLimits === 'string') {
        assert.equal(line.moduleLimits, specLimits);
      } else {
        // As numbers ({ min, max } or [min, max]): the same numbers as the spec's cell, or none.
        const numbers = JSON.stringify(line.moduleLimits ?? null).match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
        const spec = specLimits.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
        assert.deepEqual(numbers, spec, `module's limits ${JSON.stringify(line.moduleLimits)} vs "${specLimits}"`);
      }
      // As text, the spec's cell; as a rule (an object), its edges are checked below instead.
      if (typeof line.outOfRange === 'string') assert.equal(line.outOfRange, cells[5]);
    });
  }
});

describe('Scenario 18: the printed "Out of range" column is the table', () => {
  for (const [i, key] of KEYS.entries()) {
    test(`row ${String(i + 1)} (${key}) prints ${PRINTED[i + 1] ?? '?'}`, () => {
      assert.equal(ROWS_TABLE[i]?.printed, PRINTED[i + 1]);
    });
  }
});

describe('The edges, read from the spec\'s "Out of range when" cells', () => {
  for (const cells of specRows) {
    const key = unquote(cells[2]);
    const when = cells[5] ?? '';
    const unit = cells[3] ?? '';
    const step = key === 'urinePerKg' ? 0.01 : /one decimal/.test(unit) ? 0.1 : 1;
    const round = (n: number): number => Math.round(n * 100) / 100;
    const atOrBelow = /(\d+(?:\.\d+)?) or under/.exec(when)?.[1];
    const atOrAbove = /(\d+(?:\.\d+)?) and over/.exec(when)?.[1];
    const below = /(?:^|[^\w])under (\d+(?:\.\d+)?)/.exec(when)?.[1];
    if (atOrBelow) {
      test(`${key}: ${atOrBelow} is marked, ${String(round(Number(atOrBelow) + step))} is not`, () => {
        assert.equal(outOfRange(key, Number(atOrBelow)), true);
        assert.ok(!outOfRange(key, round(Number(atOrBelow) + step)));
      });
    }
    if (atOrAbove) {
      test(`${key}: ${atOrAbove} is marked, ${String(round(Number(atOrAbove) - step))} is not`, () => {
        assert.equal(outOfRange(key, Number(atOrAbove)), true);
        assert.ok(!outOfRange(key, round(Number(atOrAbove) - step)));
      });
    }
    if (below && !atOrBelow) {
      test(`${key}: ${below} is not marked, ${String(round(Number(below) - step))} is`, () => {
        assert.ok(!outOfRange(key, Number(below)));
        assert.equal(outOfRange(key, round(Number(below) - step)), true);
      });
    }
  }

  test('the spec\'s cells give an edge for each of rows 1, 2, 4, 5, 6, 12 and 17', () => {
    const withEdges = specRows
      .filter((c) => /or under|and over|under \d/.test(c[5] ?? ''))
      .map((c) => Number(c[0]));
    assert.deepEqual(withEdges, [1, 2, 4, 5, 6, 12, 17]);
  });
});
