import { describe, expect, it } from 'vitest';
import { actionsFor, billFigures, STATUS_RULES } from './bill.ts';
import { DEFAULT_SETTINGS as S } from './defaults.ts';
import { dayBounds, dayList, dayTotals, filterByStatus, patientTotals } from './lists.ts';
import { formatMoney, parseAmount, toDecimalString, toMinor } from './money.ts';
import { newBillRefusals, parseQuantity } from './new-bill.ts';
import { payerToSave, readPayer } from './payer.ts';
import { paymentRefusals } from './payment.ts';
import { paymentModesOffered, priceList, unitPrice } from './price.ts';
import type { Bill, Service } from './types.ts';
import { waiverRefusals, waiverToSave } from './waiver.ts';

const bill = (total: number, paid = 0, waived = 0, waiverStatus: 'APPROVED' | 'PENDING' | 'REJECTED' = 'APPROVED', extra: Partial<Bill> = {}): Bill => ({
  uuid: 'b', receiptNumber: '0001-1', createdAt: '2026-12-21T10:00', patient: { uuid: 'p', name: 'N', identifier: 'I' }, visitUuid: 'v', payer: null, cashierName: null, backendStatus: 'PENDING',
  lines: [{ uuid: 'l', serviceName: 'S', priceName: 'Cash', unitPrice: total, quantity: 1, order: 0 }],
  payments: paid ? [{ uuid: 'y', at: '', modeUuid: 'm', modeName: 'Cash', amount: paid, by: '' }] : [],
  waiver: waived ? { uuid: 'w', amount: waived, justification: 'x', status: waiverStatus, by: '', approvedBy: null, at: '' } : null,
  ...extra,
});
const svc = (uuid: string, name: string, prices: [string, number][], enabled = true): Service => ({ uuid, name, shortName: name, enabled, prices: prices.map(([m, a], i) => ({ uuid: `${uuid}-${i}`, name: m, amount: a, modeUuid: m, modeName: m })) });

describe('money', () => {
  it('M1 to M4', () => {
    expect([0.125, 2.675, '0.135', 500, 1166.68, -0.005].map(toMinor)).toEqual([13, 268, 14, 50000, 116668, -1]);
    expect([115050, 5, 0].map(toDecimalString)).toEqual(['1150.50', '0.05', '0.00']);
    expect([formatMoney(115050, 'KES'), formatMoney(0, 'KES'), formatMoney(123456789, 'KES'), formatMoney(-5000, 'KES')]).toEqual(['KES 1,150.50', 'KES 0.00', 'KES 1,234,567.89', '-KES 50.00']);
    expect(['750.50', '750.5', '1,150.50', ' 750 '].map((t) => parseAmount(t))).toEqual([75050, 75050, 115050, 75000].map((minor) => ({ ok: true, minor })));
    for (const t of ['750.505', '7.5e2', '-10', 'KES 750', '750,50.1.', '.', '1234567890']) expect(parseAmount(t)).toEqual({ ok: false, reason: 'invalid' });
    expect(parseAmount('')).toEqual({ ok: false, reason: 'required' });
  });
});

describe('status', () => {
  const status = (b: Bill) => billFigures(b).status;
  it('S2', () => {
    expect(STATUS_RULES.map((r) => `${r.rule}:${r.status}`)).toEqual(['S2a:waived', 'S2b:paid', 'S2c:partlyPaid', 'S2d:pending']);
    expect(status(bill(115050))).toBe('pending');
    expect(status(bill(115050, 1))).toBe('partlyPaid');
    expect(status(bill(50000, 0, 100))).toBe('partlyPaid');
    expect(status(bill(50000, 30000, 20000))).toBe('paid');
    expect(status(bill(50000, 0, 50000))).toBe('waived');
    expect(billFigures(bill(50000, 60000))).toMatchObject({ status: 'paid', credit: 10000, balance: 0 });
    expect(status(bill(0))).toBe('paid');
    expect(billFigures(bill(50000, 0, 100, 'PENDING')).waived).toBe(0);
    expect(billFigures(bill(50000, 0, 100, 'REJECTED')).status).toBe('pending');
  });
  it('A1', () => {
    expect(actionsFor(bill(500))).toEqual(['recordPayment', 'waive', 'close']);
    expect(actionsFor(bill(500, 0, 100, 'REJECTED'))).toEqual(['recordPayment', 'close']);
    expect(actionsFor(bill(500, 500))).toEqual(['close']);
  });
});

