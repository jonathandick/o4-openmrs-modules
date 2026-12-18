// The second-stage rule C6 with the clock set: amendment 1's scenario 38 (rule E5, the clock
// stops at the ending), and the approved scenario 16, whose "After 'Birth recorded'" the
// amendment reads as "after the record is ended with a birth".
//
// `secondStageAlert(parity, pushingBeganAt, now, endedAt?)` of `src/clinical/second-stage.ts`
// (name fixed by these checks, ../README.md) gives the time the alert was raised, or nothing.
// Planted fault 32 must turn this file red.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { at, hhmm, loadClinical, type SecondStageAlert } from './amendment-1.mts';

const secondStageAlert = (await loadClinical('second-stage.ts'))['secondStageAlert'] as SecondStageAlert;

const none = (r: ReturnType<SecondStageAlert>, what: string) =>
  assert.ok(r === null || r === undefined || r === false, `${what}: no second-stage alert (got ${String(r)})`);
const raisedAt = (r: ReturnType<SecondStageAlert>, time: string, what: string) =>
  assert.equal(typeof r === 'number' ? hhmm(r) : r, time, `${what}: the alert, raised at ${time}`);

describe('Scenario 38: the second-stage clock stops at a transfer', () => {
  test('parity 0, pushing at 09:00, no ending: the alert raised at 12:00 shows at 12:30', () => {
    raisedAt(secondStageAlert(0, at('09:00'), at('12:30')), '12:00', 'open record');
  });
  test('transferred at 11:10: at 12:30 there is no second-stage alert', () => {
    none(secondStageAlert(0, at('09:00'), at('12:30'), at('11:10')), 'transferred at 11:10');
    none(secondStageAlert(0, at('09:00'), at('18:00'), at('11:10')), 'transferred at 11:10, clock at 18:00');
  });
  test('transferred at 12:10: the alert raised at 12:00 is still shown', () => {
    raisedAt(secondStageAlert(0, at('09:00'), at('12:30'), at('12:10')), '12:00', 'transferred at 12:10');
    raisedAt(secondStageAlert(0, at('09:00'), at('20:00'), at('12:10')), '12:00', 'transferred at 12:10, clock at 20:00');
  });
});

describe('Scenario 16 (as amendment 1 reads it): second stage', () => {
  test('parity 0, pushing at 12:00: none at 14:59, the alert at 15:00', () => {
    none(secondStageAlert(0, at('12:00'), at('14:59')), 'parity 0 at 14:59');
    raisedAt(secondStageAlert(0, at('12:00'), at('15:00')), '15:00', 'parity 0 at 15:00');
  });
  test('parity 1 (and 3), pushing at 12:00: none at 13:59, the alert at 14:00', () => {
    for (const parity of [1, 3]) {
      none(secondStageAlert(parity, at('12:00'), at('13:59')), `parity ${String(parity)} at 13:59`);
      raisedAt(secondStageAlert(parity, at('12:00'), at('14:00')), '14:00', `parity ${String(parity)} at 14:00`);
    }
  });
  test('ended with a birth at 13:30: none at any time', () => {
    for (const t of ['13:31', '15:00', '20:00']) {
      none(secondStageAlert(0, at('12:00'), at(t), at('13:30')), `birth at 13:30, clock at ${t}`);
    }
  });
});
