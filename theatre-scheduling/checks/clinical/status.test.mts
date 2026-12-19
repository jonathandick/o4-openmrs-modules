// Rules S1 to S8, I1, RB1 and A1 of the spec through `src/clinical/status.ts`: TRANSITIONS,
// nextStatus and actionsFor (scenario 25's pure half, scenario 8's lists). Pure: "today" is handed
// in. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACTIONS, D, STATUSES, addDays, booking, seed, statusFns, type Action, type Offered, type Status, type Transition } from './module.mts';

const { TRANSITIONS, nextStatus, actionsFor } = await statusFns();

/** The status each action gives from each status, as S1 to S8 write it. */
const EXPECTED: Record<Status, Record<Action, Status | null>> = {
  booked: { intoTheatre: 'inTheatre', outOfTheatre: null, postpone: 'postponed', cancel: 'cancelled' },
  inTheatre: { intoTheatre: null, outOfTheatre: 'done', postpone: null, cancel: null },
  done: { intoTheatre: null, outOfTheatre: null, postpone: null, cancel: null },
  postponed: { intoTheatre: null, outOfTheatre: null, postpone: null, cancel: null },
  cancelled: { intoTheatre: null, outOfTheatre: null, postpone: null, cancel: null },
};
/** Which rule decides each status and action. */
const RULE: Record<Status, Record<Action, string>> = {
  booked: { intoTheatre: 'S1', outOfTheatre: 'S7', postpone: 'S3', cancel: 'S4' },
  inTheatre: { intoTheatre: 'S8', outOfTheatre: 'S2', postpone: 'S5', cancel: 'S5' },
  done: { intoTheatre: 'S6', outOfTheatre: 'S6', postpone: 'S6', cancel: 'S6' },
  postponed: { intoTheatre: 'S6', outOfTheatre: 'S6', postpone: 'S6', cancel: 'S6' },
  cancelled: { intoTheatre: 'S6', outOfTheatre: 'S6', postpone: 'S6', cancel: 'S6' },
};

const list = <T,>(x: T | T[]): T[] => (Array.isArray(x) ? x : [x]);
/** Each line of TRANSITIONS opened into single (from, action) pairs (a line may name several: see ../README.md). */
const pairs = (t: Transition[]): { rule: string; from: Status; action: Action; to: Status | null }[] =>
  t.flatMap((l) => list(l.from).flatMap((from) => list(l.action).map((action) => ({ rule: l.rule, from, action, to: l.to }))));

