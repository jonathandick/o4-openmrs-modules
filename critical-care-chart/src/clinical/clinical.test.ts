import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { admissionOf, closedReason } from './admission.ts';
import { codeOfAnswer, CODED_ROWS } from './answers.ts';
import { readNumber, refuseStart, refuseTime } from './entry.ts';
import { outOfRange, ROWS_TABLE } from './rows-table.ts';
import { columnOf, dayColumns, fluidDayOf, shiftDay } from './time.ts';
import { fluidLines, meanArterialPressure, signed, urinePerKgPerHour } from './worked-out.ts';

const at = (text: string) => new Date(text).getTime();

describe('the rows table', () => {
  it('has the 21 rows in order', () => {
    assert.deepEqual(ROWS_TABLE.map((r) => r.row), Array.from({ length: 21 }, (_, i) => i + 1));
  });
  const cases: [string, [number | string, boolean][]][] = [
    ['heartRate', [[50, true], [51, false], [90, false], [91, true]]],
    ['systolicBp', [[110, true], [111, false], [219, false], [220, true]]],
    ['respiratoryRate', [[11, true], [12, false], [20, false], [21, true]]],
    ['spo2', [[95, true], [96, false]]],
    ['temperature', [[36.0, true], [36.1, false], [38.0, false], [38.1, true]]],
    ['consciousness', [['A', false], ['V', true], ['P', true], ['U', true]]],
    ['map', [[64, true], [65, false]]],
    ['urinePerKg', [[0.49, true], [0.5, false]]],
  ];
  for (const [key, values] of cases) {
    it(`edges of ${key}`, () => {
      for (const [value, expected] of values) assert.equal(outOfRange(key, value), expected, `${key} ${String(value)}`);
    });
  }
  it('never marks the rows that are never out of range', () => {
    for (const key of ['diastolicBp', 'fio2', 'oxygenFlow', 'peep', 'respiratorySupport', 'fluidInIntravenous', 'fluidInOther', 'fluidOutOther', 'urineOutput', 'inThisHour', 'balanceThisHour', 'runningBalance']) {
      for (const value of [0, 35, 120, 5000, 'IMV', 'V']) assert.equal(outOfRange(key, value), false, key);
    }
  });
  it('does not mark a word in a number row, or a number in a code row', () => {
    assert.equal(outOfRange('heartRate', 'abc'), false);
    assert.equal(outOfRange('consciousness', 'Oliguria'), false);
    assert.equal(outOfRange('heartRate', Number.NaN), false);
  });
  it('prints "none" for never', () => {
    assert.equal(ROWS_TABLE.find((r) => r.key === 'peep')?.printed, 'none');
    assert.equal(ROWS_TABLE.find((r) => r.key === 'heartRate')?.printed, '≤50, ≥91');
  });
});

describe('MAP and urine per kg', () => {
  it('works out MAP', () => {
    assert.equal(meanArterialPressure(86, 52), 63);
    assert.equal(meanArterialPressure(91, 52), 65);
    assert.equal(meanArterialPressure(104, 60), 75);
  });
  it('works out urine per kg, rounded down for display and compared before rounding', () => {
    assert.equal(urinePerKgPerHour(30, 80)?.text, '0.37');
    assert.equal(outOfRange('urinePerKg', urinePerKgPerHour(30, 80)?.exact ?? 9), true);
    assert.equal(urinePerKgPerHour(40, 80)?.text, '0.50');
    assert.equal(outOfRange('urinePerKg', urinePerKgPerHour(40, 80)?.exact ?? 0), false);
    // 39.9 mL is 0.49875: shown 0.49, and it is under 0.5.
    assert.equal(urinePerKgPerHour(39.9, 80)?.text, '0.49');
  });
  it('is not worked out with no weight', () => {
    assert.equal(urinePerKgPerHour(30, undefined), undefined);
    assert.equal(urinePerKgPerHour(30, 0), undefined);
  });
});

