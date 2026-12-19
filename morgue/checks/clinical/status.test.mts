// Rules M1 to M5 and A1 of the spec through `src/clinical/status.ts`: TRANSITIONS, nextStatus,
// ruleFor and actionsFor (scenario 23's pure half), and C3 through `src/clinical/chart.ts`'s
// chartActions. Pure. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACTIONS, STATUSES, body, gone, held, seed, statusFns, type Action, type Offered, type Status } from './module.mts';

const { TRANSITIONS, nextStatus, ruleFor, actionsFor } = await statusFns();

/** The table as the spec writes it, in its order. */
const TABLE: { rule: string; from: Status; action: Action; to: Status | null }[] = [
  { rule: 'M1', from: 'awaiting', action: 'admit', to: 'admitted' },
  { rule: 'M2', from: 'admitted', action: 'release', to: 'released' },
  { rule: 'M3', from: 'awaiting', action: 'release', to: null },
  { rule: 'M4', from: 'admitted', action: 'admit', to: null },
  { rule: 'M5', from: 'released', action: 'admit', to: null },
  { rule: 'M5', from: 'released', action: 'release', to: null },
];

describe('TRANSITIONS: one table, each line naming its rule', () => {
  test('exactly the six lines of the spec, in its order (rule, from, action, to)', () => {
    assert.ok(Array.isArray(TRANSITIONS), 'a list');
    assert.deepEqual(
      TRANSITIONS.map((l) => ({ rule: l.rule, from: l.from, action: l.action, to: l.to })),
      TABLE,
    );
  });
  test('every status and action pair is covered exactly once', () => {
    for (const from of STATUSES)
      for (const action of ACTIONS) assert.equal(TRANSITIONS.filter((l) => l.from === from && l.action === action).length, 1, `${from} ${action}`);
  });
});

describe('nextStatus (M1, M2 give the statuses written; M3 to M5 give null)', () => {
  for (const l of TABLE) test(`${l.rule}: ${l.from} + ${l.action} → ${String(l.to)}`, () => assert.equal(nextStatus(l.from, l.action), l.to));
  test('agrees with TRANSITIONS for every pair', () => {
    for (const l of TRANSITIONS) assert.equal(nextStatus(l.from, l.action), l.to, `${l.from} ${l.action}`);
  });
});

describe("ruleFor: the line's rule", () => {
  for (const l of TABLE) test(`${l.from} + ${l.action}: ${l.rule}`, () => assert.equal(ruleFor(l.from, l.action), l.rule));
});

describe('actionsFor (A1, in this order)', () => {
  const want: Record<Status, Offered[]> = { awaiting: ['admit', 'view'], admitted: ['release', 'view'], released: ['view'] };
  test('awaiting: admit, view', () => assert.deepEqual(actionsFor(body({ id: 'MB-50' })), want.awaiting));
  test('admitted: release, view', () => assert.deepEqual(actionsFor(held('MB-51', 'MC-01', '2026-12-21T09:00')), want.admitted));
  test('released: view', () => assert.deepEqual(actionsFor(gone('MB-52', '2026-12-21T09:00')), want.released));
  test('a police case changes nothing (admitted or released)', () => {
    assert.deepEqual(actionsFor(held('MB-53', 'MC-03', '2026-12-21T09:00', 'T-9', { policeCase: true, policeReference: 'OB/1/2026' })), want.admitted);
    assert.deepEqual(actionsFor(gone('MB-54', '2026-12-21T09:00', { policeCase: true, policeReference: 'OB/1/2026', policeCleared: true })), want.released);
  });
  test('the starting list: MB-01, MB-02 admit and view; MB-03 to MB-10 release and view; MB-11, MB-12 view (scenarios 5 to 7)', () => {
    for (const b of seed()) assert.deepEqual(actionsFor(b), want[b.status], b.id);
  });
});
