// Rules L1 to L3 of the spec through `src/clinical/lists.ts`: awaitingList, admittedList and
// releasedList (scenarios 5 to 7, and the orders after scenarios 8, 10 and 17). Pure. Not proven by
// planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { COMPARTMENTS, body, gone, held, ids, listFns, seed, type Body, type Compartment } from './module.mts';

const { awaitingList, admittedList, releasedList } = await listFns();

/** The same bodies, the other way round (so that an order kept from the input is caught). */
const reversed = (bs: Body[]): Body[] => [...bs].reverse();

describe('awaitingList (L1: awaiting, by notifiedAt, oldest first; ties by number)', () => {
  test('the starting list: MB-01 then MB-02 (scenario 5), whatever order it is handed in', () => {
    assert.deepEqual(ids(awaitingList(seed())), ['MB-01', 'MB-02']);
    assert.deepEqual(ids(awaitingList(reversed(seed()))), ['MB-01', 'MB-02']);
  });
  test('only awaiting bodies; across days; ties by number', () => {
    const bs = [
      body({ id: 'MB-24', notifiedAt: '2026-12-21T07:00' }),
      body({ id: 'MB-23', notifiedAt: '2026-12-20T23:00' }),
      body({ id: 'MB-22', notifiedAt: '2026-12-21T07:00' }),
      held('MB-21', 'MC-01', '2026-12-19T08:00', 'T-1', { notifiedAt: '2026-12-19T07:00' }),
      gone('MB-20', '2026-12-19T08:00', { notifiedAt: '2026-12-15T07:00' }),
    ];
    assert.deepEqual(ids(awaitingList(bs)), ['MB-23', 'MB-22', 'MB-24']);
  });
  test('ties by number, not by id as text (MB-99 before MB-100)', () => {
    const bs = [body({ id: 'MB-100', number: 100, notifiedAt: '2026-12-21T07:00' }), body({ id: 'MB-99', number: 99, notifiedAt: '2026-12-21T07:00' })];
    assert.deepEqual(ids(awaitingList(bs)), ['MB-99', 'MB-100']);
  });
});

describe("admittedList (L2: admitted, by compartment in the settings' order, unknown last, then admittedAt; ties by number)", () => {
  test('the starting list: MB-04, MB-03, MB-05, MB-07, MB-06, MB-08, MB-09, MB-10 (scenario 6)', () => {
    const want = ['MB-04', 'MB-03', 'MB-05', 'MB-07', 'MB-06', 'MB-08', 'MB-09', 'MB-10'];
    assert.deepEqual(ids(admittedList(seed(), COMPARTMENTS)), want);
    assert.deepEqual(ids(admittedList(reversed(seed()), COMPARTMENTS)), want);
  });
  test('after scenario 8: MB-01 in Compartment 3 after MB-06', () => {
    const bs = seed().map((b) => (b.id === 'MB-01' ? { ...b, status: 'admitted' as const, compartmentId: 'MC-03', admittedAt: '2026-12-21T10:30', tagNumber: 'T-1204' } : b));
    assert.deepEqual(ids(admittedList(bs, COMPARTMENTS)), ['MB-04', 'MB-03', 'MB-05', 'MB-07', 'MB-06', 'MB-01', 'MB-08', 'MB-09', 'MB-10']);
  });
  test('after scenario 16 (scenario 17): MB-13 in Compartment 2 after MB-07', () => {
    const bs = [...seed(), held('MB-13', 'MC-02', '2026-12-21T10:30', 'T-1300')];
    assert.deepEqual(ids(admittedList(bs, COMPARTMENTS)), ['MB-04', 'MB-03', 'MB-05', 'MB-07', 'MB-13', 'MB-06', 'MB-08', 'MB-09', 'MB-10']);
  });
  test("the settings' order, not the ids' order; a compartment not in the settings last; ties by number", () => {
    const cs: Compartment[] = [
      { id: 'Z', name: 'Z', capacity: 3 },
      { id: 'A', name: 'A', capacity: 3 },
    ];
    const bs = [
      held('MB-31', 'GONE', '2026-12-18T08:00'),
      held('MB-32', 'A', '2026-12-20T08:00'),
      held('MB-34', 'Z', '2026-12-21T08:00'),
      held('MB-33', 'Z', '2026-12-21T08:00'),
      held('MB-35', 'A', '2026-12-19T08:00'),
      body({ id: 'MB-36' }),
      gone('MB-37', '2026-12-20T08:00', { compartmentId: 'Z' }),
    ];
    assert.deepEqual(ids(admittedList(bs, cs)), ['MB-33', 'MB-34', 'MB-35', 'MB-32', 'MB-31']);
  });
});

describe('releasedList (L3: released, by releasedAt, newest first; ties by number, highest first)', () => {
  test('the starting list: MB-11 then MB-12 (scenario 7)', () => {
    assert.deepEqual(ids(releasedList(seed())), ['MB-11', 'MB-12']);
    assert.deepEqual(ids(releasedList(reversed(seed()))), ['MB-11', 'MB-12']);
  });
  test('after scenario 10: MB-03 (released now) first', () => {
    const bs = seed().map((b) => (b.id === 'MB-03' ? { ...b, status: 'released' as const, releasedAt: '2026-12-21T10:30' } : b));
    assert.deepEqual(ids(releasedList(bs)), ['MB-03', 'MB-11', 'MB-12']);
  });
  test('ties by number, highest first; only released bodies', () => {
    const bs = [
      gone('MB-41', '2026-12-20T08:00'),
      gone('MB-43', '2026-12-20T08:00'),
      gone('MB-42', '2026-12-20T08:00'),
      gone('MB-44', '2026-12-19T23:59'),
      gone('MB-45', '2026-12-21T00:00'),
      held('MB-46', 'MC-01', '2026-12-21T09:00'),
      body({ id: 'MB-47' }),
    ];
    assert.deepEqual(ids(releasedList(bs)), ['MB-45', 'MB-43', 'MB-42', 'MB-41', 'MB-44']);
  });
});

describe('pure: the list handed in is not changed', () => {
  test('awaitingList, admittedList and releasedList leave their input in its order', () => {
    const bs = reversed(seed());
    const before = ids(bs);
    awaitingList(bs);
    admittedList(bs, COMPARTMENTS);
    releasedList(bs);
    assert.deepEqual(ids(bs), before);
  });
});
