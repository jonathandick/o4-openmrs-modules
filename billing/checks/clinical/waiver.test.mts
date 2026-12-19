// Rules W1 and W2 of the spec through `src/clinical/waiver.ts`: waiverRefusals and waiverToSave
// (scenario 23's waiver part, and the pure half of scenarios 10 to 12). Pure. Not proven by planted
// faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { SETTINGS, plain, waiverFns, type WaiverCandidate, type WaiverContext } from './module.mts';

const { waiverRefusals, waiverToSave } = await waiverFns();

/** A fresh Cash bill A: balance 115050, no waiver; the settings' reasons. */
const ctx = (o: Partial<WaiverContext> = {}): WaiverContext => ({
  balance: 115050,
  hasWaiver: false,
  reasons: SETTINGS.waiverReasons,
  otherReason: SETTINGS.otherWaiverReason,
  ...o,
});
const cand = (o: Partial<WaiverCandidate> = {}): WaiverCandidate => ({ how: 'whole', amount: '', reasonId: 'unableToPay', reasonWords: '', ...o });
const r = (c: WaiverCandidate, x = ctx()) => plain(waiverRefusals(c, x));
const one = (field: string, reason: string) => [{ field, reason }];

describe('waiverRefusals (W1)', () => {
  test('balance 0: bill nothingDue, and nothing else', () => {
    assert.deepEqual(r(cand({ how: null, reasonId: null }), ctx({ balance: 0 })), one('bill', 'nothingDue'));
    assert.deepEqual(r(cand(), ctx({ balance: 0, hasWaiver: true })), one('bill', 'nothingDue'));
  });
  test('a waiver already (any status): bill alreadyWaived, and nothing else', () => {
    assert.deepEqual(r(cand({ how: null, reasonId: null }), ctx({ hasWaiver: true })), one('bill', 'alreadyWaived'));
    assert.deepEqual(r(cand(), ctx({ hasWaiver: true })), one('bill', 'alreadyWaived'));
  });
  test('whole balance with a reason: accepted', () => assert.deepEqual(r(cand()), []));
  test('how missing: required', () => assert.deepEqual(r(cand({ how: null })), one('how', 'required')));
  test('whole: the amount is not checked, whatever it holds', () => {
    assert.deepEqual(r(cand({ how: 'whole', amount: 'abc' })), []);
    assert.deepEqual(r(cand({ how: null, amount: 'abc' })), one('how', 'required'));
  });
  test('part, amount "": required', () => assert.deepEqual(r(cand({ how: 'part', amount: '' })), one('amount', 'required')));
  for (const a of ['abc', '1150.505', '-10', '7.5e2']) test(`part, amount "${a}": invalid`, () => assert.deepEqual(r(cand({ how: 'part', amount: a })), one('amount', 'invalid')));
  for (const a of ['0', '0.00']) test(`part, amount "${a}": zero`, () => assert.deepEqual(r(cand({ how: 'part', amount: a })), one('amount', 'zero')));
  for (const a of ['1150.51', '2,000']) test(`part, amount "${a}": overBalance`, () => assert.deepEqual(r(cand({ how: 'part', amount: a })), one('amount', 'overBalance')));
  for (const a of ['1150.50', '250.50', '0.01']) test(`part, amount "${a}": accepted (equal to the balance too)`, () => assert.deepEqual(r(cand({ how: 'part', amount: a })), []));
  test('part, after a payment of 400 (balance 75050): 250.50 accepted, 750.51 overBalance (the balance, not the total)', () => {
    assert.deepEqual(r(cand({ how: 'part', amount: '250.50' }), ctx({ balance: 75050 })), []);
    assert.deepEqual(r(cand({ how: 'part', amount: '750.51' }), ctx({ balance: 75050 })), one('amount', 'overBalance'));
  });
  test('reason missing: required', () => {
    assert.deepEqual(r(cand({ reasonId: null })), one('reason', 'required'));
    assert.deepEqual(r(cand({ reasonId: '' })), one('reason', 'required'));
  });
  test('a reason not in the list: invalid', () => assert.deepEqual(r(cand({ reasonId: 'unknownReason' })), one('reason', 'invalid')));
  test('each reason of the settings: accepted (Other with words)', () => {
    for (const { id } of SETTINGS.waiverReasons) assert.deepEqual(r(cand({ reasonId: id, reasonWords: id === 'other' ? 'Made-up reason for a check' : '' })), [], id);
  });
  test('Other with no words: reasonWords required; with spaces only: required; with words: accepted', () => {
    assert.deepEqual(r(cand({ reasonId: 'other' })), one('reasonWords', 'required'));
    assert.deepEqual(r(cand({ reasonId: 'other', reasonWords: '   ' })), one('reasonWords', 'required'));
    assert.deepEqual(r(cand({ reasonId: 'other', reasonWords: 'Made-up reason for a check' })), []);
  });
  test('a reason other than Other: the words are not checked', () => assert.deepEqual(r(cand({ reasonId: 'staff', reasonWords: '' })), []));
  test('the context is read: reasons and otherReason', () => {
    const x = ctx({ reasons: [{ id: 'misc', label: 'Miscellaneous' }], otherReason: 'misc' });
    assert.deepEqual(r(cand({ reasonId: 'unableToPay' }), x), one('reason', 'invalid'));
    assert.deepEqual(r(cand({ reasonId: 'misc' }), x), one('reasonWords', 'required'));
    assert.deepEqual(r(cand({ reasonId: 'other' }), ctx({ otherReason: 'staff' })), []);
  });
  test('every refusal in field order, one per field: how, reason, reasonWords cannot all show; amount, reason', () => {
    assert.deepEqual(r(cand({ how: 'part', amount: '0', reasonId: null })), [
      { field: 'amount', reason: 'zero' },
      { field: 'reason', reason: 'required' },
    ]);
    assert.deepEqual(r(cand({ how: null, reasonId: 'other' })), [
      { field: 'how', reason: 'required' },
      { field: 'reasonWords', reason: 'required' },
    ]);
    assert.deepEqual(r(cand({ how: 'part', amount: '', reasonId: 'other' })), [
      { field: 'amount', reason: 'required' },
      { field: 'reasonWords', reason: 'required' },
    ]);
    assert.deepEqual(r(cand({ how: null, reasonId: null })), [
      { field: 'how', reason: 'required' },
      { field: 'reason', reason: 'required' },
    ]);
  });
});

