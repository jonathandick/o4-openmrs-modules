// Rules P1 to P3 of the spec through `src/clinical/price.ts`: unitPrice, priceList and
// paymentModesOffered (scenario 22). Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  BANK_ONLY,
  DISABLED,
  INSURANCE_ONLY,
  MODE,
  MODES,
  NO_PRICE,
  SERVICES,
  SETTINGS,
  SVC,
  price,
  priceFns,
  service,
  uuids,
  withSettings,
  type Mode,
  type PayerKind,
} from './module.mts';

const { unitPrice, priceList, paymentModesOffered } = await priceFns();

const PAYERS: PayerKind[] = ['cash', 'insurance', 'notSet'];

describe('unitPrice (P1)', () => {
  const both = service('svc-both', 'Both prices', [price(50000, MODE.cash, 'p-cash'), price(80000, MODE.insurance, 'p-ins')]);
  test('Cash 50000 and Insurance 80000: cash → 50000 cash', () =>
    assert.deepEqual(unitPrice(both, 'cash', SETTINGS), { amount: 50000, priceUuid: 'p-cash', priceName: 'Cash price', basis: 'cash' }));
  test('Cash 50000 and Insurance 80000: insurance → 80000 insurance', () =>
    assert.deepEqual(unitPrice(both, 'insurance', SETTINGS), { amount: 80000, priceUuid: 'p-ins', priceName: 'Insurance price', basis: 'insurance' }));
  test('Cash 50000 and Insurance 80000: notSet → null', () => assert.equal(unitPrice(both, 'notSet', SETTINGS), null));
  test('Cash 65000 only: insurance → 65000 cash; cash → 65000 cash; notSet → null', () => {
    assert.deepEqual(unitPrice(SVC.fbc, 'insurance', SETTINGS), { amount: 65000, priceUuid: 'svc-fbc-cash', priceName: 'Cash price', basis: 'cash' });
    assert.deepEqual(unitPrice(SVC.fbc, 'cash', SETTINGS), { amount: 65000, priceUuid: 'svc-fbc-cash', priceName: 'Cash price', basis: 'cash' });
    assert.equal(unitPrice(SVC.fbc, 'notSet', SETTINGS), null);
  });
  test('neither (only a Bank transfer price): null for every payer', () => {
    for (const k of PAYERS) assert.equal(unitPrice(BANK_ONLY, k, SETTINGS), null, k);
  });
  test('no price at all: null for every payer', () => {
    for (const k of PAYERS) assert.equal(unitPrice(NO_PRICE, k, SETTINGS), null, k);
  });
  test('insurance price only: insurance → insurance; cash → null', () => {
    assert.equal(unitPrice(INSURANCE_ONLY, 'insurance', SETTINGS)?.basis, 'insurance');
    assert.equal(unitPrice(INSURANCE_ONLY, 'insurance', SETTINGS)?.amount, 90000);
    assert.equal(unitPrice(INSURANCE_ONLY, 'cash', SETTINGS), null);
  });
  test('two prices of the same mode: the first in the backend order', () => {
    const two = service('svc-two', 'Two cash prices', [price(70000, MODE.insurance, 'i1'), price(11000, MODE.cash, 'c1'), price(22000, MODE.cash, 'c2'), price(80000, MODE.insurance, 'i2')]);
    assert.equal(unitPrice(two, 'cash', SETTINGS)?.priceUuid, 'c1');
    assert.equal(unitPrice(two, 'insurance', SETTINGS)?.priceUuid, 'i1');
  });
  test("names are compared exactly: a mode named \"cash\" is not \"Cash\"", () => {
    const lower: Mode = { uuid: 'mode-lower', name: 'cash', retired: false };
    const s = service('svc-lower', 'Lower case mode', [price(10000, lower)]);
    assert.equal(unitPrice(s, 'cash', SETTINGS), null);
  });
  test('the settings are read: cashPriceMode and insurancePriceMode', () => {
    const s = withSettings({ cashPriceMode: 'Bank transfer', insurancePriceMode: 'Cash' });
    assert.deepEqual(unitPrice(BANK_ONLY, 'cash', s), { amount: 30000, priceUuid: BANK_ONLY.prices[0]!.uuid, priceName: 'Bank transfer price', basis: 'cash' });
    assert.equal(unitPrice(SVC.consultation, 'insurance', s)?.amount, 50000);
    assert.equal(unitPrice(SVC.consultation, 'insurance', s)?.basis, 'insurance');
  });
  test("the set-up script's prices: Consultation 50000 / 80000, Full blood count 65000 cash for both, Wound dressing 15050 / 20000", () => {
    assert.equal(unitPrice(SVC.consultation, 'cash', SETTINGS)?.amount, 50000);
    assert.equal(unitPrice(SVC.consultation, 'insurance', SETTINGS)?.amount, 80000);
    assert.equal(unitPrice(SVC.fbc, 'insurance', SETTINGS)?.basis, 'cash');
    assert.equal(unitPrice(SVC.dressing, 'cash', SETTINGS)?.amount, 15050);
    assert.equal(unitPrice(SVC.dressing, 'insurance', SETTINGS)?.amount, 20000);
  });
});