describe('clock hours and fluid days', () => {
  it('puts a time in its clock hour', () => {
    assert.equal(columnOf(at('2026-12-18T09:40')), '2026-12-18T09:00');
  });
  it('06:59 belongs to the day before, 07:00 to the day', () => {
    assert.equal(fluidDayOf(at('2026-12-19T06:59'), '07:00'), '2026-12-18T07:00');
    assert.equal(fluidDayOf(at('2026-12-19T07:00'), '07:00'), '2026-12-19T07:00');
    assert.equal(fluidDayOf(at('2026-12-18T07:10'), '07:00'), '2026-12-18T07:00');
  });
  it('has 24 columns from the start, and moves by days', () => {
    const columns = dayColumns('2026-12-18T07:00');
    assert.equal(columns.length, 24);
    assert.equal(columns[0], '2026-12-18T07:00');
    assert.equal(columns[23], '2026-12-19T06:00');
    assert.equal(shiftDay('2026-12-18T07:00', -1), '2026-12-17T07:00');
  });
});

describe('the fluid lines (scenario 11)', () => {
  const obs = [
    { key: 'fluidInIntravenous', value: 125, time: at('2026-12-18T08:20') },
    { key: 'fluidInOther', value: 50, time: at('2026-12-18T08:20') },
    { key: 'urineOutput', value: 25, time: at('2026-12-18T08:20') },
    { key: 'fluidOutOther', value: 50, time: at('2026-12-18T08:20') },
    { key: 'fluidInIntravenous', value: 125, time: at('2026-12-18T09:30') },
    { key: 'urineOutput', value: 30, time: at('2026-12-18T09:30') },
  ];
  it('sums an hour, and runs the balance', () => {
    const lines = fluidLines(obs, '2026-12-18T07:00');
    const eight = lines.get('2026-12-18T08:00');
    const nine = lines.get('2026-12-18T09:00');
    assert.deepEqual(
      [eight?.inThisHour, eight?.outThisHour, eight?.balanceThisHour, eight?.runningBalance],
      [175, 75, 100, 100],
    );
    assert.deepEqual(
      [nine?.inThisHour, nine?.outThisHour, nine?.balanceThisHour, nine?.runningBalance],
      [125, 30, 95, 195],
    );
    assert.equal(lines.size, 2);
  });
  it('06:50 next morning is in the first day; 07:10 starts the next day from its own balance', () => {
    const more = [
      ...obs,
      { key: 'fluidInIntravenous', value: 10, time: at('2026-12-19T06:50') },
      { key: 'fluidInIntravenous', value: 40, time: at('2026-12-19T07:10') },
    ];
    assert.equal(fluidLines(more, '2026-12-18T07:00').get('2026-12-19T06:00')?.runningBalance, 205);
    assert.equal(fluidLines(more, '2026-12-19T07:00').get('2026-12-19T07:00')?.runningBalance, 40);
  });
  it('counts an hour with only an out', () => {
    const lines = fluidLines([{ key: 'urineOutput', value: 20, time: at('2026-12-18T10:05') }], '2026-12-18T07:00');
    assert.equal(lines.get('2026-12-18T10:00')?.balanceThisHour, -20);
  });
  it('sums urine in one column for row 17 (20 at 11:05, 20 at 11:45)', () => {
    const lines = fluidLines(
      [
        { key: 'urineOutput', value: 20, time: at('2026-12-18T11:05') },
        { key: 'urineOutput', value: 20, time: at('2026-12-18T11:45') },
      ],
      '2026-12-18T07:00',
    );
    const urine = lines.get('2026-12-18T11:00')?.urine;
    assert.equal(urine, 40);
    assert.equal(urinePerKgPerHour(urine ?? 0, 80)?.text, '0.50');
  });
  it('writes signs', () => {
    assert.equal(signed(100), '+100');
    assert.equal(signed(-55), '-55');
    assert.equal(signed(0), '0');
  });
});

