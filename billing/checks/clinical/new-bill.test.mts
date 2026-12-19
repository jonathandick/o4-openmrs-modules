// Rule B1 of the spec through `src/clinical/new-bill.ts`: newBillRefusals and parseQuantity (scenario
// 23's new-bill part, and the pure half of scenarios 2 to 5). Pure. Not proven by planted faults (a
// demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  BANK_ONLY,
  CASH,
  DISABLED,
  INSURANCE,
  INSURANCE_ONLY,
  NOT_SET,
  SERVICES,
  SETTINGS,
  SVC,
  newBillFns,
  plain,
  withSettings,
  type NewBillCandidate,
  type NewBillContext,
  type Payer,
} from './module.mts';

const { newBillRefusals, parseQuantity } = await newBillFns();

const ctx = (visitPayer: Payer = CASH, o: Partial<NewBillContext> = {}): NewBillContext => ({
  visitUuid: 'visit-1',
  visitPayer,
  services: SERVICES,
  settings: SETTINGS,
  ...o,
});
const cand = (o: Partial<NewBillCandidate> = {}): NewBillCandidate => ({ payerKind: null, scheme: '', memberNumber: '', lines: [{ serviceUuid: null, quantity: '1' }], ...o });
const ln = (serviceUuid: string | null, quantity = '1') => ({ serviceUuid, quantity });
const refusals = (c: NewBillCandidate, x: NewBillContext) => plain(newBillRefusals(c, x));
const one = (field: string, reason: string, w?: number) => (w === undefined ? [{ field, reason }] : [{ field, reason, with: w }]);

describe('newBillRefusals (B1): visit', () => {
  test('no active visit: noActiveVisit, and nothing else, whatever else is wrong', () => {
    const c = cand({ lines: [ln(null), ln(SVC.consultation.uuid, '0'), ln(SVC.consultation.uuid)] });
    assert.deepEqual(refusals(c, ctx(NOT_SET, { visitUuid: null })), one('visit', 'noActiveVisit'));
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.consultation.uuid)] }), ctx(CASH, { visitUuid: null })), one('visit', 'noActiveVisit'));
  });
});

describe('newBillRefusals (B1): payer, scheme, member number', () => {
  test('visit payer not set and none chosen: payer required', () =>
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.consultation.uuid)] }), ctx(NOT_SET)), one('payer', 'required')));
  test('visit payer set (cash or insurance): no payer question', () => {
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.consultation.uuid)] }), ctx(CASH)), []);
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.consultation.uuid)] }), ctx(INSURANCE)), []);
  });
  test('cash chosen: nothing more asked', () => assert.deepEqual(refusals(cand({ payerKind: 'cash', lines: [ln(SVC.consultation.uuid)] }), ctx(NOT_SET)), []));
  test('insurance chosen with neither: scheme required, memberNumber required (in that order)', () =>
    assert.deepEqual(refusals(cand({ payerKind: 'insurance', lines: [ln(SVC.consultation.uuid)] }), ctx(NOT_SET)), [
      { field: 'scheme', reason: 'required' },
      { field: 'memberNumber', reason: 'required' },
    ]));
  test('spaces only are missing', () =>
    assert.deepEqual(refusals(cand({ payerKind: 'insurance', scheme: '   ', memberNumber: '  ', lines: [ln(SVC.consultation.uuid)] }), ctx(NOT_SET)), [
      { field: 'scheme', reason: 'required' },
      { field: 'memberNumber', reason: 'required' },
    ]));
  test('a scheme not in the setting: invalid', () =>
    assert.deepEqual(refusals(cand({ payerKind: 'insurance', scheme: 'Unknown Scheme', memberNumber: 'MOCK-M-0102', lines: [ln(SVC.consultation.uuid)] }), ctx(NOT_SET)), one('scheme', 'invalid')));
  test('a scheme compared exactly after trimming: " Mock Health Scheme A " accepted, "mock health scheme a" invalid', () => {
    assert.deepEqual(refusals(cand({ payerKind: 'insurance', scheme: ' Mock Health Scheme A ', memberNumber: 'MOCK-M-0102', lines: [ln(SVC.consultation.uuid)] }), ctx(NOT_SET)), []);
    assert.deepEqual(refusals(cand({ payerKind: 'insurance', scheme: 'mock health scheme a', memberNumber: 'MOCK-M-0102', lines: [ln(SVC.consultation.uuid)] }), ctx(NOT_SET)), one('scheme', 'invalid'));
  });
  test('the setting insuranceSchemes is read', () => {
    const s = withSettings({ insuranceSchemes: ['Mock Other Scheme'] });
    const c = cand({ payerKind: 'insurance', scheme: 'Mock Health Scheme A', memberNumber: 'M-1', lines: [ln(SVC.consultation.uuid)] });
    assert.deepEqual(refusals(c, ctx(NOT_SET, { settings: s })), one('scheme', 'invalid'));
    assert.deepEqual(refusals({ ...c, scheme: 'Mock Other Scheme' }, ctx(NOT_SET, { settings: s })), []);
  });
  test('the visit payer set: the candidate payer, scheme and member number are not checked', () =>
    assert.deepEqual(refusals(cand({ payerKind: 'insurance', scheme: '', memberNumber: '', lines: [ln(SVC.consultation.uuid)] }), ctx(CASH)), []));
});

