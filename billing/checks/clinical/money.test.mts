// Rules M1 to M4 of the spec through `src/clinical/money.ts`: toMinor, toDecimalString, formatMoney
// and parseAmount (scenario 20). Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { moneyFns } from './module.mts';

const { toMinor, toDecimalString, formatMoney, parseAmount } = await moneyFns();

describe('toMinor (M1: to whole minor units, a half away from zero, on the decimal digits)', () => {
  const cases: [number | string, number][] = [
    [0.125, 13],
    [2.675, 268],
    ['0.135', 14],
    [1166.68, 116668],
    [500, 50000],
    [-0.005, -1],
  ];
  for (const [v, want] of cases) test(`the spec's example: ${JSON.stringify(v)} → ${String(want)}`, () => assert.equal(toMinor(v), want));
  test('numbers a binary float would round the wrong way: 1.005 → 101, 1.255 → 126, 333.335 → 33334, 8.675 → 868', () => {
    assert.equal(toMinor(1.005), 101);
    assert.equal(toMinor(1.255), 126);
    assert.equal(toMinor(333.335), 33334);
    assert.equal(toMinor(8.675), 868);
  });
  test('a half away from zero below 0: -2.675 → -268, -0.125 → -13', () => {
    assert.equal(toMinor(-2.675), -268);
    assert.equal(toMinor(-0.125), -13);
  });
  test('below the half: 0.124 → 12, 2.674 → 267, -0.004 → 0', () => {
    assert.equal(toMinor(0.124), 12);
    assert.equal(toMinor(2.674), 267);
    assert.equal(Math.abs(toMinor(-0.004)), 0);
  });
  test('whole and two-digit amounts, as numbers and as text', () => {
    assert.equal(toMinor(0), 0);
    assert.equal(toMinor(1150.5), 115050);
    assert.equal(toMinor('1150.50'), 115050);
    assert.equal(toMinor('500'), 50000);
    assert.equal(toMinor(150.5), 15050);
    assert.equal(toMinor(1234567.89), 123456789);
    assert.equal(toMinor(0.3), 30);
  });
  test('the result is a whole number (a JavaScript integer)', () => {
    for (const v of [0.125, 2.675, 1166.68, 333.335, 0.1, 0.7]) assert.ok(Number.isInteger(toMinor(v)), String(v));
  });
});

describe('toDecimalString (M2: two digits after the point, no separators)', () => {
  const cases: [number, string][] = [
    [115050, '1150.50'],
    [5, '0.05'],
    [0, '0.00'],
    [100, '1.00'],
    [75050, '750.50'],
    [123456789, '1234567.89'],
    [99, '0.99'],
  ];
  for (const [v, want] of cases) test(`${String(v)} → "${want}"`, () => assert.equal(toDecimalString(v), want));
  test('M1 turns it back', () => {
    for (const v of [0, 5, 99, 100, 15050, 115050, 123456789]) assert.equal(toMinor(toDecimalString(v)), v);
  });
});

describe('formatMoney (M3: the currency, a space, commas every three digits, two after the point)', () => {
  const cases: [number, string, string][] = [
    [115050, 'KES', 'KES 1,150.50'],
    [0, 'KES', 'KES 0.00'],
    [-5000, 'KES', '-KES 50.00'],
    [123456789, 'KES', 'KES 1,234,567.89'],
    [5, 'KES', 'KES 0.05'],
    [99999, 'KES', 'KES 999.99'],
    [100000, 'KES', 'KES 1,000.00'],
    [75050, 'KES', 'KES 750.50'],
    [-123456789, 'KES', '-KES 1,234,567.89'],
  ];
  for (const [v, cur, want] of cases) test(`${String(v)}, "${cur}" → "${want}"`, () => assert.equal(formatMoney(v, cur), want));
  test('the currency is the one handed in', () => assert.equal(formatMoney(115050, 'XYZ'), 'XYZ 1,150.50'));
});

describe('parseAmount (M4: a typed amount)', () => {
  const accepted: [string, number][] = [
    ['750.50', 75050],
    ['750.5', 75050],
    ['1,150.50', 115050],
    [' 750 ', 75000],
    ['0', 0],
    ['0.00', 0],
    ['1 150.50', 115050],
    ['999999999', 99999999900],
    ['999999999.99', 99999999999],
    ['007', 700],
    ['1,000', 100000],
  ];
  for (const [text, minor] of accepted) test(`"${text}" accepted: ${String(minor)}`, () => assert.deepEqual(parseAmount(text), { ok: true, minor }));
  const invalid = ['750.505', '7.5e2', '-10', 'KES 750', '750,50.1.', '.', '1234567890', 'abc', '750.', '.50', '+10', '1.2.3', '0x10'];
  for (const text of invalid) test(`"${text}" invalid`, () => assert.deepEqual(parseAmount(text), { ok: false, reason: 'invalid' }));
  for (const text of ['', '   ', ' , ']) test(`${JSON.stringify(text)} required`, () => assert.deepEqual(parseAmount(text), { ok: false, reason: 'required' }));
});
