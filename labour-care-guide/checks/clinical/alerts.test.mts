// Scenarios 10 and 11: for every row of the observations table, the value just inside the alert
// is an alert and the nearest value outside it is not; descent never alerts. Written from the
// spec's table ("Alert when"), through `isAlert(key, value)` of "The slice's interface".
// Planted faults 1 to 5 must turn this file red.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ALERT_TABLE, isAlert } from './module.mts';

type Case = { key: string; row: number; alert: (number | string)[]; plain: (number | string)[] };

// Numbers: each boundary of the spec's "Alert when", on both sides.
const numberRows: Case[] = [
  // 5. under 110, or 160 and over
  { row: 5, key: 'baselineFhr', alert: [109, 160, 0, 300], plain: [110, 159, 140] },
  // 11. under 60, or 120 and over
  { row: 11, key: 'pulse', alert: [59, 120], plain: [60, 119, 80] },
  // 12. under 80, or 140 and over
  { row: 12, key: 'systolicBp', alert: [79, 140], plain: [80, 139, 120] },
  // 13. 90 and over (no lower alert)
  { row: 13, key: 'diastolicBp', alert: [90, 110], plain: [89, 40, 0] },
  // 14. under 35.0, or 37.5 and over, one decimal
  { row: 14, key: 'temperature', alert: [34.9, 37.5, 38.0], plain: [35.0, 37.4, 36.9] },
  // 17. 2 or fewer, or more than 5
  { row: 17, key: 'contractionsPer10Min', alert: [2, 6, 0], plain: [3, 5, 4] },
  // 18. under 20, or over 60
  { row: 18, key: 'contractionDuration', alert: [19, 61], plain: [20, 60, 40] },
];

// Codes, written as in the spec's "Recorded as".
const codedRows: Case[] = [
  { row: 1, key: 'companion', alert: ['N'], plain: ['Y', 'D'] },
  { row: 2, key: 'painRelief', alert: ['N'], plain: ['Y', 'D'] },
  { row: 3, key: 'oralFluid', alert: ['N'], plain: ['Y', 'D'] },
  { row: 4, key: 'posture', alert: ['SP'], plain: ['MO'] },
  { row: 6, key: 'fhrDeceleration', alert: ['L'], plain: ['N', 'E', 'V'] },
  { row: 7, key: 'amnioticFluid', alert: ['M+++', 'B'], plain: ['I', 'C', 'M+', 'M++'] },
  { row: 8, key: 'fetalPosition', alert: ['P', 'T'], plain: ['A'] },
  { row: 9, key: 'caput', alert: ['+++'], plain: ['0', '+', '++'] },
  { row: 10, key: 'moulding', alert: ['+++'], plain: ['0', '+', '++'] },
  // Rows 15 and 16 as amendment 3 changes them: '+++ and over' goes, '+++' and '++++' alert, and
  // 'trace' is a plain value for row 16 too.
  { row: 15, key: 'urineProtein', alert: ['++', '+++', '++++'], plain: ['negative', 'trace', '+'] },
  { row: 16, key: 'urineAcetone', alert: ['++', '+++', '++++'], plain: ['negative', 'trace', '+'] },
];

describe('Scenario 10: each row of the table, at its alert', () => {
  for (const c of [...numberRows, ...codedRows]) {
    test(`row ${String(c.row)} (${c.key}): ${c.alert.join(', ')} alert; ${c.plain.join(', ')} do not`, () => {
      const line = ALERT_TABLE.find((l) => l.row === c.row);
      assert.equal(line?.key, c.key, `row ${String(c.row)} has the key ${c.key}`);
      for (const v of c.alert) assert.equal(isAlert(c.key, v), true, `${c.key} ${String(v)} must alert`);
      for (const v of c.plain) assert.equal(isAlert(c.key, v), false, `${c.key} ${String(v)} must not alert`);
    });
  }

  test('the coded rows offer exactly the spec\'s codes', () => {
    for (const c of codedRows) {
      const line = ALERT_TABLE.find((l) => l.row === c.row);
      assert.equal(line?.rule.kind, 'coded', `row ${String(c.row)} is coded`);
      if (line?.rule.kind !== 'coded') continue;
      assert.deepEqual(
        [...line.rule.values].sort(),
        [...c.alert, ...c.plain].sort(),
        `row ${String(c.row)}: the values of "Recorded as"`,
      );
      assert.deepEqual([...line.rule.alertValues].sort(), [...c.alert].sort(), `row ${String(c.row)}: the alert values`);
    }
  });

  test('a single cervix examination is never an alert by itself (rules C1 to C5 need a second)', () => {
    for (const v of [5, 6, 7, 8, 9, 10]) assert.equal(isAlert('cervix', v), false, `cervix ${String(v)}`);
  });
});

describe('Scenario 11: descent never alerts', () => {
  const descent = ['5/5', '4/5', '3/5', '2/5', '1/5', '0/5'];
  test('row 20 is "never", over every fifth from 5/5 to 0/5', () => {
    const line = ALERT_TABLE.find((l) => l.row === 20);
    assert.equal(line?.key, 'descent');
    assert.equal(line?.rule.kind, 'never');
    if (line?.rule.kind === 'never') assert.deepEqual([...line.rule.values].sort(), [...descent].sort());
  });
  for (const v of descent) {
    test(`descent ${v} is shown plain`, () => {
      assert.equal(isAlert('descent', v), false);
    });
  }
});
