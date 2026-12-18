// The classification at admission, rules K0 to K6 of the spec, through what its interface gives
// `src/clinical/classification.ts`: ADMISSION_TABLE and classify. The cases are the spec's
// scenarios 3 to 6 and the edges of each rule. Pure: no browser, no backend, no clock. Not
// proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ADMISSION_TABLE, classify, sorted, specText, type Oedema } from './module.mts';

const both = ['appetite', 'complications'];
const c = (muacMm: number | null, oedema: Oedema | null, appetite: 'passed' | 'failed' | null = null, complications: boolean | null = null) =>
  classify({ muacMm, oedema, appetite, complications });

describe('ADMISSION_TABLE', () => {
  test('the spec has rules K0 to K6', () => {
    for (const r of ['K0', 'K1', 'K2', 'K3', 'K4', 'K5', 'K6']) assert.match(specText, new RegExp(`\\| ${r} \\|`), r);
  });
  test('one line per rule K1 to K6, in that order', () => {
    assert.deepEqual(
      ADMISSION_TABLE.map((l) => l.rule),
      ['K1', 'K2', 'K3', 'K4', 'K5', 'K6'],
    );
  });
  test('each line as the spec table: classification, care, admitted here', () => {
    const expected = {
      K1: { classification: 'sam', care: 'inpatient', admit: false },
      K2: { classification: 'sam', care: null, admit: false },
      K3: { classification: 'sam', care: 'inpatient', admit: false },
      K4: { classification: 'sam', care: 'outpatient', admit: true },
      K5: { classification: 'mam', care: null, admit: false },
      K6: { classification: 'notMalnourished', care: null, admit: false },
    } as const;
    for (const l of ADMISSION_TABLE) {
      assert.deepEqual({ classification: l.classification, care: l.care, admit: l.admit }, expected[l.rule as keyof typeof expected], l.rule);
      assert.equal(typeof l.when, 'string', `${l.rule} says when`);
      assert.ok(l.when.trim().length > 0, `${l.rule} says when`);
    }
  });
  test('only K4 admits', () => {
    assert.deepEqual(
      ADMISSION_TABLE.filter((l) => l.admit).map((l) => l.rule),
      ['K4'],
    );
  });
});

describe('K0: MUAC or oedema not yet given', () => {
  test('neither given', () => {
    const r = c(null, null);
    assert.equal(r.rule, 'K0');
    assert.equal(r.classification, null);
    assert.equal(r.care, null);
    assert.equal(r.admit, false);
    assert.deepEqual(r.ask, []);
  });
  test('MUAC alone, even under 115 mm', () => {
    const r = c(108, null);
    assert.equal(r.rule, 'K0');
    assert.equal(r.admit, false);
    assert.deepEqual(r.ask, []);
  });
  test('oedema alone, even +++ (K0 is read first)', () => {
    for (const o of ['none', 'plus1', 'plus3'] as const) {
      const r = c(null, o);
      assert.equal(r.rule, 'K0', o);
      assert.equal(r.admit, false, o);
    }
  });
});

describe('K1: oedema +++, whatever the MUAC (scenario 5)', () => {
  test('MUAC 119 mm, oedema +++: severe, inpatient, not admitted, nothing asked, criteria oedema', () => {
    assert.deepEqual(c(119, 'plus3'), { rule: 'K1', classification: 'sam', care: 'inpatient', admit: false, criteria: ['oedema'], ask: [] });
  });
  test('MUAC 108 mm and +++: criteria both', () => {
    const r = c(108, 'plus3');
    assert.equal(r.rule, 'K1');
    assert.deepEqual(sorted(r.criteria), ['muac', 'oedema']);
    assert.deepEqual(r.ask, []);
  });
  test('MUAC 140 mm and +++: still K1', () => {
    assert.equal(c(140, 'plus3').rule, 'K1');
  });
  test('appetite passed and no complications do not admit +++', () => {
    const r = c(119, 'plus3', 'passed', false);
    assert.equal(r.rule, 'K1');
    assert.equal(r.admit, false);
    assert.equal(r.care, 'inpatient');
  });
});

describe('K2: SAM criteria, appetite or complications not yet answered', () => {
  test('MUAC 108 mm, no oedema, nothing answered: severe, care not known, both asked', () => {
    const r = c(108, 'none');
    assert.equal(r.rule, 'K2');
    assert.equal(r.classification, 'sam');
    assert.equal(r.care, null);
    assert.equal(r.admit, false);
    assert.deepEqual(r.criteria, ['muac']);
    assert.deepEqual(sorted(r.ask), both);
  });
  test('appetite passed, complications not answered', () => {
    const r = c(108, 'none', 'passed', null);
    assert.equal(r.rule, 'K2');
    assert.equal(r.admit, false);
    assert.deepEqual(sorted(r.ask), both);
  });
  test('complications answered No, appetite not answered', () => {
    assert.equal(c(108, 'none', null, false).rule, 'K2');
  });
  test('MUAC 114 mm, no oedema: severe (the edge of 115, scenario 6)', () => {
    const r = c(114, 'none');
    assert.equal(r.rule, 'K2');
    assert.equal(r.classification, 'sam');
  });
  test('oedema + or ++ with MUAC 125 mm or more: severe, criteria oedema, both asked', () => {
    for (const o of ['plus1', 'plus2'] as const) {
      const r = c(130, o);
      assert.equal(r.rule, 'K2', o);
      assert.equal(r.classification, 'sam', o);
      assert.deepEqual(r.criteria, ['oedema'], o);
      assert.deepEqual(sorted(r.ask), both, o);
    }
  });
});

