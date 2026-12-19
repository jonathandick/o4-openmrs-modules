// Rules O1 to O4 of the spec (scenario 9's three orders; an order with no drug; DISCONTINUE; an end
// before the day; an end exactly at 00:00), through what its interface gives
// `src/clinical/orders.ts`: ordersOnDay(orders, day) and orderKind(order). Pure. Not proven by
// planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { A, B, C, D, E, F, G, H, J, order, orderKind, ordersOnDay, today } from './module.mts';

const ids = (os: { id: string }[]): string[] => os.map((o) => o.id);

describe('O1: an order is on a day when its period overlaps the day', () => {
  test("scenario 9: E (started 09:00 today) and F (ends 12:00 today) are on today's page; G (starts tomorrow 08:00) is not", () => {
    const on = ids(ordersOnDay([E, F, G], today));
    assert.ok(on.includes(E.id), 'E');
    assert.ok(on.includes(F.id), 'F');
    assert.ok(!on.includes(G.id), 'not G');
  });
  test("G is on the next day's page", () => assert.deepEqual(ids(ordersOnDay([G], '2026-12-19')), [G.id]));
  test('an order started days before, with no end, is on the page', () => {
    assert.deepEqual(ids(ordersOnDay([order('x', { start: '2026-11-01T08:00' })], today)), ['x']);
  });
  test('an order whose action is DISCONTINUE is never on the page, though its period overlaps', () => {
    assert.deepEqual(ordersOnDay([order('x', { discontinue: true })], today), []);
    assert.deepEqual(ordersOnDay([order('x', { discontinue: true, end: '2026-12-18T15:00' })], today), []);
  });
  test('an end before the day: not on the page', () => {
    assert.deepEqual(ordersOnDay([order('x', { end: '2026-12-17T23:59' })], today), []);
    assert.deepEqual(ordersOnDay([order('x', { start: '2026-12-10T08:00', end: '2026-12-12T08:00' })], today), []);
  });
  test("an end exactly at the day's 00:00: not on the page (the end must be after it), but on the day before", () => {
    const o = order('x', { end: '2026-12-18T00:00' });
    assert.deepEqual(ordersOnDay([o], today), []);
    assert.deepEqual(ids(ordersOnDay([o], '2026-12-17')), ['x']);
  });
  test("an end one minute after the day's 00:00: on the page", () => {
    assert.deepEqual(ids(ordersOnDay([order('x', { end: '2026-12-18T00:01' })], today)), ['x']);
  });
  test("a start exactly at the next day's 00:00: not on the page (the start must be before it), but on the next day", () => {
    const o = order('x', { start: '2026-12-19T00:00' });
    assert.deepEqual(ordersOnDay([o], today), []);
    assert.deepEqual(ids(ordersOnDay([o], '2026-12-19')), ['x']);
  });
  test('a start at 23:59 of the day: on the page', () => {
    assert.deepEqual(ids(ordersOnDay([order('x', { start: '2026-12-18T23:59' })], today)), ['x']);
  });
  test('a start exactly at the day’s 00:00: on the page', () => {
    assert.deepEqual(ids(ordersOnDay([order('x', { start: '2026-12-18T00:00', end: '2026-12-18T00:30' })], today)), ['x']);
  });
  test('as-needed and no-set-times orders are on the page by the same rule', () => {
    assert.deepEqual(ids(ordersOnDay([D, H], today)).sort(), [D.id, H.id].sort());
    assert.deepEqual(ordersOnDay([{ ...D, end: '2026-12-17T12:00' }, { ...H, start: '2026-12-20T08:00' }], today), []);
  });
  test('no order: none on the page', () => assert.deepEqual(ordersOnDay([], today), []));
});