describe('priceList (P2: enabled, priced for the payer, by name ignoring case, then uuid)', () => {
  const byName = ['svc-cxr', 'svc-cons', 'svc-fbc', 'svc-mrdt', 'svc-drsg'];
  test('cash: the five priced services by name; no disabled, no unpriced, no bank-only, no insurance-only', () =>
    assert.deepEqual(uuids(priceList(SERVICES, 'cash', SETTINGS)), byName));
  test('notSet: those with a cash price', () => assert.deepEqual(uuids(priceList(SERVICES, 'notSet', SETTINGS)), byName));
  test('insurance: those with an insurance or a cash price', () =>
    assert.deepEqual(uuids(priceList(SERVICES, 'insurance', SETTINGS)), ['svc-cxr', 'svc-cons', 'svc-fbc', 'svc-insonly', 'svc-mrdt', 'svc-drsg']));
  test('a disabled service is never offered', () => {
    for (const k of PAYERS) assert.ok(!uuids(priceList([DISABLED, SVC.xray], k, SETTINGS)).includes(DISABLED.uuid), k);
  });
  test('letter case ignored in the order; then by uuid', () => {
    const a = service('u-2', 'beta', [price(100)]);
    const b = service('u-1', 'Alpha', [price(100)]);
    const c = service('u-3', 'BETA', [price(100)]);
    const d = service('u-0', 'beta', [price(100)]);
    assert.deepEqual(uuids(priceList([a, c, b, d], 'cash', SETTINGS)), ['u-1', 'u-0', 'u-2', 'u-3']);
  });
  test('the list handed in is left as it was', () => {
    const list = [...SERVICES];
    priceList(list, 'cash', SETTINGS);
    assert.deepEqual(uuids(list), uuids(SERVICES));
  });
});

describe("paymentModesOffered (P3: the setting's names, in its order; insurance only for an insurance payer)", () => {
  const shape = (ms: { uuid: string; name: string }[]) => ms.map((m) => ({ uuid: m.uuid, name: m.name }));
  test("cash: Cash, Mobile money, in the setting's order (not the backend's)", () =>
    assert.deepEqual(shape(paymentModesOffered(MODES, 'cash', SETTINGS)), [
      { uuid: 'mode-cash', name: 'Cash' },
      { uuid: 'mode-mobile', name: 'Mobile money' },
    ]));
  test('notSet: Cash, Mobile money', () => assert.deepEqual(uuids(paymentModesOffered(MODES, 'notSet', SETTINGS)), ['mode-cash', 'mode-mobile']));
  test('insurance: Cash, Mobile money, Insurance', () =>
    assert.deepEqual(uuids(paymentModesOffered(MODES, 'insurance', SETTINGS)), ['mode-cash', 'mode-mobile', 'mode-insurance']));
  test('a retired mode is left out', () => {
    const ms = MODES.map((m) => (m.uuid === 'mode-mobile' ? { ...m, retired: true } : m));
    assert.deepEqual(uuids(paymentModesOffered(ms, 'insurance', SETTINGS)), ['mode-cash', 'mode-insurance']);
  });
  test('a name in the setting the backend lacks is left out', () => {
    const ms = MODES.filter((m) => m.uuid !== 'mode-mobile');
    assert.deepEqual(uuids(paymentModesOffered(ms, 'cash', SETTINGS)), ['mode-cash']);
  });
  test('two modes of one name: the first', () => {
    const ms = [MODE.bank, { uuid: 'mode-cash-1', name: 'Cash', retired: false }, MODE.mobile, { uuid: 'mode-cash-2', name: 'Cash', retired: false }];
    assert.deepEqual(uuids(paymentModesOffered(ms, 'cash', SETTINGS)), ['mode-cash-1', 'mode-mobile']);
  });
  test('the settings are read: paymentModes and insurancePaymentMode', () => {
    const s = withSettings({ paymentModes: ['Paypal', 'Insurance', 'Cash'], insurancePaymentMode: 'Paypal' });
    assert.deepEqual(uuids(paymentModesOffered(MODES, 'cash', s)), ['mode-insurance', 'mode-cash']);
    assert.deepEqual(uuids(paymentModesOffered(MODES, 'insurance', s)), ['mode-paypal', 'mode-insurance', 'mode-cash']);
  });
});
