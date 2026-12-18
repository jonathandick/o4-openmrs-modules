// The weight change, the average gain and the suggested ration, rules W1 to W3 of the spec,
// through what its interface gives `src/clinical/growth.ts`: weightChange, averageGain and
// suggestedSachets. The numbers are the spec's scenarios 9 and 10 and the mockups'. Pure: no
// browser, no backend, no clock. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { averageGain, ration, specText, suggestedSachets, weightChange } from './module.mts';

const isZero = (x: number | null): boolean => x === 0 || Object.is(x, -0);

describe('The rules table', () => {
  test('the spec has rules W1 to W3', () => {
    for (const r of ['W1', 'W2', 'W3']) assert.match(specText, new RegExp(`\\| ${r} \\|`), r);
  });
});

describe('W1: the weight change, kg to one decimal', () => {
  test('7.3 after 7.1 is +0.2, not a floating-point 0.19999', () => {
    assert.equal(weightChange(7.3, 7.1), 0.2);
  });
  test('the standard history and scenario 9: +0.3, +0.3, +0.2', () => {
    assert.equal(weightChange(7.6, 7.3), 0.3);
    assert.equal(weightChange(7.9, 7.6), 0.3);
    assert.equal(weightChange(8.1, 7.9), 0.2);
  });
  test('a loss is negative: 6.3 after 6.5 is -0.2; 6.5 after 6.6 is -0.1', () => {
    assert.equal(weightChange(6.3, 6.5), -0.2);
    assert.equal(weightChange(6.5, 6.6), -0.1);
  });
  test('an equal weight is no change', () => {
    assert.ok(isZero(weightChange(6.5, 6.5)), String(weightChange(6.5, 6.5)));
  });
  test('more than a kilogram: 10.6 after 8.0 is +2.6', () => {
    assert.equal(weightChange(10.6, 8.0), 2.6);
  });
  test('none with no previous measurement (the admission)', () => {
    assert.equal(weightChange(7.1, null), null);
  });
});

describe('W2: the average gain since admission, g/kg/day to one decimal', () => {
  test('scenario 9: 7.1 kg on 20 Nov 2026, 8.1 kg on 18 Dec 2026 (28 days): 5.0', () => {
    assert.equal(averageGain({ weightKg: 8.1, date: '2026-12-18', admissionKg: 7.1, admissionDate: '2026-11-20' }), 5.0);
  });
  test('scenario 10: 6.0 kg on 20 Nov, 6.6 kg on 11 Dec 2026 (21 days): 4.8', () => {
    assert.equal(averageGain({ weightKg: 6.6, date: '2026-12-11', admissionKg: 6.0, admissionDate: '2026-11-20' }), 4.8);
  });
  test('scenario 10: 6.4 kg on 21 Oct, 6.3 kg on 11 Nov 2026 (21 days): -0.7', () => {
    assert.equal(averageGain({ weightKg: 6.3, date: '2026-11-11', admissionKg: 6.4, admissionDate: '2026-10-21' }), -0.7);
  });
  test('mockup 4: 7.1 kg on 20 Nov, 7.9 kg on 11 Dec 2026: 5.4', () => {
    assert.equal(averageGain({ weightKg: 7.9, date: '2026-12-11', admissionKg: 7.1, admissionDate: '2026-11-20' }), 5.4);
  });
  test('mockup 8: 8.0 kg on 4 Sep, 10.6 kg on 18 Dec 2026 (105 days): 3.1', () => {
    assert.equal(averageGain({ weightKg: 10.6, date: '2026-12-18', admissionKg: 8.0, admissionDate: '2026-09-04' }), 3.1);
  });
  test('a half is rounded away from zero: +1.25 is 1.3, -1.25 is -1.3, +0.25 is 0.3, -0.25 is -0.3', () => {
    // 4.0 kg to 4.5 kg over 100 days: 500 g / 4 kg / 100 days = 1.25 exactly (every value exact in binary).
    assert.equal(averageGain({ weightKg: 4.5, date: '2027-02-28', admissionKg: 4.0, admissionDate: '2026-11-20' }), 1.3);
    assert.equal(averageGain({ weightKg: 3.5, date: '2027-02-28', admissionKg: 4.0, admissionDate: '2026-11-20' }), -1.3);
    // 5.0 kg to 5.5 kg over 400 days: 0.25 exactly.
    assert.equal(averageGain({ weightKg: 5.5, date: '2027-12-25', admissionKg: 5.0, admissionDate: '2026-11-20' }), 0.3);
    assert.equal(averageGain({ weightKg: 4.5, date: '2027-12-25', admissionKg: 5.0, admissionDate: '2026-11-20' }), -0.3);
  });
  test('the days are calendar days, across a month and a year end', () => {
    // 7.0 kg on 25 Dec 2026, 7.7 kg on 1 Jan 2027: 700 / 7 / 7 = 14.3 (7 days, not 6 or 8).
    assert.equal(averageGain({ weightKg: 7.7, date: '2027-01-01', admissionKg: 7.0, admissionDate: '2026-12-25' }), 14.3);
  });
  test('none at the admission (the dates equal)', () => {
    assert.equal(averageGain({ weightKg: 7.1, date: '2026-11-20', admissionKg: 7.1, admissionDate: '2026-11-20' }), null);
  });
});

describe('W3: the suggested ration, whole sachets', () => {
  const s = (weightKg: number, o: Partial<typeof ration> = {}) => suggestedSachets({ weightKg, ...ration, ...o });
  test('the spec defaults: 200 kcal/kg/day, 500 kcal a sachet, 7 days', () => {
    assert.deepEqual(ration, { kcalPerKgPerDay: 200, kcalPerSachet: 500, days: 7 });
  });
  test('scenario 10: 5.0 kg gives 14, 7.1 gives 20, 8.1 gives 23, 10.6 gives 30', () => {
    assert.equal(s(5.0), 14);
    assert.equal(s(7.1), 20);
    assert.equal(s(8.1), 23);
    assert.equal(s(10.6), 30);
  });
  test('scenario 10: with 150 kcal/kg/day, 5.0 kg gives 11', () => {
    assert.equal(s(5.0, { kcalPerKgPerDay: 150 }), 11);
  });
  test('an exact number of sachets is not rounded up: 2.5 gives 7, 7.5 gives 21, 10.0 gives 28, 12.5 gives 35', () => {
    assert.equal(s(2.5), 7);
    assert.equal(s(7.5), 21);
    assert.equal(s(10.0), 28);
    assert.equal(s(12.5), 35);
  });
  test('just over an exact number is rounded up: 5.1 gives 15 (14.28)', () => {
    assert.equal(s(5.1), 15);
  });
  test('the days and the sachet size are followed: 14 days at 5.0 kg gives 28; 92 g sachets of 545 kcal give 13', () => {
    assert.equal(s(5.0, { days: 14 }), 28);
    assert.equal(s(5.0, { kcalPerSachet: 545 }), 13); // 7000 / 545 = 12.84
  });
  test('for every weight 1.0 to 30.0 kg, the whole-number sum of the spec', () => {
    for (const kcal of [150, 200, 220]) {
      for (let w10 = 10; w10 <= 300; w10 += 1) {
        const want = Math.ceil((w10 * kcal * 7) / (10 * 500));
        assert.equal(s(w10 / 10, { kcalPerKgPerDay: kcal }), want, `${String(w10 / 10)} kg at ${String(kcal)}`);
      }
    }
  });
});
