// Rules Q1, Q2 and Q3 of the spec through `src/clinical/quantity.ts`: toHundredths, formatQuantity and
// parseQuantity (scenario 21: every example of their rows, and more). Pure. Not proven by planted
// faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { quantityFns } from './module.mts';

const { toHundredths, formatQuantity, parseQuantity } = await quantityFns();

describe('toHundredths (Q1): to whole hundredths, a half away from zero, on the decimal digits', () => {
  const cases: [number | string, number][] = [
    // the row's examples
    [10.0, 1000],
    [2.5, 250],
    [0.125, 13],
    ['2.675', 268],
    [21, 2100],
    [-0.005, -1],
    // more
    ['10.0', 1000],
    ['21', 2100],
    [0, 0],
    [1.005, 101], // a binary float holds 1.00499…: worked on the digits, it is 101
    [2.675, 268], // the number's own text is "2.675"
    ['0.005', 1],
    ['0.004', 0],
    [0.015, 2],
    [-2.5, -250],
    [-0.015, -2],
    ['-2.675', -268],
    [10000, 1000000],
    [30.0, 3000],
    ['0.125', 13],
    [1.1, 110],
    [0.1, 10],
    [0.07, 7],
  ];
  for (const [value, want] of cases) test(`${JSON.stringify(value)} → ${String(want)}`, () => assert.equal(toHundredths(value), want));
  test('always an integer', () => {
    for (const v of [0.1, 0.2, 0.3, 1.15, 2.345, 99.995, '3.335']) assert.ok(Number.isInteger(toHundredths(v)), String(v));
  });
});

describe('formatQuantity (Q2): the shortest decimal text', () => {
  const cases: [number, string][] = [
    // the row's examples
    [1000, '10'],
    [250, '2.5'],
    [1234, '12.34'],
    [5, '0.05'],
    [0, '0'],
    [1000000, '10000'],
    // more
    [2100, '21'],
    [1100, '11'],
    [6000, '60'],
    [10, '0.1'],
    [1, '0.01'],
    [101, '1.01'],
    [110, '1.1'],
    [12345678, '123456.78'],
  ];
  for (const [h, want] of cases) test(`${String(h)} → "${want}"`, () => assert.equal(formatQuantity(h), want));
  test('Q2 of Q1 gives back the shortest text', () => {
    assert.equal(formatQuantity(toHundredths(1.0)), '1');
    assert.equal(formatQuantity(toHundredths('2.50')), '2.5');
  });
});

describe('parseQuantity (Q3)', () => {
  const ok: [string, number][] = [
    // the row's examples
    ['11', 1100],
    ['2.5', 250],
    ['0.25', 25],
    [' 11 ', 1100],
    ['011', 1100],
    // zero is accepted here (R1 refuses it)
    ['0', 0],
    ['0.00', 0],
    // more
    ['21', 2100],
    ['10', 1000],
    ['6', 600],
    ['2.50', 250],
    ['999999', 99999900],
    ['999999.99', 99999999],
    ['0.01', 1],
    ['11.01', 1101],
    ['\t12\n', 1200],
  ];
  for (const [text, hundredths] of ok)
    test(`${JSON.stringify(text)} → ${String(hundredths)}`, () => assert.deepEqual(parseQuantity(text), { ok: true, hundredths }));

  for (const text of ['', ' ', '   ', '\t'])
    test(`${JSON.stringify(text)} → required`, () => assert.deepEqual(parseQuantity(text), { ok: false, reason: 'required' }));

  const invalid = [
    // the row's examples
    'abc',
    '-1',
    '1e2',
    '11.005',
    '.5',
    '1,000',
    '11 Tablet',
    '1234567',
    // more
    '5.',
    '+1',
    '1.2.3',
    '1 000',
    '0x10',
    '١١', // digits of another script
    '1.234',
    '-0',
    'Infinity',
    'NaN',
  ];
  for (const text of invalid)
    test(`${JSON.stringify(text)} → invalid`, () => assert.deepEqual(parseQuantity(text), { ok: false, reason: 'invalid' }));
});
