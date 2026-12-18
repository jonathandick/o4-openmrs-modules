// Amendment 3's pure tests (its check plan, first line): D1's table (every code of every coded row
// has one answer setting, and no two codes of a row share one); the round trip from a code to its
// setting and back; the urine rows of the alert table (++, +++, ++++ alert; negative, trace, + do
// not, for both); descent from 5/5 to 0/5 as 5 to 0 and back; and `outsideDictionary` (rule D3).
// Through the names of the amendment's "Interface names": `ANSWER_SETTINGS`, `descentNumber`,
// `descentCode` and `outsideDictionary` of `src/clinical/answers.ts`; `ALERT_TABLE` and `isAlert`.
// Planted faults 65 to 67 and 70 must turn this file red (in their pure half).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { loadClinical } from './amendment-1.mts';
import { ALERT_CODES, CODED_ROWS, EXPECTED_ANSWERS, NEW_SETTINGS, type CodedKey } from './answers.mts';
import { ALERT_TABLE, isAlert } from './module.mts';

// Loaded here, not in ./module.mts, so a module without answers.ts turns only this file's tests
// of it red; the urine rows of the alert table are still tested.
const loaded = await loadClinical('answers.ts').catch((e: unknown) => ({ missing: String(e) }));
const need = <T,>(name: string): T => {
  const found = (loaded as Record<string, unknown>)[name];
  if (found === undefined) {
    throw new Error(`src/clinical/answers.ts exports no ${name}${'missing' in loaded ? `: ${String(loaded.missing)}` : ''}`);
  }
  return found as T;
};
const answerSettings = (): Record<string, Record<string, string>> => need('ANSWER_SETTINGS');
const descentNumber = (code: string): number => need<(c: string) => number>('descentNumber')(code);
const descentCode = (n: number): string => need<(n: number) => string>('descentCode')(n);
const outsideDictionary = (value: number, limits: { low?: number; high?: number }): boolean =>
  need<(v: number, l: { low?: number; high?: number }) => boolean>('outsideDictionary')(value, limits);

const keys = Object.keys(CODED_ROWS) as CodedKey[];

describe("Rule D1: one code, one answer (ANSWER_SETTINGS)", () => {
  test('ANSWER_SETTINGS has exactly the eleven coded rows', () => {
    assert.deepEqual(Object.keys(answerSettings()).sort(), [...keys].sort());
  });

  for (const key of keys) {
    test(`${key} (row ${String(CODED_ROWS[key])}): each code has the amendment's answer setting`, () => {
      assert.deepEqual(answerSettings()[key], EXPECTED_ANSWERS[key]);
    });

    test(`${key}: every code the row offers has exactly one answer setting, and no two share one`, () => {
      const line = ALERT_TABLE.find((l) => l.key === key);
      assert.equal(line?.rule.kind, 'coded', `${key} is a coded row of ALERT_TABLE`);
      if (line?.rule.kind !== 'coded') return;
      const row = answerSettings()[key] ?? {};
      const codes = Object.keys(row);
      assert.deepEqual([...codes].sort(), [...line.rule.values].sort(), `the codes of ${key} are the row's values`);
      const settings = codes.map((c) => row[c]);
      for (const s of settings) assert.equal(typeof s, 'string', `every code of ${key} has a setting`);
      assert.equal(new Set(settings).size, settings.length, `no two codes of ${key} share an answer setting`);
    });

    test(`${key}: the round trip, a code to its setting and back to the same code`, () => {
      const row = answerSettings()[key] ?? {};
      const back = new Map(Object.entries(row).map(([code, setting]) => [setting, code]));
      for (const [code, setting] of Object.entries(row)) assert.equal(back.get(setting), code, `${key} ${code}`);
    });
  }

  test('every answer setting named is one of the 26 new settings', () => {
    const named = new Set(Object.values(answerSettings()).flatMap((r) => Object.values(r)));
    for (const s of named) assert.ok((NEW_SETTINGS as readonly string[]).includes(s), `${s} is a setting the amendment adds`);
  });
});

describe('Rule D4: the urine rows of the alert table', () => {
  const values = ['negative', 'trace', '+', '++', '+++', '++++'];
  for (const [key, printed] of [['urineProtein', 'P++'], ['urineAcetone', 'A++']] as const) {
    test(`${key}: the rule is coded, over the six values, alerting at ++ and more`, () => {
      const line = ALERT_TABLE.find((l) => l.key === key);
      assert.deepEqual(line?.rule, { kind: 'coded', values, alertValues: ['++', '+++', '++++'] });
      assert.equal(line?.printed, printed);
    });
    test(`${key}: ++, +++ and ++++ alert; negative, trace and + do not`, () => {
      for (const v of ['++', '+++', '++++']) assert.equal(isAlert(key, v), true, `${key} ${v} alerts`);
      for (const v of ['negative', 'trace', '+']) assert.equal(isAlert(key, v), false, `${key} ${v} does not`);
    });
  }

  test('every other coded row alerts as the approved table says', () => {
    for (const key of keys) {
      for (const code of Object.keys(EXPECTED_ANSWERS[key])) {
        assert.equal(isAlert(key, code), ALERT_CODES[key].includes(code), `${key} ${code}`);
      }
    }
  });
});

describe('Descent as a number (descentNumber, descentCode)', () => {
  const pairs: [string, number][] = [['5/5', 5], ['4/5', 4], ['3/5', 3], ['2/5', 2], ['1/5', 1], ['0/5', 0]];
  for (const [code, n] of pairs) {
    test(`${code} is saved as ${String(n)}, and ${String(n)} reads back as ${code}`, () => {
      assert.equal(descentNumber(code), n);
      assert.equal(descentCode(n), code);
      assert.equal(descentCode(descentNumber(code)), code);
    });
  }
  test("descent's values in ALERT_TABLE stay '5/5' to '0/5'", () => {
    const line = ALERT_TABLE.find((l) => l.key === 'descent');
    assert.equal(line?.rule.kind, 'never');
    if (line?.rule.kind === 'never') assert.deepEqual([...line.rule.values].sort(), pairs.map(([c]) => c).sort());
  });
});

describe("Rule D3: outsideDictionary(value, { low, high })", () => {
  test("the test backend's fetal heart rate, 40 to 250", () => {
    const fhr = { low: 40, high: 250 };
    for (const v of [35, 39, 251, 300, 0]) assert.equal(outsideDictionary(v, fhr), true, `${String(v)} is outside`);
    for (const v of [40, 41, 140, 249, 250]) assert.equal(outsideDictionary(v, fhr), false, `${String(v)} is inside`);
  });
  test('only a limit that is set counts', () => {
    assert.equal(outsideDictionary(240, { high: 230 }), true);
    assert.equal(outsideDictionary(230, { high: 230 }), false);
    assert.equal(outsideDictionary(0, { high: 230 }), false);
    assert.equal(outsideDictionary(-1, { low: 0 }), true);
    assert.equal(outsideDictionary(1000, { low: 0 }), false);
    assert.equal(outsideDictionary(1000, {}), false);
    assert.equal(outsideDictionary(-1000, { low: undefined, high: undefined }), false);
  });
  test('a decimal near a limit', () => {
    assert.equal(outsideDictionary(24.9, { low: 25, high: 43 }), true);
    assert.equal(outsideDictionary(43.1, { low: 25, high: 43 }), true);
    assert.equal(outsideDictionary(36.6, { low: 25, high: 43 }), false);
  });
});
