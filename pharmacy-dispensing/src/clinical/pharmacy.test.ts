import { describe, expect, it } from 'vitest';
import { dispenseRefusals, dispenseToSave, formulationChoices, isSubstitution } from './dispense.ts';
import { dosageText } from './dosage.ts';
import { fulfillerAfter } from './fulfiller.ts';
import { actionsFor, isExpired, ORDER_STATUS_RULES, orderFigures, orderStatus, sinceDate, sortEvents } from './order.ts';
import { declineRefusals, pauseRefusals, reasonChoices, statusEventToSave } from './pause-decline.ts';
import { byTab, chartEvents, chartOrders, drugNames, lastDispensed, matchesSearch, orderCounts, ordersInPrescription, prescriberNames, prescriptionList, prescriptionStatus } from './prescription.ts';
import { formatQuantity, parseQuantity, toHundredths } from './quantity.ts';
import type { DispenseEvent, Order, Prescription } from './types.ts';

const S = { expiryDays: 90 };
const TODAY = '2026-12-21';
const event = (over: Partial<DispenseEvent> = {}): DispenseEvent => ({
  uuid: 'e1', orderUuid: 'o1', kind: 'dispensed', at: '2026-12-21T10:00', recordedAt: '2026-12-21T10:00', drug: null, quantity: 1000, unitCode: 'TAB',
  unitName: 'Tablet', substitution: null, reason: null, by: 'Super User', location: null, ...over,
});
const order = (over: Partial<Order> = {}): Order => ({
  uuid: 'o1', orderNumber: 'ORD-1', encounterUuid: 'enc', patientUuid: 'p', prescribedAt: '2026-12-21T09:00', prescriber: 'Dr A', backendStatus: 'active',
  fulfillerStatus: null, drug: { uuid: 'd1', name: 'Amoxicillin 500mg' }, concept: null,
  dosage: { kind: 'simple', dose: 1, doseUnit: 'Tablet', route: 'Oral', frequency: 'Thrice daily', duration: 7, durationUnit: 'd', asNeeded: false },
  quantity: 2100, quantityUnit: { code: 'TAB', name: 'Tablet' }, refills: 0, events: [], ...over,
});
const status = (o: Order, today = TODAY) => orderStatus(o, today, S);

describe('quantities', () => {
  it('Q1', () => {
    expect([10.0, 2.5, 0.125, '2.675', 21, -0.005, '0.135'].map(toHundredths)).toEqual([1000, 250, 13, 268, 2100, -1, 14]);
  });
  it('Q2', () => {
    expect([1000, 250, 1234, 5, 0, 1000000].map(formatQuantity)).toEqual(['10', '2.5', '12.34', '0.05', '0', '10000']);
  });
  it('Q3', () => {
    expect(['11', '2.5', '0.25', ' 11 ', '011', '0', '0.00'].map(parseQuantity)).toEqual([1100, 250, 25, 1100, 1100, 0, 0].map((hundredths) => ({ ok: true, hundredths })));
    for (const t of ['abc', '-1', '1e2', '11.005', '.5', '1,000', '11 Tablet', '1234567']) expect(parseQuantity(t)).toEqual({ ok: false, reason: 'invalid' });
    expect(parseQuantity('  ')).toEqual({ ok: false, reason: 'required' });
  });
});