describe('newBillRefusals (B1): lines', () => {
  test('the panel as it opens (one empty line, cash payer set): lines required only', () => assert.deepEqual(refusals(cand(), ctx(CASH)), one('lines', 'required')));
  test('several empty lines: lines required only (no line service refused)', () =>
    assert.deepEqual(refusals(cand({ lines: [ln(null), ln(null, ''), ln(null, '0')] }), ctx(CASH)), one('lines', 'required')));
  test('payer not set, nothing chosen, one empty line: payer then lines', () =>
    assert.deepEqual(refusals(cand(), ctx(NOT_SET)), [
      { field: 'payer', reason: 'required' },
      { field: 'lines', reason: 'required' },
    ]));
  test('an empty line other than the only one, while another has a service: its service required', () =>
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.consultation.uuid), ln(SVC.malaria.uuid, '2'), ln(null)] }), ctx(CASH)), one('lines.2.service', 'required')));
  test('an empty line before a line with a service: required too; its quantity not checked', () =>
    assert.deepEqual(refusals(cand({ lines: [ln(null, '0'), ln(SVC.consultation.uuid)] }), ctx(CASH)), one('lines.0.service', 'required')));
  test('the same service again: duplicate with the earlier line', () =>
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.consultation.uuid), ln(SVC.consultation.uuid)] }), ctx(CASH)), one('lines.1.service', 'duplicate', 0)));
  test('three times: each later one names the first', () =>
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.malaria.uuid), ln(SVC.consultation.uuid), ln(SVC.consultation.uuid), ln(SVC.consultation.uuid)] }), ctx(CASH)), [
      { field: 'lines.2.service', reason: 'duplicate', with: 1 },
      { field: 'lines.3.service', reason: 'duplicate', with: 1 },
    ]));
  test('no price for the payer: noPrice (unpriced, bank-only, disabled, unknown uuid)', () => {
    for (const uuid of ['svc-anc', BANK_ONLY.uuid, DISABLED.uuid, 'svc-unknown'])
      assert.deepEqual(refusals(cand({ lines: [ln(uuid)] }), ctx(CASH)), one('lines.0.service', 'noPrice'), uuid);
  });
  test('an insurance-only service: noPrice for a cash payer and while the payer is not set; offered to insurance', () => {
    assert.deepEqual(refusals(cand({ lines: [ln(INSURANCE_ONLY.uuid)] }), ctx(CASH)), one('lines.0.service', 'noPrice'));
    assert.deepEqual(refusals(cand({ lines: [ln(INSURANCE_ONLY.uuid)] }), ctx(NOT_SET)), [
      { field: 'payer', reason: 'required' },
      { field: 'lines.0.service', reason: 'noPrice' },
    ]);
    assert.deepEqual(refusals(cand({ lines: [ln(INSURANCE_ONLY.uuid)] }), ctx(INSURANCE)), []);
    assert.deepEqual(refusals(cand({ payerKind: 'insurance', scheme: 'Mock Health Scheme A', memberNumber: 'M-1', lines: [ln(INSURANCE_ONLY.uuid)] }), ctx(NOT_SET)), []);
  });
  test('a service with a cash price while the payer is not set: not refused at the service', () =>
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.fbc.uuid)] }), ctx(NOT_SET)), one('payer', 'required')));
  test('noPrice comes before duplicate', () =>
    assert.deepEqual(refusals(cand({ lines: [ln(BANK_ONLY.uuid), ln(BANK_ONLY.uuid)] }), ctx(CASH)), [
      { field: 'lines.0.service', reason: 'noPrice' },
      { field: 'lines.1.service', reason: 'noPrice' },
    ]));
  test('the services handed in are read', () =>
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.consultation.uuid)] }), ctx(CASH, { services: [SVC.malaria] })), one('lines.0.service', 'noPrice')));
});