describe('what is typed', () => {
  it('leaves an empty field empty', () => {
    assert.deepEqual(readNumber('heartRate', ' '), { empty: true });
  });
  it('refuses a word, and a decimal where whole is needed', () => {
    assert.equal('refused' in readNumber('heartRate', 'abc') && (readNumber('heartRate', 'abc') as { refused: string }).refused, 'notANumber');
    assert.equal((readNumber('fio2', '0.4') as { refused: string }).refused, 'notWhole');
  });
  it('refuses outside the narrower limits, and says whose', () => {
    const dictionary = { lowAbsolute: 0, hiAbsolute: 100, allowDecimal: false };
    const high = readNumber('fio2', '120', dictionary) as { refused: string; dictionary: boolean; max: number };
    assert.equal(high.refused, 'outOfRange');
    assert.equal(high.dictionary, true);
    assert.equal(high.max, 100);
    const decimal = readNumber('fio2', '0.4', dictionary) as { refused: string; dictionary: boolean };
    assert.equal(decimal.dictionary, true);
    const low = readNumber('fio2', '10', dictionary) as { refused: string; dictionary: boolean };
    assert.equal(low.refused, 'outOfRange');
    assert.equal(low.dictionary, false);
    // the dictionary's limit is narrower than the module's
    const narrow = readNumber('heartRate', '250', { lowAbsolute: 0, hiAbsolute: 230 }) as { dictionary: boolean };
    assert.equal(narrow.dictionary, true);
  });
  it('accepts alarming values: heart rate 35, SpO2 70', () => {
    assert.deepEqual(readNumber('heartRate', '35'), { value: 35 });
    assert.deepEqual(readNumber('spo2', '70'), { value: 70 });
  });
  it('takes one decimal for temperature, not two', () => {
    assert.deepEqual(readNumber('temperature', '36.9'), { value: 36.9 });
    assert.equal('refused' in readNumber('temperature', '36.95'), true);
    assert.equal('refused' in readNumber('temperature', '46'), true);
  });
  it('refuses a time in the future and before the start', () => {
    assert.equal(refuseTime(2000, 1000, 0), 'inTheFuture');
    assert.equal(refuseTime(500, 1000, 600), 'beforeStart');
    assert.equal(refuseTime(700, 1000, 600), undefined);
    assert.equal(refuseTime(undefined, 1000, 600), 'missing');
    assert.equal(refuseStart(100, 1000, 200), 'beforeStart');
  });
});

describe('admission (rules A1, A2)', () => {
  const types = { admission: 'ADM', discharge: 'DIS' };
  it('is not admitted without an admission', () => {
    assert.equal(admissionOf([], types).admitted, false);
  });
  it('is admitted with an admission and no later discharge', () => {
    const a = admissionOf([{ type: 'ADM', time: 10, voided: false }], types);
    assert.equal(a.admitted, true);
    assert.equal(a.admittedAt, 10);
  });
  it('a discharge after the latest admission ends it; an earlier one does not', () => {
    const base = [
      { type: 'ADM', time: 10, voided: false },
      { type: 'DIS', time: 20, voided: false },
    ];
    assert.equal(admissionOf(base, types).dischargedAt, 20);
    assert.equal(admissionOf([...base, { type: 'ADM', time: 30, voided: false }], types).admitted, true);
    assert.equal(admissionOf([...base, { type: 'DIS', time: 15, voided: true }], types).dischargedAt, 20);
  });
  it('ignores a voided discharge', () => {
    const a = admissionOf([{ type: 'ADM', time: 10, voided: false }, { type: 'DIS', time: 20, voided: true }], types);
    assert.equal(a.admitted, true);
  });
  it('is closed after a discharge or when the visit ended', () => {
    const open = admissionOf([{ type: 'ADM', time: 10, voided: false }], types);
    assert.equal(closedReason(open, false), undefined);
    assert.equal(closedReason(open, true), 'visitEnded');
    assert.equal(closedReason(admissionOf([{ type: 'ADM', time: 10, voided: false }, { type: 'DIS', time: 20, voided: false }], types), false), 'discharged');
  });
});

describe('coded answers (rule D1, D2)', () => {
  it('every code has one answer setting and no two share one', () => {
    for (const row of CODED_ROWS) {
      assert.equal(new Set(row.answers.map(([c]) => c)).size, row.answers.length);
      assert.equal(new Set(row.answers.map(([, s]) => s)).size, row.answers.length);
    }
    assert.equal(CODED_ROWS[0]?.answers.length, 7);
    assert.equal(CODED_ROWS[1]?.answers.length, 4);
  });
  it('turns an answer back into its code, and an unknown one into nothing', () => {
    const concepts = { consciousnessVoice: 'v-id', consciousnessAlert: 'a-id' };
    assert.equal(codeOfAnswer('consciousness', 'v-id', concepts), 'V');
    assert.equal(codeOfAnswer('consciousness', 'oliguria-id', concepts), undefined);
    assert.equal(codeOfAnswer('consciousness', '', { consciousnessVoice: '' }), undefined);
  });
});
