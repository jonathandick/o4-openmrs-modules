// The testing algorithm, rules A0 to A6 of the spec, through what the spec's interface gives
// `src/clinical/algorithm.ts`: ALGORITHM_TABLE and finalResult. Pure: no browser, no backend, no
// clock. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ALGORITHM_TABLE, finalResult, specText, type AlgorithmLine, type TestResult } from './module.mts';

const rules = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6'] as const;

// The spec's table, line by line. Where the confirmatory test is "(not asked)" (A0, A1, A5) the
// spec's interface says `'any'`, while its own example line for A1 says `null`; either is taken
// (see ../README.md, "Where the spec was unclear").
const expected: Record<(typeof rules)[number], Omit<AlgorithmLine, 'rule' | 'confirmatory'> & { confirmatory: TestResult | 'notAsked' }> = {
  A0: { screening: null, confirmatory: 'notAsked', final: null, next: null },
  A1: { screening: 'nonReactive', confirmatory: 'notAsked', final: 'negative', next: null },
  A2: { screening: 'reactive', confirmatory: null, final: null, next: 'confirmatory' },
  A3: { screening: 'reactive', confirmatory: 'reactive', final: 'positive', next: null },
  A4: { screening: 'reactive', confirmatory: 'nonReactive', final: 'inconclusive', next: null },
  A5: { screening: 'invalid', confirmatory: 'notAsked', final: null, next: 'repeatScreening' },
  A6: { screening: 'reactive', confirmatory: 'invalid', final: null, next: 'repeatConfirmatory' },
};

describe('The algorithm table', () => {
  test('the spec has these rules', () => {
    for (const r of rules) assert.match(specText, new RegExp(`\\| ${r} \\|`), `the spec's table has ${r}`);
  });

  test('ALGORITHM_TABLE has one line per rule, A0 to A6, each naming its rule', () => {
    assert.ok(Array.isArray(ALGORITHM_TABLE), 'algorithm.ts exports ALGORITHM_TABLE, an array');
    assert.deepEqual([...ALGORITHM_TABLE.map((l) => l.rule)].sort(), [...rules]);
  });

  for (const r of rules) {
    test(`${r} reads as the spec's line`, () => {
      const line = ALGORITHM_TABLE.find((l) => l.rule === r);
      assert.ok(line, `a line for ${r}`);
      const e = expected[r];
      assert.equal(line.screening, e.screening, 'screening');
      if (e.confirmatory === 'notAsked') assert.ok(line.confirmatory === 'any' || line.confirmatory === null, `confirmatory not asked: 'any' (or null), got ${String(line.confirmatory)}`);
      else assert.equal(line.confirmatory, e.confirmatory, 'confirmatory');
      assert.equal(line.final, e.final, 'final');
      assert.equal(line.next, e.next, 'next');
    });
  }

  test('finalResult agrees with every line of the table', () => {
    for (const line of ALGORITHM_TABLE) {
      const confirmatory = line.confirmatory === 'any' ? null : line.confirmatory;
      assert.deepEqual(finalResult({ screening: line.screening, confirmatory }), { final: line.final, next: line.next, rule: line.rule }, line.rule);
    }
  });
});

describe('finalResult', () => {
  const fr = (screening: TestResult, confirmatory: TestResult) => finalResult({ screening, confirmatory });

  test('A0: nothing chosen yet', () => {
    assert.deepEqual(fr(null, null), { final: null, next: null, rule: 'A0' });
  });
  test('A1: non-reactive screening is negative; no confirmatory test', () => {
    assert.deepEqual(fr('nonReactive', null), { final: 'negative', next: null, rule: 'A1' });
  });
  test('A2: reactive screening, confirmatory not yet chosen: do the confirmatory test', () => {
    assert.deepEqual(fr('reactive', null), { final: null, next: 'confirmatory', rule: 'A2' });
  });
  test('A3: reactive, then reactive, is positive (scenario 4)', () => {
    assert.deepEqual(fr('reactive', 'reactive'), { final: 'positive', next: null, rule: 'A3' });
  });
  test('A4: reactive, then non-reactive, is inconclusive (scenario 5)', () => {
    assert.deepEqual(fr('reactive', 'nonReactive'), { final: 'inconclusive', next: null, rule: 'A4' });
  });
  test('A5: an invalid screening test is repeated; no result (scenario 6)', () => {
    assert.deepEqual(fr('invalid', null), { final: null, next: 'repeatScreening', rule: 'A5' });
  });
  test('A6: reactive, then an invalid confirmatory test: repeat it; no result (scenario 6)', () => {
    assert.deepEqual(fr('reactive', 'invalid'), { final: null, next: 'repeatConfirmatory', rule: 'A6' });
  });

  test('a confirmatory value is ignored when the screening result is not reactive (scenario 10)', () => {
    for (const c of ['reactive', 'nonReactive', 'invalid'] as const) {
      assert.deepEqual(fr('nonReactive', c), { final: 'negative', next: null, rule: 'A1' }, `non-reactive, then ${c}`);
      assert.deepEqual(fr('invalid', c), { final: null, next: 'repeatScreening', rule: 'A5' }, `invalid, then ${c}`);
      assert.deepEqual(fr(null, c), { final: null, next: null, rule: 'A0' }, `nothing, then ${c}`);
    }
  });

  test('only A1, A3 and A4 give a final result (a test is saved only with one)', () => {
    const all: TestResult[] = [null, 'reactive', 'nonReactive', 'invalid'];
    const withResult = new Set<string>();
    for (const s of all) for (const c of all) if (fr(s, c).final !== null) withResult.add(fr(s, c).rule);
    assert.deepEqual([...withResult].sort(), ['A1', 'A3', 'A4']);
  });
});