describe('order status', () => {
  it('O1 and O2', () => {
    const o = order({ quantity: 3000, refills: 1, events: [event({ quantity: 500 }), event({ uuid: 'x', unitCode: 'BOX' }), event({ uuid: 'y', quantity: null }), event({ uuid: 'z', kind: 'paused', quantity: null })] });
    expect(orderFigures(o)).toEqual({ perFill: 3000, refills: 1, authorised: 6000, dispensed: 500, left: 5500 });
    const ties = sortEvents([event({ uuid: 'b' }), event({ uuid: 'a', recordedAt: '2026-12-21T10:01' }), event({ uuid: 'c' })]);
    expect(ties.map((e) => e.uuid)).toEqual(['b', 'c', 'a']);
  });
  it('S1', () => {
    expect(ORDER_STATUS_RULES.map((r) => `${r.rule}:${r.status}`)).toEqual(['S1a:dispensed', 'S1b:stopped', 'S1c:declined', 'S1d:expired', 'S1e:paused', 'S1f:partlyDispensed', 'S1g:awaiting']);
    expect(status(order())).toBe('awaiting');
    expect(status(order({ events: [event({ quantity: 1000 })] }))).toBe('partlyDispensed');
    expect(status(order({ events: [event({ quantity: 2100 })] }))).toBe('dispensed');
    expect(status(order({ events: [event({ quantity: 2200 })] }))).toBe('dispensed');
    expect(status(order({ backendStatus: 'completed' }))).toBe('dispensed');
    expect(['cancelled', 'entered-in-error'].map((b) => status(order({ backendStatus: b })))).toEqual(['stopped', 'stopped']);
    expect(status(order({ backendStatus: 'stopped' }))).toBe('awaiting');
    expect(status(order({ events: [event({ kind: 'paused', quantity: null })] }))).toBe('paused');
    expect(status(order({ events: [event({ kind: 'paused', quantity: null }), event({ uuid: 'e2', at: '2026-12-21T11:00', quantity: 100 })] }))).toBe('partlyDispensed');
    expect(status(order({ events: [event({ kind: 'declined', quantity: null })] }))).toBe('declined');
    expect(status(order({ events: [event({ kind: 'declined', quantity: null }), event({ uuid: 'e2', at: '2026-12-21T11:00', quantity: 100 })] }))).toBe('partlyDispensed');
    expect(status(order({ prescribedAt: '2026-09-21T10:00' }))).toBe('expired');
    expect(status(order({ prescribedAt: '2026-09-22T00:05' }))).toBe('awaiting');
    expect(status(order({ prescribedAt: '2026-09-21T10:00', events: [event({ kind: 'declined', quantity: null })] }))).toBe('declined');
    expect(status(order({ backendStatus: 'cancelled', events: [event({ quantity: 2100 })] }))).toBe('dispensed');
    expect(status(order({ quantity: 0 }))).toBe('dispensed');
  });
  it('A1', () => {
    expect(actionsFor('awaiting')).toEqual(['dispense', 'pause', 'decline']);
    expect(actionsFor('paused')).toEqual(['dispense', 'decline']);
    for (const s of ['dispensed', 'declined', 'stopped', 'expired'] as const) expect(actionsFor(s)).toEqual([]);
  });
  it('D1', () => {
    expect([sinceDate('2026-12-21', 90), sinceDate('2028-03-01', 1), sinceDate('2027-03-01', 1), sinceDate('2026-12-21', 0)]).toEqual(['2026-09-22', '2028-02-29', '2027-02-28', '2026-12-21']);
    expect([isExpired('2026-09-22T00:05', TODAY, 90), isExpired('2026-09-21T23:59', TODAY, 90)]).toEqual([false, true]);
  });
});

