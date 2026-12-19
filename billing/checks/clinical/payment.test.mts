// Rule R1 of the spec through `src/clinical/payment.ts`: paymentRefusals (scenario 23's payment part,
// and the pure half of scenario 8). Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { paymentFns, plain, type PaymentCandidate } from './module.mts';

const { paymentRefusals } = await paymentFns();

/** Scenario 8: the bill of 7 after its part payment, balance 75050; Cash and Mobile money offered. */
const ctx = { balance: 75050, modesOffered: ['mode-cash', 'mode-mobile'] };
const r = (c: PaymentCandidate, x = ctx) => plain(paymentRefusals(c, x));
const cash = (amount: string): PaymentCandidate => ({ modeUuid: 'mode-cash', amount });

describe('paymentRefusals (R1)', () => {
  test('balance 0: bill nothingDue, and nothing else', () => {
    assert.deepEqual(r({ modeUuid: null, amount: '' }, { balance: 0, modesOffered: ['mode-cash'] }), [{ field: 'bill', reason: 'nothingDue' }]);
    assert.deepEqual(r(cash('10'), { balance: 0, modesOffered: ['mode-cash'] }), [{ field: 'bill', reason: 'nothingDue' }]);
  });
  test('no mode: mode required', () => assert.deepEqual(r({ modeUuid: null, amount: '750.50' }), [{ field: 'mode', reason: 'required' }]));
  test('an empty mode: mode required', () => assert.deepEqual(r({ modeUuid: '', amount: '750.50' }), [{ field: 'mode', reason: 'required' }]));
  test('a mode not offered (Insurance for a cash payer): notOffered', () =>
    assert.deepEqual(r({ modeUuid: 'mode-insurance', amount: '750.50' }), [{ field: 'mode', reason: 'notOffered' }]));
  test('amount "": required', () => assert.deepEqual(r(cash('')), [{ field: 'amount', reason: 'required' }]));
  for (const a of ['abc', '750.505', '-10', '7.5e2', 'KES 750'])
    test(`amount "${a}": invalid`, () => assert.deepEqual(r(cash(a)), [{ field: 'amount', reason: 'invalid' }]));
  for (const a of ['0', '0.00']) test(`amount "${a}": zero`, () => assert.deepEqual(r(cash(a)), [{ field: 'amount', reason: 'zero' }]));
  for (const a of ['750.51', '1,000', '751', '99999'])
    test(`amount "${a}": overBalance`, () => assert.deepEqual(r(cash(a)), [{ field: 'amount', reason: 'overBalance' }]));
  for (const a of ['750.50', '750.5', '400', '0.01', ' 750.50 '])
    test(`amount "${a}": accepted (equal to the balance too)`, () => assert.deepEqual(r(cash(a)), []));
  test('mode before amount, one each', () =>
    assert.deepEqual(r({ modeUuid: null, amount: '0' }), [
      { field: 'mode', reason: 'required' },
      { field: 'amount', reason: 'zero' },
    ]));
  test('a payment of the whole balance of Cash bill A: accepted', () =>
    assert.deepEqual(r(cash('1150.50'), { balance: 115050, modesOffered: ['mode-cash'] }), []));
  test('the context is read: the modes offered and the balance', () => {
    assert.deepEqual(r({ modeUuid: 'mode-insurance', amount: '1450' }, { balance: 145000, modesOffered: ['mode-cash', 'mode-mobile', 'mode-insurance'] }), []);
    assert.deepEqual(r(cash('1450.01'), { balance: 145000, modesOffered: ['mode-cash'] }), [{ field: 'amount', reason: 'overBalance' }]);
  });
});
