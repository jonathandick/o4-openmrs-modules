// The worked-out rows and the clock: scenarios 9 (MAP), 11 (the fluid lines), 12 (urine per kg),
// 17 (another day's running balance) and rule T1 (clock-hour columns, the fluid day).
// Shapes the spec does not fix are read leniently (module.mts) and listed in ../README.md.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  asMs,
  asNumber,
  columnOf,
  fluidDayOf,
  fluidLines,
  linesAt,
  meanArterialPressure,
  outOfRange,
  showsNothing,
  t,
  urinePerKgPerHour,
  type FluidObservation,
  type Lines,
} from './module.mts';

describe('Scenario 9 and row 4: MAP is (systolic + 2 × diastolic) ÷ 3, rounded to the nearest whole number', () => {
  const cases: [number, number, number, boolean][] = [
    [86, 52, 63, true], // 63.33
    [91, 52, 65, false], // 65.00
    [104, 60, 75, false], // 74.67, rounded up
    [100, 50, 67, false], // 66.67
    [120, 80, 93, false], // 93.33
    [90, 51, 64, true], // 64.00
    [92, 51, 65, false], // 64.67, rounded up to 65: the rounded value is compared
  ];
  for (const [sys, dia, map, marked] of cases) {
    test(`${String(sys)}/${String(dia)} gives ${String(map)}, ${marked ? '' : 'not '}marked`, () => {
      assert.equal(asNumber(meanArterialPressure(sys, dia)), map);
      assert.equal(outOfRange('map', map) === true, marked);
    });
  }
});

describe('Scenario 12 and row 17: urine in mL/kg/h, shown rounded down to two decimals, compared before rounding', () => {
  const shown = (x: unknown): number => Math.floor((asNumber(x) ?? Number.NaN) * 100 + 1e-9) / 100;
  const cases: [number, number, number, boolean][] = [
    [30, 80, 0.37, true], // 0.375
    [40, 80, 0.5, false],
    [39, 80, 0.48, true], // 0.4875: rounded down, not to the nearest
    [40, 80.5, 0.49, true], // 0.4969: to the nearest would show 0.50
    [0, 80, 0, true],
    [100, 50, 2, false],
  ];
  for (const [urine, weight, value, marked] of cases) {
    test(`${String(urine)} mL with ${String(weight)} kg shows ${value.toFixed(2)}, ${marked ? '' : 'not '}marked`, () => {
      const got = urinePerKgPerHour(urine, weight);
      assert.equal(shown(got), value);
      const raw = urine / weight;
      assert.ok(Math.abs((asNumber(got) ?? Number.NaN) - raw) < 0.01, `${String(got)} is ${String(raw)} or it rounded down`);
      assert.equal(outOfRange('urinePerKg', raw) === true, marked);
    });
  }
  test('with no weight it is not worked out', () => {
    for (const weight of [undefined, null]) {
      const got = urinePerKgPerHour(30, weight);
      assert.ok(got === null || got === undefined || Number.isNaN(got), `weight ${String(weight)} gives ${String(got)}`);
    }
  });
});

describe('Rule T1: columns are clock hours, a fluid day is 24 of them from fluidDayStartsAt', () => {
  test('columnOf gives the start of the clock hour, in local time', () => {
    assert.equal(asMs(columnOf(t('2026-03-10 09:40'))), t('2026-03-10 09:00'));
    assert.equal(asMs(columnOf(t('2026-03-10 09:00'))), t('2026-03-10 09:00'));
    assert.equal(asMs(columnOf(t('2026-03-10 09:59') + 59_000)), t('2026-03-10 09:00'));
    assert.equal(asMs(columnOf(t('2026-03-11 00:10'))), t('2026-03-11 00:00'));
  });
  test('scenario 6: 09:40 is in the 09:00 column, not the 10:00 one', () => {
    assert.notEqual(asMs(columnOf(t('2026-03-10 09:40'))), t('2026-03-10 10:00'));
  });
  test('fluidDayOf: 06:59 with the day starting 07:00 belongs to the day before', () => {
    assert.equal(asMs(fluidDayOf(t('2026-03-11 06:59'), '07:00')), t('2026-03-10 07:00'));
    assert.equal(asMs(fluidDayOf(t('2026-03-11 07:00'), '07:00')), t('2026-03-11 07:00'));
    assert.equal(asMs(fluidDayOf(t('2026-03-10 23:30'), '07:00')), t('2026-03-10 07:00'));
  });
  test('fluidDayOf follows the site\'s start: 08:00 (AMPATH) and 00:00 (KenyaEMR)', () => {
    assert.equal(asMs(fluidDayOf(t('2026-03-11 07:30'), '08:00')), t('2026-03-10 08:00'));
    assert.equal(asMs(fluidDayOf(t('2026-03-11 07:30'), '00:00')), t('2026-03-11 00:00'));
    assert.equal(asMs(fluidDayOf(t('2026-03-10 23:59'), '00:00')), t('2026-03-10 00:00'));
  });
});