describe('prescriptions and lists', () => {
  const rx = (id: string, at: string, orders: Order[], name = 'Madeup Dispcheckabc', identifier = '10001W3'): Prescription => ({ encounterUuid: id, prescribedAt: at, patient: { uuid: 'p', name, identifier }, location: null, orders });
  it('P1, P2', () => {
    expect(prescriptionStatus(['dispensed', 'paused', 'awaiting'])).toBe('toDispense');
    expect(prescriptionStatus(['dispensed', 'paused'])).toBe('paused');
    expect(prescriptionStatus(['dispensed', 'declined', 'expired'])).toBe('done');
    expect(prescriptionStatus([])).toBe('done');
    expect(orderCounts(['awaiting', 'partlyDispensed', 'paused', 'stopped'])).toEqual({ toDispense: 2, paused: 1, done: 1 });
  });
  it('P3, P4', () => {
    const orders = [order({ uuid: 'a', orderNumber: 'ORD-10', drug: { uuid: 'd', name: 'beta' }, prescriber: 'Dr B' }), order({ uuid: 'b', orderNumber: 'ORD-9', drug: { uuid: 'e', name: 'Alpha' }, prescriber: 'Dr A' }), order({ uuid: 'c', orderNumber: 'X', drug: null, concept: { uuid: 'k', name: 'alpha' }, prescriber: 'Dr B' })];
    expect(ordersInPrescription(orders).map((o) => o.orderNumber)).toEqual(['ORD-9', 'ORD-10', 'X']);
    const p = rx('e', '2026-12-21T10:00', orders);
    expect(drugNames(p)).toEqual(['Alpha', 'alpha', 'beta']);
    expect(prescriberNames(p)).toEqual(['Dr A', 'Dr B']);
  });
  it('L1 to L3', () => {
    const list = prescriptionList([rx('a', '2026-12-20T10:00', []), rx('b', '2026-12-21T10:00', []), rx('c', '2026-12-21T10:00', [])]);
    expect(list.map((p) => p.encounterUuid)).toEqual(['c', 'b', 'a']);
    const open = rx('1', '2026-12-21T10:00', [order()]);
    const paused = rx('2', '2026-12-21T10:00', [order({ events: [event({ kind: 'paused', quantity: null })] })]);
    expect(byTab([open, paused], 'toDispense', TODAY, S)).toEqual([open]);
    expect(byTab([open, paused], 'paused', TODAY, S)).toEqual([paused]);
    expect(byTab([open, paused], 'all', TODAY, S)).toHaveLength(2);
    expect([matchesSearch(open, 'disp'), matchesSearch(open, ' 10001 '), matchesSearch(open, ''), matchesSearch(open, 'zzz')]).toEqual([true, true, true, false]);
    expect(lastDispensed(open)).toBeNull();
    const two = rx('3', '2026-12-21T10:00', [order({ events: [event({ at: '2026-12-21T10:00' })] }), order({ uuid: 'o2', events: [event({ uuid: 'q', at: '2026-12-21T11:00', by: 'Pharm' })] })]);
    expect(lastDispensed(two)).toEqual({ at: '2026-12-21T11:00', by: 'Pharm' });
  });
  it('C1, C2', () => {
    const o1 = order({ uuid: 'a', orderNumber: 'ORD-1', events: [event({ uuid: 'e1', at: '2026-12-21T10:00' })] });
    const o2 = order({ uuid: 'b', orderNumber: 'ORD-2', events: [event({ uuid: 'e2', at: '2026-12-21T11:00' })] });
    expect(chartOrders([o1, o2]).map((o) => o.uuid)).toEqual(['b', 'a']);
    expect(chartEvents([o1, o2]).map((x) => x.event.uuid)).toEqual(['e2', 'e1']);
  });
});

describe('dosage', () => {
  it('T1', () => {
    expect(dosageText(order().dosage)).toBe('1 Tablet · Oral · Thrice daily · for 7 days');
    expect(dosageText({ kind: 'simple', dose: 2.5, doseUnit: 'mL', route: null, frequency: 'Daily', duration: 1, durationUnit: 'd', asNeeded: true })).toBe('2.5 mL · Daily · for 1 day · as needed');
    expect(dosageText({ kind: 'simple', dose: null, doseUnit: null, route: 'Oral', frequency: null, duration: 2, durationUnit: 'wk', asNeeded: false })).toBe('Oral · for 2 weeks');
    expect(dosageText({ kind: 'freeText', text: 'one tablet when needed' })).toBe('one tablet when needed');
  });
});