describe('O3: rows by drug name, A to Z, ignoring case; the same name, earlier start first', () => {
  test("scenario 3: Amlodipine, Amoxicillin, Atenolol, whatever the order given", () => {
    assert.deepEqual(ids(ordersOnDay([A, C, B], today)), [B.id, A.id, C.id]);
    assert.deepEqual(ids(ordersOnDay([C, B, A], today)), [B.id, A.id, C.id]);
  });
  test('scenario 9 with A, B, C: Advil, Allegra, Amlodipine, Amoxicillin, Atenolol (Azithromycin not on the day)', () => {
    assert.deepEqual(ids(ordersOnDay([A, B, C, E, F, G], today)), [E.id, F.id, B.id, A.id, C.id]);
  });
  test('case is ignored', () => {
    const os = [order('t', { name: 'ATENOLOL 50mg' }), order('m', { name: 'amoxicillin 500mg' }), order('l', { name: 'Amlodipine 5mg' })];
    assert.deepEqual(ids(ordersOnDay(os, today)), ['l', 'm', 't']);
  });
  test("an order with no drug is sorted by its concept's name, as handed in as its name", () => {
    const os = [order('drug', { name: 'Ceftriaxone 1g' }), order('concept', { name: 'Benzylpenicillin' })];
    assert.deepEqual(ids(ordersOnDay(os, today)), ['concept', 'drug']);
  });
  test('the same name: the earlier start first, whatever the order given', () => {
    const later = order('later', { name: 'Amoxicillin 500mg', start: '2026-12-18T06:00' });
    const earlier = order('earlier', { name: 'amoxicillin 500mg', start: '2026-12-16T09:00' });
    assert.deepEqual(ids(ordersOnDay([later, earlier], today)), ['earlier', 'later']);
    assert.deepEqual(ids(ordersOnDay([earlier, later], today)), ['earlier', 'later']);
  });
  test('as-needed and no-set-times orders are sorted with the others by name', () => {
    assert.deepEqual(ids(ordersOnDay([J, H, D, A, B, C], today)), [D.id, J.id, B.id, A.id, H.id, C.id]);
  });
});

describe('O2: the kind of an order', () => {
  test('as needed whenever it is marked so, whatever its frequency', () => {
    assert.equal(orderKind(D), 'asNeeded');
    assert.equal(orderKind({ ...D, perDay: null, frequency: null }), 'asNeeded');
    assert.equal(orderKind({ ...D, perDay: 1, frequency: 'Once daily' }), 'asNeeded');
    assert.equal(orderKind({ ...D, perDay: 5 }), 'asNeeded');
  });
  for (const perDay of [1, 2, 3, 4, 6, 8, 12, 24]) {
    test(`scheduled with ${String(perDay)} a day (a line of DUE_TIMES)`, () => assert.equal(orderKind(order('x', { perDay })), 'scheduled'));
  }
  test('scenario 3: A, B and C are scheduled; "Every twelve hours" (2 a day) too', () => {
    for (const o of [A, B, C, J]) assert.equal(orderKind(o), 'scheduled', o.name);
    assert.equal(orderKind(order('x', { frequency: 'Every twelve hours', perDay: 2 })), 'scheduled');
  });
  test('no set times with no frequency', () => assert.equal(orderKind(order('x', { frequency: null, perDay: null })), 'noSetTimes'));
  test('no set times for free-text dosing (scenario 11)', () => assert.equal(orderKind(H), 'noSetTimes'));
  for (const perDay of [5, 0.5, 1 / 7, 48, 0]) {
    test(`no set times with ${String(perDay)} a day (not in the table)`, () => assert.equal(orderKind(order('x', { perDay })), 'noSetTimes'));
  }
});

describe('O4: nothing is worked out from what an order lacks or from free text', () => {
  test('a free-text order is handed back as it was, with its dosing instructions', () => {
    const [h] = ordersOnDay([H], today);
    assert.deepEqual(h, H);
  });
  test('free text that names a frequency is still no set times', () => {
    assert.equal(orderKind(order('x', { frequency: null, perDay: null, instructions: 'Made-up: 1 tablet every 6 hours' })), 'noSetTimes');
  });
  test('an order with no dose, unit or route keeps what it has', () => {
    const o = order('x', { dose: null, doseUnit: null, route: null });
    assert.deepEqual(ordersOnDay([o], today), [o]);
    assert.equal(orderKind(o), 'scheduled');
  });
});
