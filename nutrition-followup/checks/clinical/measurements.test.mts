// The values refused, rule M1 of the spec, through what its interface gives
// `src/clinical/measurements.ts`: measurementRefusal. The cases are the spec's scenario 8 and the
// edges of each range. Pure: no browser, no backend. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { measurementRefusal as refusal } from './module.mts';

describe('M1: weight 1.0 to 30.0 kg, at most one decimal', () => {
  test('scenario 8: 0.9 and 30.1 range; 7.15 precision; 1.0 and 30.0 accepted', () => {
    assert.equal(refusal('weight', 0.9), 'range');
    assert.equal(refusal('weight', 30.1), 'range');
    assert.equal(refusal('weight', 7.15), 'precision');
    assert.equal(refusal('weight', 1.0), null);
    assert.equal(refusal('weight', 30.0), null);
  });
  test('every weight of one decimal from 1.0 to 30.0 is accepted', () => {
    for (let w10 = 10; w10 <= 300; w10 += 1) assert.equal(refusal('weight', w10 / 10), null, String(w10 / 10));
  });
  test('typed as a user types them, read by parseFloat: 1.1, 2.3, 7.1, 29.9 accepted', () => {
    for (const t of ['1.1', '2.3', '7.1', '29.9']) assert.equal(refusal('weight', Number.parseFloat(t)), null, t);
  });
  test('two decimals inside the range: precision', () => {
    for (const w of [1.05, 7.01, 29.99]) assert.equal(refusal('weight', w), 'precision', String(w));
  });
  test('0 and a negative weight: range', () => {
    assert.equal(refusal('weight', 0), 'range');
    assert.equal(refusal('weight', -7.1), 'range');
  });
});

describe('M1: height or length 45.0 to 120.0 cm, at most one decimal', () => {
  test('scenario 8: 44.9 range; 45.0, 76.0 and 120.0 accepted; 120.1 range', () => {
    assert.equal(refusal('height', 44.9), 'range');
    assert.equal(refusal('height', 45.0), null);
    assert.equal(refusal('height', 76.0), null);
    assert.equal(refusal('height', 120.0), null);
    assert.equal(refusal('height', 120.1), 'range');
  });
  test('two decimals inside the range: precision', () => {
    assert.equal(refusal('height', 76.05), 'precision');
  });
  test('every height of one decimal from 45.0 to 120.0 is accepted', () => {
    for (let h10 = 450; h10 <= 1200; h10 += 1) assert.equal(refusal('height', h10 / 10), null, String(h10 / 10));
  });
});

describe('M1: MUAC 70 to 200 mm, whole', () => {
  test('scenario 8: 69 and 201 range; 70 and 200 accepted', () => {
    assert.equal(refusal('muac', 69), 'range');
    assert.equal(refusal('muac', 201), 'range');
    assert.equal(refusal('muac', 70), null);
    assert.equal(refusal('muac', 200), null);
  });
  test('a decimal inside the range: precision (MUAC is whole millimetres)', () => {
    assert.equal(refusal('muac', 108.5), 'precision');
    assert.equal(refusal('muac', 108.1), 'precision');
  });
  test('every whole MUAC from 70 to 200 is accepted', () => {
    for (let m = 70; m <= 200; m += 1) assert.equal(refusal('muac', m), null, String(m));
  });
});

describe('M1: RUTF sachets 0 to 100, whole', () => {
  test('scenario 8: 12.5 precision; 101 range', () => {
    assert.equal(refusal('sachets', 12.5), 'precision');
    assert.equal(refusal('sachets', 101), 'range');
  });
  test('0 and 100 accepted; -1 range', () => {
    assert.equal(refusal('sachets', 0), null);
    assert.equal(refusal('sachets', 100), null);
    assert.equal(refusal('sachets', 20), null);
    assert.equal(refusal('sachets', -1), 'range');
  });
});