describe('refusals', () => {
  const o = order();
  const ctx = { status: 'awaiting' as const, left: 1100, formulations: ['d1', 'd2'], order: o, substitutionTypes: ['t1'], substitutionReasons: ['r1'], providerUuid: 'prov' };
  const cand = { quantity: '11', drugUuid: 'd1', substitutionTypeUuid: null, substitutionReasonUuid: null };
  const fields = (c: typeof cand, x = ctx) => dispenseRefusals(c, x).map((r) => `${r.field}:${r.reason}`);
  it('R1', () => {
    expect(fields(cand)).toEqual([]);
    expect(['', 'abc', '0', '11.01', '12', '2.5'].map((q) => fields({ ...cand, quantity: q }))).toEqual([['quantity:required'], ['quantity:invalid'], ['quantity:zero'], ['quantity:overLeft'], ['quantity:overLeft'], []]);
    expect(fields({ ...cand, drugUuid: null })).toEqual(['drug:required']);
    expect(fields({ ...cand, drugUuid: 'zz' })).toContain('drug:invalid');
    expect(fields({ ...cand, drugUuid: 'd2' })).toEqual(['substitutionType:required', 'substitutionReason:required']);
    expect(fields({ ...cand, drugUuid: 'd2', substitutionTypeUuid: 'bad', substitutionReasonUuid: 'r1' })).toEqual(['substitutionType:invalid']);
    expect(fields({ ...cand, quantity: '' }, { ...ctx, status: 'declined' })).toEqual(['order:notDispensable']);
    expect(fields({ ...cand, quantity: '' }, { ...ctx, providerUuid: null })).toEqual(['provider:noProvider']);
    const none = order({ drug: null, concept: { uuid: 'k', name: 'Azithromycin' } });
    expect(isSubstitution(none, 'd2')).toBe(false);
    expect(isSubstitution(o, 'd2')).toBe(true);
    expect(isSubstitution(o, 'd1')).toBe(false);
    expect(fields({ ...cand, drugUuid: null }, { ...ctx, order: none })).toEqual(['drug:required']);
  });
  it('R2, F1', () => {
    expect(dispenseToSave({ ...cand, drugUuid: 'd2', substitutionTypeUuid: 't1', substitutionReasonUuid: 'r1' }, ctx)).toEqual({
      kind: 'dispensed', orderUuid: 'o1', patientUuid: 'p', drugUuid: 'd2', quantity: 1100, unitCode: 'TAB', dosageText: '1 Tablet · Oral · Thrice daily · for 7 days', substitution: { typeUuid: 't1', reasonUuid: 'r1' },
    });
    expect(dispenseToSave(cand, ctx).substitution).toBeNull();
    const meds = [{ uuid: 'b', name: 'beta', strength: null, active: true }, { uuid: 'a', name: 'Alpha', strength: null, active: true }, { uuid: 'd1', name: 'Old', strength: null, active: false }, { uuid: 'x', name: 'Gone', strength: null, active: false }];
    expect(formulationChoices(meds, o).map((m) => m.uuid)).toEqual(['a', 'b', 'd1']);
  });
  it('R3 to R6', () => {
    const c = { status: 'awaiting' as const, reasons: ['r'], providerUuid: 'p' };
    expect(pauseRefusals({ reasonUuid: null }, c)).toEqual([{ field: 'reason', reason: 'required' }]);
    expect(pauseRefusals({ reasonUuid: 'x' }, c)).toEqual([{ field: 'reason', reason: 'invalid' }]);
    expect(pauseRefusals({ reasonUuid: 'r' }, c)).toEqual([]);
    expect(pauseRefusals({ reasonUuid: 'r' }, { ...c, status: 'paused' })).toEqual([{ field: 'order', reason: 'notPausable' }]);
    expect(declineRefusals({ reasonUuid: 'r' }, { ...c, status: 'paused' })).toEqual([]);
    expect(declineRefusals({ reasonUuid: 'r' }, { ...c, status: 'declined' })).toEqual([{ field: 'order', reason: 'notDeclinable' }]);
    expect(declineRefusals({ reasonUuid: 'r' }, { ...c, providerUuid: null })).toEqual([{ field: 'provider', reason: 'noProvider' }]);
    expect(reasonChoices([{ uuid: '2', name: 'b', retired: false }, { uuid: '1', name: 'A', retired: false }, { uuid: '3', name: 'c', retired: true }]).map((r) => r.uuid)).toEqual(['1', '2']);
    expect(statusEventToSave('paused', { reasonUuid: 'r' }, order())).toEqual({ kind: 'paused', orderUuid: 'o1', patientUuid: 'p', drugUuid: 'd1', conceptUuid: null, reasonUuid: 'r' });
  });
  it('F3', () => {
    const o = order();
    const dispensed = (quantity: number) => ({ kind: 'dispensed' as const, quantity, unitCode: 'TAB' });
    expect(fulfillerAfter(o, dispensed(2100), TODAY, S)).toBe('COMPLETED');
    expect(fulfillerAfter(o, dispensed(1000), TODAY, S)).toBeNull();
    expect(fulfillerAfter(o, { kind: 'paused', quantity: null, unitCode: null }, TODAY, S)).toBe('ON_HOLD');
    expect(fulfillerAfter(o, { kind: 'declined', quantity: null, unitCode: null }, TODAY, S)).toBe('DECLINED');
    const paused = order({ events: [event({ kind: 'paused', quantity: null })] });
    expect(fulfillerAfter(paused, dispensed(500), TODAY, S)).toBeNull();
  });
});