describe('payer, prices', () => {
  const m = S.payerAttributeTypes;
  it('V1, V2', () => {
    expect(readPayer([{ attributeTypeUuid: m.paymentMethod, value: ' insurance ' }], S).kind).toBe('insurance');
    expect(readPayer([{ attributeTypeUuid: m.paymentMethod, value: 'Mobile money' }], S).kind).toBe('cash');
    expect(readPayer([], S).kind).toBe('notSet');
    expect(payerToSave({ payerKind: 'insurance', scheme: 'A', memberNumber: 'M' }, S).map((a) => a.value)).toEqual(['Insurance', 'A', 'M']);
    expect(payerToSave({ payerKind: 'cash', scheme: '', memberNumber: '' }, S)).toEqual([{ attributeTypeUuid: m.paymentMethod, value: 'Cash' }]);
  });
  it('P1 to P3', () => {
    const a = svc('a', 'Consult', [['Cash', 50000], ['Insurance', 80000]]);
    const b = svc('b', 'blood', [['Cash', 65000]]);
    const c = svc('c', 'Bank only', [['Bank transfer', 1]]);
    const d = svc('d', 'Disabled', [['Cash', 1]], false);
    expect(unitPrice(a, 'cash', S)).toMatchObject({ amount: 50000, basis: 'cash' });
    expect(unitPrice(a, 'insurance', S)).toMatchObject({ amount: 80000, basis: 'insurance' });
    expect(unitPrice(a, 'notSet', S)).toBeNull();
    expect(unitPrice(b, 'insurance', S)).toMatchObject({ amount: 65000, basis: 'cash' });
    expect(unitPrice(c, 'cash', S)).toBeNull();
    expect(priceList([d, c, b, a], 'cash', S).map((s) => s.uuid)).toEqual(['b', 'a']);
    const modes = [{ uuid: '1', name: 'Cash', retired: false }, { uuid: '2', name: 'Mobile money', retired: true }, { uuid: '3', name: 'Insurance', retired: false }];
    expect(paymentModesOffered(modes, 'cash', S).map((x) => x.name)).toEqual(['Cash']);
    expect(paymentModesOffered(modes, 'insurance', S).map((x) => x.name)).toEqual(['Cash', 'Insurance']);
  });
});

