// The status of an order, rules T1 to T6 of the spec, through what the spec's interface gives
// `src/clinical/status.ts`: TRANSITIONS and nextStatus. Pure: no browser, no clock. Not proven by
// planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { nextStatus, specText, TRANSITIONS, type Action, type Status } from './module.mts';

const statuses: Status[] = ['ordered', 'inProgress', 'done', 'notDone'];
const actions: Action[] = ['start', 'recordResult', 'notDone'];
const rules = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];

// The spec's table, each line with a single "from". T5 ("Done or Not done", "any") is one rule over
// two states and three actions; how many lines it takes in TRANSITIONS is not fixed (see
// ../README.md, "Where the spec was unclear"), so it is checked line by line below.
const single = [
  { rule: 'T1', from: 'ordered', action: 'start', to: 'inProgress' },
  { rule: 'T2', from: 'inProgress', action: 'recordResult', to: 'done' },
  { rule: 'T3', from: 'ordered', action: 'notDone', to: 'notDone' },
  { rule: 'T4', from: 'inProgress', action: 'notDone', to: 'notDone' },
  { rule: 'T6', from: 'ordered', action: 'recordResult', to: null },
] as const;

describe('TRANSITIONS', () => {
  test('the spec has these rules', () => {
    for (const r of rules) assert.match(specText, new RegExp(`\\| ${r} \\|`), `the spec's table has ${r}`);
  });

  test('is an array naming every rule T1 to T6, and no other', () => {
    assert.ok(Array.isArray(TRANSITIONS), 'status.ts exports TRANSITIONS, an array');
    assert.deepEqual([...new Set(TRANSITIONS.map((l) => l.rule))].sort(), rules);
  });

  test('every line names a known state and action, and a known state or null', () => {
    for (const l of TRANSITIONS) {
      assert.ok(statuses.includes(l.from), `${l.rule}: from ${String(l.from)}`);
      assert.ok(actions.includes(l.action), `${l.rule}: action ${String(l.action)}`);
      assert.ok(l.to === null || statuses.includes(l.to), `${l.rule}: to ${String(l.to)}`);
    }
  });

  for (const s of single) {
    test(`${s.rule} reads as the spec's line: ${s.from}, ${s.action} → ${String(s.to)}`, () => {
      const lines = TRANSITIONS.filter((l) => l.rule === s.rule);
      assert.equal(lines.length, 1, `one line for ${s.rule}`);
      assert.deepEqual({ ...lines[0] }, { ...s });
    });
  }

  test('T5: every line is from done or not done and refuses', () => {
    const lines = TRANSITIONS.filter((l) => l.rule === 'T5');
    assert.ok(lines.length >= 1, 'at least one line for T5');
    for (const l of lines) {
      assert.ok(l.from === 'done' || l.from === 'notDone', `T5 from ${l.from}`);
      assert.equal(l.to, null, `T5 ${l.from} ${l.action} refuses`);
    }
  });

  test('no two lines for the same state and action', () => {
    const keys = TRANSITIONS.map((l) => `${l.from} ${l.action}`);
    assert.equal(new Set(keys).size, keys.length, keys.join(', '));
  });

  test('no line leaves done or not done', () => {
    for (const l of TRANSITIONS) if (l.from === 'done' || l.from === 'notDone') assert.equal(l.to, null, `${l.rule}: ${l.from} ${l.action}`);
  });
});

describe('nextStatus', () => {
  test('T1: ordered, start → in progress', () => assert.equal(nextStatus('ordered', 'start'), 'inProgress'));
  test('T2: in progress, record result → done', () => assert.equal(nextStatus('inProgress', 'recordResult'), 'done'));
  test('T3: ordered, not done → not done', () => assert.equal(nextStatus('ordered', 'notDone'), 'notDone'));
  test('T4: in progress, not done → not done', () => assert.equal(nextStatus('inProgress', 'notDone'), 'notDone'));

  for (const from of ['done', 'notDone'] as const) {
    for (const action of actions) {
      test(`T5: ${from}, ${action} → refused`, () => assert.equal(nextStatus(from, action), null));
    }
  }

  test('T6: ordered, record result → refused', () => assert.equal(nextStatus('ordered', 'recordResult'), null));

  test('agrees with every line of TRANSITIONS', () => {
    for (const l of TRANSITIONS) assert.equal(nextStatus(l.from, l.action), l.to, `${l.rule}: ${l.from} ${l.action}`);
  });
});