// Scenario 11's entries, the day starting 07:00 on 10 March.
const obs = (local: string, values: Record<string, number>): FluidObservation[] =>
  Object.entries(values).map(([key, value]) => ({ key, value, time: t(local) }));
const scenario11: FluidObservation[] = [
  ...obs('2026-03-10 08:20', { fluidInIntravenous: 125, fluidInOther: 50, urineOutput: 25, fluidOutOther: 50 }),
  ...obs('2026-03-10 09:30', { fluidInIntravenous: 125, urineOutput: 30 }),
  ...obs('2026-03-11 06:50', { fluidInIntravenous: 100 }),
  ...obs('2026-03-11 07:10', { fluidInIntravenous: 50, urineOutput: 20 }),
];
const day1 = t('2026-03-10 07:00');
const day2 = t('2026-03-11 07:00');

function expectLines(l: Lines | undefined, inH: number, outH: number, balance: number, running: number): void {
  assert.ok(l, 'the column has its lines');
  assert.deepEqual(
    [asNumber(l.inThisHour), asNumber(l.outThisHour), asNumber(l.balanceThisHour), asNumber(l.runningBalance)],
    [inH, outH, balance, running],
    'in, out, balance, running',
  );
}

describe('Scenario 11: the fluid lines (rows 18 to 21)', () => {
  const lines = (): unknown => fluidLines(scenario11, day1);

  test('08:00: in 175, out 75, balance +100, running +100', () => {
    expectLines(linesAt(lines(), t('2026-03-10 08:00')), 175, 75, 100, 100);
  });
  test('09:00: in 125, out 30, balance +95, running +195', () => {
    expectLines(linesAt(lines(), t('2026-03-10 09:00')), 125, 30, 95, 195);
  });
  test('an entry at 06:50 the next morning counts in the first day; an hour with only an "in" still counts', () => {
    expectLines(linesAt(lines(), t('2026-03-11 06:00')), 100, 0, 100, 295);
  });
  test('a column with no fluid entry shows nothing', () => {
    assert.ok(showsNothing(linesAt(lines(), t('2026-03-10 07:00'))), '07:00');
    assert.ok(showsNothing(linesAt(lines(), t('2026-03-10 10:00'))), '10:00');
    assert.ok(showsNothing(linesAt(lines(), t('2026-03-11 05:00'))), '05:00 the next morning');
  });
  test('the entry at 07:10 the next morning is not in the first day', () => {
    assert.ok(showsNothing(linesAt(lines(), t('2026-03-11 07:00'))));
  });
  test('at 07:10 the next day starts its running balance at its own balance (+30)', () => {
    expectLines(linesAt(fluidLines(scenario11, day2), t('2026-03-11 07:00')), 50, 20, 30, 30);
  });
});

describe('Scenario 17 and rule T2: another day, and several values in one column', () => {
  test("the earlier day's running balance starts from that day's first entry, whatever came after", () => {
    const later = [...scenario11, ...obs('2026-03-11 09:00', { urineOutput: 500 })];
    expectLines(linesAt(fluidLines(later, day1), t('2026-03-10 08:00')), 175, 75, 100, 100);
    expectLines(linesAt(fluidLines(later, day2), t('2026-03-11 09:00')), 0, 500, -500, -470);
  });
  test('volumes in one column are summed: 20 at 11:05 and 20 at 11:45 are out 40', () => {
    const two = [...obs('2026-03-10 11:05', { urineOutput: 20 }), ...obs('2026-03-10 11:45', { urineOutput: 20 })];
    expectLines(linesAt(fluidLines(two, day1), t('2026-03-10 11:00')), 0, 40, -40, -40);
  });
  test('rows that are not volumes are not counted', () => {
    const mixed = [...obs('2026-03-10 08:20', { heartRate: 104, fluidInIntravenous: 125, fio2: 40 })];
    expectLines(linesAt(fluidLines(mixed, day1), t('2026-03-10 08:00')), 125, 0, 125, 125);
  });
});
