// Rules V1 and V2 of the spec through `src/clinical/payer.ts`: readPayer and payerToSave (scenario
// 23's payer half). Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { AT, SETTINGS, payerFns, withSettings, type Attribute } from './module.mts';

const { readPayer, payerToSave } = await payerFns();

const method = (value: string): Attribute => ({ attributeTypeUuid: AT.paymentMethod, value });
const scheme = (value: string): Attribute => ({ attributeTypeUuid: AT.insuranceScheme, value });
const policy = (value: string): Attribute => ({ attributeTypeUuid: AT.policyNumber, value });
const other: Attribute = { attributeTypeUuid: 'some-other-attribute-type', value: 'Insurance' };

describe('readPayer (V1)', () => {
  test('no attribute: notSet, all null', () =>
    assert.deepEqual(readPayer([], SETTINGS), { kind: 'notSet', method: null, scheme: null, memberNumber: null }));
  test('other attributes but no payment method: notSet', () => {
    const p = readPayer([other, scheme('Mock Health Scheme A')], SETTINGS);
    assert.equal(p.kind, 'notSet');
    assert.equal(p.method, null);
  });
  test('"Insurance" with its scheme and policy number', () =>
    assert.deepEqual(readPayer([method('Insurance'), scheme('Mock Health Scheme A'), policy('MOCK-M-0102')], SETTINGS), {
      kind: 'insurance',
      method: 'Insurance',
      scheme: 'Mock Health Scheme A',
      memberNumber: 'MOCK-M-0102',
    }));
  test('" insurance " (letter case and spaces at both ends ignored): insurance', () => assert.equal(readPayer([method(' insurance ')], SETTINGS).kind, 'insurance'));
  test('"INSURANCE": insurance', () => assert.equal(readPayer([method('INSURANCE')], SETTINGS).kind, 'insurance'));
  test('insurance with no scheme or policy number: those null', () =>
    assert.deepEqual(readPayer([method('Insurance')], SETTINGS), { kind: 'insurance', method: 'Insurance', scheme: null, memberNumber: null }));
  test('"Cash": cash', () => assert.deepEqual(readPayer([method('Cash')], SETTINGS), { kind: 'cash', method: 'Cash', scheme: null, memberNumber: null }));
  test('"Mobile money": cash, method as written', () => {
    const p = readPayer([method('Mobile money')], SETTINGS);
    assert.equal(p.kind, 'cash');
    assert.equal(p.method, 'Mobile money');
  });
  test('"Insurance cover" (not equal): cash', () => assert.equal(readPayer([method('Insurance cover')], SETTINGS).kind, 'cash'));
  test('a cash payer keeps a scheme and policy number as read', () =>
    assert.deepEqual(readPayer([policy('MOCK-M-0999'), method('Cash'), scheme('Mock Community Scheme')], SETTINGS), {
      kind: 'cash',
      method: 'Cash',
      scheme: 'Mock Community Scheme',
      memberNumber: 'MOCK-M-0999',
    }));
  test("another attribute type holding \"Insurance\" is not the payment method", () => assert.equal(readPayer([other, method('Cash')], SETTINGS).kind, 'cash'));
  test('the settings are read: attribute types and the insurance value', () => {
    const s = withSettings({
      payerAttributeTypes: { paymentMethod: 'pm-2', insuranceScheme: 'is-2', policyNumber: 'pn-2' },
      payerValues: { cash: 'Self pay', insurance: 'Scheme cover' },
    });
    assert.deepEqual(
      readPayer(
        [
          { attributeTypeUuid: 'pm-2', value: 'scheme cover' },
          { attributeTypeUuid: 'is-2', value: 'Mock Health Scheme B' },
          { attributeTypeUuid: 'pn-2', value: 'MOCK-M-0200' },
        ],
        s,
      ),
      { kind: 'insurance', method: 'scheme cover', scheme: 'Mock Health Scheme B', memberNumber: 'MOCK-M-0200' },
    );
    assert.equal(readPayer([method('Insurance')], s).kind, 'notSet');
    assert.equal(readPayer([{ attributeTypeUuid: 'pm-2', value: 'Insurance' }], s).kind, 'cash');
  });
});

describe('payerToSave (V2)', () => {
  test('cash: the payment method only', () =>
    assert.deepEqual(payerToSave({ payerKind: 'cash', scheme: '', memberNumber: '' }, SETTINGS), [{ attributeTypeUuid: AT.paymentMethod, value: 'Cash' }]));
  test('cash with a scheme and member number left over: still the payment method only', () =>
    assert.deepEqual(payerToSave({ payerKind: 'cash', scheme: 'Mock Health Scheme A', memberNumber: 'MOCK-M-0102' }, SETTINGS), [
      { attributeTypeUuid: AT.paymentMethod, value: 'Cash' },
    ]));
  test('insurance: payment method, scheme, policy number, in that order', () =>
    assert.deepEqual(payerToSave({ payerKind: 'insurance', scheme: 'Mock Health Scheme A', memberNumber: 'MOCK-M-0102' }, SETTINGS), [
      { attributeTypeUuid: AT.paymentMethod, value: 'Insurance' },
      { attributeTypeUuid: AT.insuranceScheme, value: 'Mock Health Scheme A' },
      { attributeTypeUuid: AT.policyNumber, value: 'MOCK-M-0102' },
    ]));
  test('the member number and scheme are kept trimmed', () =>
    assert.deepEqual(payerToSave({ payerKind: 'insurance', scheme: ' Mock Health Scheme B ', memberNumber: '  MOCK-M-0300 ' }, SETTINGS), [
      { attributeTypeUuid: AT.paymentMethod, value: 'Insurance' },
      { attributeTypeUuid: AT.insuranceScheme, value: 'Mock Health Scheme B' },
      { attributeTypeUuid: AT.policyNumber, value: 'MOCK-M-0300' },
    ]));
  test('the settings are read', () => {
    const s = withSettings({
      payerAttributeTypes: { paymentMethod: 'pm-2', insuranceScheme: 'is-2', policyNumber: 'pn-2' },
      payerValues: { cash: 'Self pay', insurance: 'Scheme cover' },
    });
    assert.deepEqual(payerToSave({ payerKind: 'cash', scheme: '', memberNumber: '' }, s), [{ attributeTypeUuid: 'pm-2', value: 'Self pay' }]);
    assert.deepEqual(payerToSave({ payerKind: 'insurance', scheme: 'Mock Health Scheme A', memberNumber: 'M-1' }, s), [
      { attributeTypeUuid: 'pm-2', value: 'Scheme cover' },
      { attributeTypeUuid: 'is-2', value: 'Mock Health Scheme A' },
      { attributeTypeUuid: 'pn-2', value: 'M-1' },
    ]);
  });
  test('V1 reads back what V2 writes', () => {
    const a = payerToSave({ payerKind: 'insurance', scheme: 'Mock Health Scheme A', memberNumber: 'MOCK-M-0102' }, SETTINGS);
    assert.deepEqual(readPayer(a, SETTINGS), { kind: 'insurance', method: 'Insurance', scheme: 'Mock Health Scheme A', memberNumber: 'MOCK-M-0102' });
    assert.equal(readPayer(payerToSave({ payerKind: 'cash', scheme: '', memberNumber: '' }, SETTINGS), SETTINGS).kind, 'cash');
  });
});