describe('newBillRefusals (B1): quantities (scenario 3)', () => {
  const q = (quantity: string) => refusals(cand({ lines: [ln(SVC.consultation.uuid, quantity)] }), ctx(CASH));
  for (const s of ['0', '100', '1.5', '1.0', '-1', '+1', '1e1', 'one', '000', '2 3', '0x1']) test(`"${s}": invalid`, () => assert.deepEqual(q(s), one('lines.0.quantity', 'invalid')));
  for (const s of ['', '   ']) test(`${JSON.stringify(s)}: required`, () => assert.deepEqual(q(s), one('lines.0.quantity', 'required')));
  for (const s of ['1', '007', '99', '099', ' 2 ', '10']) test(`"${s}": accepted`, () => assert.deepEqual(q(s), []));
  test('checked on a line whose service is refused (duplicate and quantity both)', () =>
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.consultation.uuid), ln(SVC.consultation.uuid, '0')] }), ctx(CASH)), [
      { field: 'lines.1.service', reason: 'duplicate', with: 0 },
      { field: 'lines.1.quantity', reason: 'invalid' },
    ]));
});

describe('newBillRefusals (B1): every refusal, one per field, in the order of the fields', () => {
  test('payer, lines in their order, each service before its quantity', () => {
    const c = cand({
      payerKind: 'insurance',
      scheme: 'Unknown Scheme',
      memberNumber: '',
      lines: [ln(SVC.consultation.uuid, '0'), ln(null), ln(SVC.consultation.uuid, ''), ln(BANK_ONLY.uuid, '100'), ln(SVC.malaria.uuid, '2')],
    });
    assert.deepEqual(refusals(c, ctx(NOT_SET)), [
      { field: 'scheme', reason: 'invalid' },
      { field: 'memberNumber', reason: 'required' },
      { field: 'lines.0.quantity', reason: 'invalid' },
      { field: 'lines.1.service', reason: 'required' },
      { field: 'lines.2.service', reason: 'duplicate', with: 0 },
      { field: 'lines.2.quantity', reason: 'required' },
      { field: 'lines.3.service', reason: 'noPrice' },
      { field: 'lines.3.quantity', reason: 'invalid' },
    ]);
  });
  test("scenario 2's bill (Consultation 1, Malaria rapid test 2, Wound dressing 1, cash payer set): nothing refused", () =>
    assert.deepEqual(refusals(cand({ lines: [ln(SVC.consultation.uuid), ln(SVC.malaria.uuid, '2'), ln(SVC.dressing.uuid)] }), ctx(CASH)), []));
  test("scenario 4's bill (insurance chosen, Consultation and Full blood count): nothing refused", () =>
    assert.deepEqual(
      refusals(cand({ payerKind: 'insurance', scheme: 'Mock Health Scheme A', memberNumber: 'MOCK-M-0102', lines: [ln(SVC.consultation.uuid), ln(SVC.fbc.uuid)] }), ctx(NOT_SET)),
      [],
    ));
});

describe('parseQuantity (B1: a whole number in digits from 1 to 99, leading zeros ignored)', () => {
  const cases: [string, number | null][] = [
    ['1', 1],
    ['007', 7],
    ['99', 99],
    ['0099', 99],
    [' 2 ', 2],
    ['0', null],
    ['000', null],
    ['100', null],
    ['1.5', null],
    ['1.0', null],
    ['', null],
    ['-1', null],
    ['+1', null],
    ['1e1', null],
    ['two', null],
  ];
  for (const [t, want] of cases) test(`${JSON.stringify(t)} → ${String(want)}`, () => assert.equal(parseQuantity(t), want));
});
