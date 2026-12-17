// The table itself, scenario 17, and the limits of rules C1 to C6 (scenarios 15 and 16).
//
// - The module's alert table must say, cell for cell, what the spec's observations table says
//   (check plan: "a test that reads the observations table of this spec and the module's alert
//   table and fails if they differ").
// - Scenario 17: the printed "Alert" column is the table's, row by row, as mockup 4 prints it.
// - The time rules hold the spec's limits.
// Planted faults 6, 8 and 9 must turn this file red.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ALERT_TABLE, GUIDE_INSTRUCTION, TIME_RULES, lineFor, tableAfter } from './module.mts';

const keys = [
  'companion', 'painRelief', 'oralFluid', 'posture',
  'baselineFhr', 'fhrDeceleration', 'amnioticFluid', 'fetalPosition', 'caput', 'moulding',
  'pulse', 'systolicBp', 'diastolicBp', 'temperature', 'urineProtein', 'urineAcetone',
  'contractionsPer10Min', 'contractionDuration', 'cervix', 'descent',
];

// The Guide's sections, by the manual's table each row's source names (Table 3: supportive
// care; 4: care of the baby; 5: care of the woman; 6: labour progress).
const sectionOfTable: Record<string, string> = {
  'Table 3': 'supportiveCare',
  'Table 4': 'baby',
  'Table 5': 'woman',
  'Table 6': 'labourProgress',
};

// Scenario 17: the "Alert" column as printed on screen (mockup 4), from "Alert when".
const printed = [
  'N', 'N', 'N', 'SP',
  '<110, ≥160', 'L', 'M+++, B', 'P, T', '+++', '+++',
  '<60, ≥120', '<80, ≥140', '≥90', '<35.0, ≥37.5', 'P++', 'A++',
  '≤2, >5', '<20, >60', '5 ≥6h · 6 ≥5h · 7 ≥3h · 8 ≥2.5h · 9 ≥2h', 'none',
];

describe('The table itself: the module\'s alert table is the spec\'s', () => {
  const specRows = tableAfter('### Observations and alerts');

  test('the spec\'s table has 20 rows, numbered 1 to 20', () => {
    assert.deepEqual(specRows.map((r) => r[0]), keys.map((_, i) => String(i + 1)));
  });

  test('the module\'s table has the same 20 rows in the same order', () => {
    assert.equal(ALERT_TABLE.length, 20);
    assert.deepEqual(ALERT_TABLE.map((l) => l.row), keys.map((_, i) => i + 1));
    assert.deepEqual(ALERT_TABLE.map((l) => l.key), keys);
  });

  for (const [i, cells] of specRows.entries()) {
    test(`row ${cells[0] ?? '?'} (${cells[1] ?? '?'}): every cell is the spec's, character for character`, () => {
      const line = ALERT_TABLE[i];
      assert.ok(line, `the module has a line for row ${cells[0] ?? '?'}`);
      assert.deepEqual(
        {
          observation: line.observation,
          recordedAs: line.recordedAs,
          howOftenFirstStage: line.howOftenFirstStage,
          howOftenSecondStage: line.howOftenSecondStage,
          alertWhen: line.alertWhen,
          source: line.source,
        },
        {
          observation: cells[1],
          recordedAs: cells[2],
          howOftenFirstStage: cells[3],
          howOftenSecondStage: cells[4],
          alertWhen: cells[5],
          source: cells[6],
        },
      );
      const table = /Table \d/.exec(cells[6] ?? '')?.[0] ?? '';
      assert.equal(line.section, sectionOfTable[table], `row ${String(line.row)} is in the Guide's section of ${table}`);
    });
  }

  test('lineFor(key) gives each row\'s line', () => {
    for (const [i, key] of keys.entries()) assert.equal(lineFor(key)?.row, i + 1, key);
  });
});

describe('Scenario 17: the printed "Alert" column is the table', () => {
  for (const [i, text] of printed.entries()) {
    test(`row ${String(i + 1)} (${keys[i] ?? '?'}) prints ${text}`, () => {
      assert.equal(ALERT_TABLE[i]?.printed, text);
    });
  }
  test('row 19 is the time rule and row 20 never alerts', () => {
    assert.equal(ALERT_TABLE[18]?.rule.kind, 'timeAtOneDilatation');
    assert.equal(ALERT_TABLE[19]?.rule.kind, 'never');
  });
});

describe('Scenarios 15 and 16: the limits of rules C1 to C6 are the spec\'s', () => {
  const specRules = tableAfter('### Time at one dilatation');

  test('six rules, C1 to C6, with the spec\'s sources', () => {
    assert.deepEqual(TIME_RULES.map((r) => r.rule), ['C1', 'C2', 'C3', 'C4', 'C5', 'C6']);
    assert.deepEqual(TIME_RULES.map((r) => r.source), specRules.map((r) => r[2]));
  });

  const limits: [string, number, number][] = [
    ['C1', 5, 6],
    ['C2', 6, 5],
    ['C3', 7, 3],
    ['C4', 8, 2.5],
    ['C5', 9, 2],
  ];
  for (const [rule, dilatation, hours] of limits) {
    test(`${rule}: ${String(dilatation)} cm for ${String(hours)} hours or more`, () => {
      const r = TIME_RULES.find((t) => t.rule === rule);
      assert.equal(r?.dilatation, dilatation);
      assert.equal(r?.hours, hours);
    });
  }
  test('C6: 3 hours for a nulliparous woman, 2 for a multiparous one', () => {
    const r = TIME_RULES.find((t) => t.rule === 'C6');
    assert.equal(r?.hoursNulliparous, 3);
    assert.equal(r?.hoursMultiparous, 2);
  });
});

describe('Scenario 13: the instruction is the Guide\'s', () => {
  test('word for word, without a full stop', () => {
    assert.equal(
      GUIDE_INSTRUCTION,
      'Alert the senior midwife or doctor and record the assessment and action taken',
    );
  });
});