describe('TRANSITIONS: one table, each line naming its rule', () => {
  test('is a list of lines, each with rule, from, action and to', () => {
    assert.ok(Array.isArray(TRANSITIONS) && TRANSITIONS.length >= 8);
    for (const l of TRANSITIONS) {
      assert.match(l.rule, /^S[1-8]$/, `rule ${String(l.rule)}`);
      for (const f of list(l.from)) assert.ok(STATUSES.includes(f), `from ${String(f)}`);
      for (const a of list(l.action)) assert.ok(ACTIONS.includes(a), `action ${String(a)}`);
      assert.ok(l.to === null || STATUSES.includes(l.to), `to ${String(l.to)}`);
    }
  });
  test('every rule S1 to S8 has a line', () => {
    assert.deepEqual([...new Set(TRANSITIONS.map((l) => l.rule))].sort(), ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8']);
  });
  const given: [string, Status, Action, Status][] = [
    ['S1', 'booked', 'intoTheatre', 'inTheatre'],
    ['S2', 'inTheatre', 'outOfTheatre', 'done'],
    ['S3', 'booked', 'postpone', 'postponed'],
    ['S4', 'booked', 'cancel', 'cancelled'],
  ];
  for (const [rule, from, action, to] of given) {
    test(`${rule}: { rule: '${rule}', from: '${from}', action: '${action}', to: '${to}' }, alone under its rule`, () => {
      assert.deepEqual(
        TRANSITIONS.filter((l) => l.rule === rule).map((l) => ({ rule: l.rule, from: l.from, action: l.action, to: l.to })),
        [{ rule, from, action, to }],
      );
    });
  }
  test('S5 to S8 are refusals: to is null', () => {
    for (const l of TRANSITIONS.filter((x) => ['S5', 'S6', 'S7', 'S8'].includes(x.rule))) assert.equal(l.to, null, l.rule);
  });
  test('the lines cover exactly the status and action pairs each rule names, no pair twice', () => {
    const got = pairs(TRANSITIONS).map((p) => `${p.from} ${p.action} ${p.rule}`);
    assert.equal(new Set(got).size, got.length, 'no pair twice');
    const want = STATUSES.flatMap((s) => ACTIONS.map((a) => `${s} ${a} ${RULE[s][a]}`));
    assert.deepEqual([...got].sort(), [...want].sort());
  });
});

describe('nextStatus (S1 to S8)', () => {
  for (const from of STATUSES) {
    for (const action of ACTIONS) {
      const to = EXPECTED[from][action];
      test(`${RULE[from][action]}: ${from}, ${action}: ${String(to)}`, () => assert.equal(nextStatus(from, action), to));
    }
  }
  test('agrees with TRANSITIONS line by line', () => {
    for (const p of pairs(TRANSITIONS)) assert.equal(nextStatus(p.from, p.action), p.to, `${p.rule} ${p.from} ${p.action}`);
  });
});

describe('actionsFor (A1, I1, RB1)', () => {
  const today = D;
  const cases: [string, Partial<Parameters<typeof booking>[0]>, Offered[]][] = [
    ['Booked, dated today', { status: 'booked', date: today }, ['intoTheatre', 'postpone', 'cancel', 'view']],
    ['Booked, dated tomorrow (I1)', { status: 'booked', date: addDays(today, 1) }, ['postpone', 'cancel', 'view']],
    ['Booked, dated three days ago (I1, F3)', { status: 'booked', date: addDays(today, -3) }, ['postpone', 'cancel', 'view']],
    ['Booked, dated yesterday, starting at 23:30 and running into today', { status: 'booked', date: addDays(today, -1), start: '23:30', durationMinutes: 120 }, ['postpone', 'cancel', 'view']],
    ['In theatre, dated today', { status: 'inTheatre', date: today }, ['outOfTheatre', 'view']],
    ['In theatre, dated yesterday', { status: 'inTheatre', date: addDays(today, -1) }, ['outOfTheatre', 'view']],
    ['Done', { status: 'done' }, ['view']],
    ['Cancelled', { status: 'cancelled' }, ['view']],
    ['Cancelled, dated tomorrow', { status: 'cancelled', date: addDays(today, 1) }, ['view']],
    ['Postponed, not rebooked (RB1)', { status: 'postponed', rebookedAs: null }, ['rebook', 'view']],
    ['Postponed, dated tomorrow, not rebooked', { status: 'postponed', date: addDays(today, 1), rebookedAs: null }, ['rebook', 'view']],
    ['Postponed and rebooked (RB1)', { status: 'postponed', rebookedAs: 'TB-13' }, ['view']],
    ['Booked, itself a rebooking (rebookedFrom), dated today', { status: 'booked', rebookedFrom: 'TB-07' }, ['intoTheatre', 'postpone', 'cancel', 'view']],
  ];
  for (const [what, x, want] of cases) {
    test(`${what}: ${want.join(', ')}`, () => assert.deepEqual(actionsFor(booking({ id: 'TB-50', ...x }), today), want));
  }
  test('scenario 8: the starting list on 21 Dec 2026', () => {
    const got = Object.fromEntries(seed().map((b) => [b.id, actionsFor(b, today)]));
    const both: Offered[] = ['intoTheatre', 'postpone', 'cancel', 'view'];
    const other: Offered[] = ['postpone', 'cancel', 'view'];
    assert.deepEqual(got, {
      'TB-01': ['view'],
      'TB-02': ['outOfTheatre', 'view'],
      'TB-03': both,
      'TB-04': both,
      'TB-05': ['view'],
      'TB-06': both,
      'TB-07': ['rebook', 'view'],
      'TB-08': ['view'],
      'TB-09': both,
      'TB-10': other,
      'TB-11': other,
      'TB-12': other,
    });
  });
  test('"today" is handed in: TB-10 offers Into theatre on 22 Dec', () => {
    assert.deepEqual(actionsFor(seed().find((b) => b.id === 'TB-10')!, addDays(today, 1)), ['intoTheatre', 'postpone', 'cancel', 'view']);
  });
});