describe('refusals', () => {
  const services = [svc('a', 'A', [['Cash', 100], ['Insurance', 200]]), svc('b', 'B', [['Cash', 100]])];
  const notSet = readPayer([], S);
  const ctx = { visitUuid: 'v', visitPayer: notSet, services, settings: S };
  const cand = (more: object) => ({ payerKind: null, scheme: '', memberNumber: '', lines: [{ serviceUuid: null, quantity: '1' }], ...more });
  const r = (c: object, x = ctx) => newBillRefusals(cand(c) as never, x).map((e) => `${e.field}:${e.reason}${e.with !== undefined ? `:${e.with}` : ''}`);
  it('B1', () => {
    expect(r({}, { ...ctx, visitUuid: null })).toEqual(['visit:noActiveVisit']);
    expect(r({})).toEqual(['payer:required', 'lines:required']);
    expect(r({ payerKind: 'insurance' })).toEqual(['scheme:required', 'memberNumber:required', 'lines:required']);
    expect(r({ payerKind: 'insurance', scheme: 'X', memberNumber: 'M', lines: [{ serviceUuid: 'a', quantity: '0' }, { serviceUuid: 'a', quantity: '' }, { serviceUuid: null, quantity: '1' }, { serviceUuid: 'zz', quantity: '1' }] })).toEqual([
      'scheme:invalid', 'lines.0.quantity:invalid', 'lines.1.service:duplicate:0', 'lines.1.quantity:required', 'lines.2.service:required', 'lines.3.service:noPrice',
    ]);
    expect(parseQuantity('007')).toBe(7);
    expect([parseQuantity('0'), parseQuantity('100'), parseQuantity('1.0'), parseQuantity('')]).toEqual([null, null, null, null]);
  });
  it('R1', () => {
    const c = { balance: 75050, modesOffered: ['m'] };
    const x = (modeUuid: string | null, amount: string) => paymentRefusals({ modeUuid, amount }, c).map((e) => `${e.field}:${e.reason}`);
    expect(x(null, '')).toEqual(['mode:required', 'amount:required']);
    expect(x('q', 'abc')).toEqual(['mode:notOffered', 'amount:invalid']);
    expect(x('m', '0.00')).toEqual(['amount:zero']);
    expect(x('m', '750.51')).toEqual(['amount:overBalance']);
    expect(x('m', '750.5')).toEqual([]);
    expect(paymentRefusals({ modeUuid: 'm', amount: '1' }, { balance: 0, modesOffered: [] })).toEqual([{ field: 'bill', reason: 'nothingDue' }]);
  });
  it('W1, W2', () => {
    const c = { balance: 115050, hasWaiver: false, reasons: S.waiverReasons, otherReason: 'other' };
    const x = (cd: object, cx = c) => waiverRefusals({ how: 'whole', amount: '', reasonId: null, reasonWords: '', ...cd } as never, cx).map((e) => `${e.field}:${e.reason}`);
    expect(x({ how: null })).toEqual(['how:required', 'reason:required']);
    expect(x({ how: 'part', reasonId: 'staff' })).toEqual(['amount:required']);
    expect(x({ how: 'part', amount: '1150.51', reasonId: 'zz' })).toEqual(['amount:overBalance', 'reason:invalid']);
    expect(x({ reasonId: 'other' })).toEqual(['reasonWords:required']);
    expect(x({}, { ...c, hasWaiver: true })).toEqual(['bill:alreadyWaived']);
    expect(x({}, { ...c, balance: 0, hasWaiver: true })).toEqual(['bill:nothingDue']);
    expect(waiverToSave({ how: 'part', amount: '250.50', reasonId: 'unableToPay', reasonWords: '' }, c)).toEqual({ amount: 25050, justification: 'Unable to pay' });
    expect(waiverToSave({ how: 'whole', amount: '', reasonId: 'other', reasonWords: ' Made-up ' }, c)).toEqual({ amount: 115050, justification: 'Other: Made-up' });
  });
});

describe('lists', () => {
  it('L1, U1, U2, D1', () => {
    const a = bill(500, 0, 0, 'APPROVED', { uuid: 'a', receiptNumber: '0001-2' });
    const b = bill(500, 500, 0, 'APPROVED', { uuid: 'b', receiptNumber: '0001-3' });
    const c = bill(500, 0, 500, 'APPROVED', { uuid: 'c', createdAt: '2026-12-21T11:00' });
    expect(dayList([a, b, c]).map((x) => x.uuid)).toEqual(['c', 'b', 'a']);
    expect(filterByStatus([a, b, c], 'waived').map((x) => x.uuid)).toEqual(['c']);
    expect(dayTotals([a, b, c])).toEqual({ bills: 3, billed: 1500, collected: 500, waived: 500, outstanding: 500, byStatus: { pending: 1, partlyPaid: 0, paid: 1, waived: 1 } });
    expect(patientTotals([a, b, c])).toEqual({ owing: 500, unpaid: 1 });
    expect(dayBounds('2026-12-21', 180)).toEqual(['2026-12-21T00:00:00.000+0300', '2026-12-21T23:59:59.999+0300']);
    expect(dayBounds('2026-12-21', -330)).toEqual(['2026-12-21T00:00:00.000-0530', '2026-12-21T23:59:59.999-0530']);
  });
});