describe('K3: SAM criteria, appetite failed or complications Yes (scenario 5)', () => {
  test('appetite failed, no complications', () => {
    const r = c(108, 'none', 'failed', false);
    assert.equal(r.rule, 'K3');
    assert.equal(r.classification, 'sam');
    assert.equal(r.care, 'inpatient');
    assert.equal(r.admit, false);
    assert.deepEqual(r.criteria, ['muac']);
    assert.deepEqual(sorted(r.ask), both, 'both still shown');
  });
  test('appetite passed, complications Yes', () => {
    const r = c(108, 'none', 'passed', true);
    assert.equal(r.rule, 'K3');
    assert.equal(r.care, 'inpatient');
    assert.equal(r.admit, false);
    assert.deepEqual(sorted(r.ask), both);
  });
  test('appetite failed and complications Yes', () => {
    assert.equal(c(108, 'none', 'failed', true).rule, 'K3');
  });
  test('oedema ++ with complications Yes', () => {
    const r = c(121, 'plus2', 'passed', true);
    assert.equal(r.rule, 'K3');
    assert.deepEqual(r.criteria, ['oedema']);
  });
});

describe('K4: SAM criteria, appetite passed, no complications: admitted (scenarios 3 and 4)', () => {
  test('MUAC 108 mm, no oedema: severe, outpatient, admitted, criteria muac', () => {
    const r = c(108, 'none', 'passed', false);
    assert.equal(r.rule, 'K4');
    assert.equal(r.classification, 'sam');
    assert.equal(r.care, 'outpatient');
    assert.equal(r.admit, true);
    assert.deepEqual(r.criteria, ['muac']);
    assert.deepEqual(sorted(r.ask), both, 'the questions stay shown');
  });
  test('MUAC 121 mm, oedema ++: admitted, criteria oedema', () => {
    const r = c(121, 'plus2', 'passed', false);
    assert.equal(r.rule, 'K4');
    assert.equal(r.admit, true);
    assert.deepEqual(r.criteria, ['oedema']);
  });
  test('MUAC 108 mm, oedema +: criteria both', () => {
    const r = c(108, 'plus1', 'passed', false);
    assert.equal(r.rule, 'K4');
    assert.deepEqual(sorted(r.criteria), ['muac', 'oedema']);
  });
  test('MUAC 114 mm: admitted; MUAC 115 mm with the same answers: not', () => {
    assert.equal(c(114, 'none', 'passed', false).admit, true);
    assert.equal(c(115, 'none', 'passed', false).admit, false);
  });
});

describe('K5 and K6: moderate, or not malnourished (scenario 6)', () => {
  test('MUAC 118 mm, no oedema: moderate, not admitted, nothing asked', () => {
    const r = c(118, 'none');
    assert.equal(r.rule, 'K5');
    assert.equal(r.classification, 'mam');
    assert.equal(r.care, null);
    assert.equal(r.admit, false);
    assert.deepEqual(r.ask, []);
    assert.deepEqual(r.criteria, []);
  });
  test('the edges of K5: 115 and 124 mm', () => {
    assert.equal(c(115, 'none').rule, 'K5');
    assert.equal(c(124, 'none').rule, 'K5');
  });
  test('MUAC 125 mm, no oedema: not acutely malnourished', () => {
    const r = c(125, 'none');
    assert.equal(r.rule, 'K6');
    assert.equal(r.classification, 'notMalnourished');
    assert.equal(r.care, null);
    assert.equal(r.admit, false);
    assert.deepEqual(r.ask, []);
    assert.deepEqual(r.criteria, []);
  });
  test('MUAC 200 mm: K6', () => {
    assert.equal(c(200, 'none').rule, 'K6');
  });
  test('answers given to questions not asked change nothing', () => {
    assert.equal(c(118, 'none', 'passed', false).rule, 'K5');
    assert.equal(c(118, 'none', 'passed', false).admit, false);
    assert.equal(c(125, 'none', 'passed', false).rule, 'K6');
    assert.equal(c(125, 'none', 'failed', true).admit, false);
  });
});

describe('classify agrees with ADMISSION_TABLE', () => {
  test('for every MUAC 70 to 200 mm, every oedema and every pair of answers', () => {
    const line = new Map(ADMISSION_TABLE.map((l) => [l.rule, l]));
    for (let m = 70; m <= 200; m += 1) {
      for (const o of ['none', 'plus1', 'plus2', 'plus3'] as const) {
        for (const a of ['passed', 'failed', null] as const) {
          for (const k of [true, false, null]) {
            const r = c(m, o, a, k);
            const l = line.get(r.rule);
            assert.ok(l, `${String(m)} ${o} ${String(a)} ${String(k)}: rule ${r.rule} has a line`);
            assert.deepEqual(
              { classification: r.classification, care: r.care, admit: r.admit },
              { classification: l.classification, care: l.care, admit: l.admit },
              `${String(m)} ${o} ${String(a)} ${String(k)}`,
            );
          }
        }
      }
    }
  });
});
