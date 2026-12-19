// Rule F3 of the spec through `src/clinical/fulfiller.ts`: fulfillerAfter (scenario 23's F3, and the
// steps of scenarios 4, 6, 7, 9 and 10). Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { BOX, SETTINGS, TABLET, TODAY, declined, dispensed, fulfillerFns, order, paused } from './module.mts';

const { fulfillerAfter } = await fulfillerFns();

const dispense = (quantity: number, unitCode: string = TABLET.code) => ({ kind: 'dispensed' as const, quantity, unitCode });
const PAUSE = { kind: 'paused' as const, quantity: null, unitCode: null };
const DECLINE = { kind: 'declined' as const, quantity: null, unitCode: null };

describe('fulfillerAfter (F3)', () => {
  test('a dispense that reaches authorised → COMPLETED (21 of 21)', () => assert.equal(fulfillerAfter(order(), dispense(2100), TODAY, SETTINGS), 'COMPLETED'));
  test('a dispense of the rest → COMPLETED (11 after 10, scenario 6)', () =>
    assert.equal(fulfillerAfter(order({ events: [dispensed(1000)] }), dispense(1100), TODAY, SETTINGS), 'COMPLETED'));
  test('a part dispense → null (10 of 21, scenario 4)', () => assert.equal(fulfillerAfter(order(), dispense(1000), TODAY, SETTINGS), null));
  test('a part dispense after a pause → null (scenario 9: 5 of 15)', () =>
    assert.equal(fulfillerAfter(order({ quantity: 1500, fulfillerStatus: 'ON_HOLD', events: [paused('2026-12-21T09:00')] }), dispense(500), TODAY, SETTINGS), null));
  test('the rest after that → COMPLETED (scenario 9: 10 more)', () =>
    assert.equal(
      fulfillerAfter(order({ quantity: 1500, events: [paused('2026-12-21T09:00'), dispensed(500, '2026-12-21T09:10')] }), dispense(1000), TODAY, SETTINGS),
      'COMPLETED',
    ));
  test('a pause → ON_HOLD (scenario 7)', () => assert.equal(fulfillerAfter(order(), PAUSE, TODAY, SETTINGS), 'ON_HOLD'));
  test('a pause of an order dispensed in part → ON_HOLD', () => assert.equal(fulfillerAfter(order({ events: [dispensed(1000)] }), PAUSE, TODAY, SETTINGS), 'ON_HOLD'));
  test('a decline → DECLINED (scenario 10)', () => assert.equal(fulfillerAfter(order(), DECLINE, TODAY, SETTINGS), 'DECLINED'));
  test('a decline of a paused order → DECLINED', () => assert.equal(fulfillerAfter(order({ events: [paused()] }), DECLINE, TODAY, SETTINGS), 'DECLINED'));
  test('the event comes after every existing event (a pause after a later-timed decline still pauses)', () =>
    assert.equal(fulfillerAfter(order({ events: [declined('2026-12-21T23:59')] }), PAUSE, TODAY, SETTINGS), 'ON_HOLD'));
  test('a dispense in another unit is not counted → null', () => assert.equal(fulfillerAfter(order(), dispense(2100, BOX.code), TODAY, SETTINGS), null));
  test('the refills count: 30 of 30 + 1 refill → null; 60 → COMPLETED', () => {
    assert.equal(fulfillerAfter(order({ quantity: 3000, refills: 1 }), dispense(3000), TODAY, SETTINGS), null);
    assert.equal(fulfillerAfter(order({ quantity: 3000, refills: 1 }), dispense(6000), TODAY, SETTINGS), 'COMPLETED');
  });
  test('an order stopped by the prescriber, a dispense in part → null (stopped is no status of F3)', () =>
    assert.equal(fulfillerAfter(order({ backendStatus: 'cancelled' }), dispense(500), TODAY, SETTINGS), null));
  test('an expired order, a dispense in part → null', () =>
    assert.equal(fulfillerAfter(order({ prescribedAt: '2026-09-01T10:00' }), dispense(500), TODAY, SETTINGS), null));
  test('the order\'s own fulfiller status is not what decides', () => {
    assert.equal(fulfillerAfter(order({ fulfillerStatus: 'ON_HOLD' }), dispense(500), TODAY, SETTINGS), null);
    assert.equal(fulfillerAfter(order({ fulfillerStatus: 'COMPLETED' }), PAUSE, TODAY, SETTINGS), 'ON_HOLD');
  });
});