describe('waiverToSave (W2)', () => {
  test('whole: the balance, and the reason label (scenario 12 without Other)', () =>
    assert.deepEqual(waiverToSave(cand({ how: 'whole', reasonId: 'staff' }), ctx({ balance: 50000 })), { amount: 50000, justification: 'Staff' }));
  test('whole: an amount left in the field is not used', () =>
    assert.deepEqual(waiverToSave(cand({ how: 'whole', amount: '10', reasonId: 'unableToPay' }), ctx({ balance: 50000 })), { amount: 50000, justification: 'Unable to pay' }));
  test('part: the amount typed (scenario 10: 250.50, "Unable to pay")', () =>
    assert.deepEqual(waiverToSave(cand({ how: 'part', amount: '250.50', reasonId: 'unableToPay' }), ctx({ balance: 75050 })), { amount: 25050, justification: 'Unable to pay' }));
  test('part: "1,150.50" read as M4 reads it', () =>
    assert.deepEqual(waiverToSave(cand({ how: 'part', amount: '1,150.50', reasonId: 'exemptService' }), ctx()), { amount: 115050, justification: 'Exempt service (by policy)' }));
  test('Other: the label, a colon, a space, the words (scenario 12)', () =>
    assert.deepEqual(waiverToSave(cand({ how: 'whole', reasonId: 'other', reasonWords: 'Made-up reason for a check' }), ctx({ balance: 50000 })), {
      amount: 50000,
      justification: 'Other: Made-up reason for a check',
    }));
  test('Other: the words trimmed', () =>
    assert.equal(waiverToSave(cand({ how: 'whole', reasonId: 'other', reasonWords: '  Made-up reason for a check  ' }), ctx()).justification, 'Other: Made-up reason for a check'));
  test('the context is read: otherReason and the labels', () => {
    const x = ctx({ reasons: [{ id: 'misc', label: 'Miscellaneous' }, { id: 'other', label: 'Something else' }], otherReason: 'misc' });
    assert.equal(waiverToSave(cand({ reasonId: 'misc', reasonWords: 'Made-up words' }), x).justification, 'Miscellaneous: Made-up words');
    assert.equal(waiverToSave(cand({ reasonId: 'other', reasonWords: 'Not used' }), x).justification, 'Something else');
  });
});
