// Rules L1 and L2 (`sortEvents`, `pageOf` in src/clinical/list.ts), from the spec's table "The list",
// scenario 17's tie and the pure part of scenario 9. No browser, no backend. Not proven by planted
// faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { event, ids, pageOf, sortEvents, timeOf, secondsOf, type AuditEvent } from './module.mts';

describe('L1: newest first', () => {
  test('by time, newest first, to the second', () => {
    const es = [
      event({ id: 'b', at: '2026-12-19T10:00:00' }),
      event({ id: 'a', at: '2026-12-19T10:00:01' }),
      event({ id: 'c', at: '2026-12-18T23:59:59' }),
      event({ id: 'd', at: '2027-01-01T00:00:00' }),
    ];
    assert.deepEqual(ids(sortEvents(es)), ['d', 'a', 'b', 'c']);
  });
  test('the same time to the second: by event id, A to Z (scenario 17)', () => {
    const at = '2026-12-19T10:18:00';
    // Ids of one case only: "A to Z" between upper and lower case is not said (see ../README.md).
    const es = [
      event({ id: 'observation:o-1:created', at }),
      event({ id: 'encounter:e-1:created', at }),
      event({ id: 'patient:p-1:changed', at }),
      event({ id: 'encounter:e-1:changed', at }),
    ];
    assert.deepEqual(ids(sortEvents(es)), ['encounter:e-1:changed', 'encounter:e-1:created', 'observation:o-1:created', 'patient:p-1:changed']);
    const mocked = [event({ id: 'MOCK-E03', at }), event({ id: 'MOCK-E02', at })];
    assert.deepEqual(ids(sortEvents(mocked)), ['MOCK-E02', 'MOCK-E03']);
  });
  test('the tie is broken by id even against the order handed in, and time still comes first', () => {
    const es = [
      event({ id: 'z', at: '2026-12-19T10:00:00' }),
      event({ id: 'y', at: '2026-12-19T09:00:00' }),
      event({ id: 'a', at: '2026-12-19T10:00:00' }),
    ];
    assert.deepEqual(ids(sortEvents(es)), ['a', 'z', 'y']);
  });
  test('the same events in any order give the same list', () => {
    const es = [
      event({ id: 'p', at: '2026-12-19T08:00:00' }),
      event({ id: 'q', at: '2026-12-19T08:00:00' }),
      event({ id: 'r', at: '2026-12-19T07:00:00' }),
      event({ id: 's', at: '2026-12-19T09:00:00' }),
    ];
    const want = ['s', 'p', 'q', 'r'];
    assert.deepEqual(ids(sortEvents(es)), want);
    assert.deepEqual(ids(sortEvents([...es].reverse())), want);
  });
  test('no events: none', () => {
    assert.deepEqual(sortEvents([]), []);
  });
});

/** n events, newest first, a minute apart. */
function many(n: number): AuditEvent[] {
  const start = secondsOf('2026-12-19T10:00:00');
  return Array.from({ length: n }, (_, i) => event({ id: `ev-${String(i + 1).padStart(3, '0')}`, at: timeOf(start - i * 60) }));
}

describe('L2: pages', () => {
  const eighteen = many(18);

  test('pageSize 10, page 1 of 18: 1 to 10 (scenario 9)', () => {
    const p = pageOf(eighteen, 1, 10);
    assert.deepEqual(ids(p.events), ids(eighteen.slice(0, 10)));
    assert.deepEqual({ page: p.page, pages: p.pages, first: p.first, last: p.last, total: p.total }, { page: 1, pages: 2, first: 1, last: 10, total: 18 });
  });

  test('pageSize 10, page 2: 11 to 18 (scenario 9)', () => {
    const p = pageOf(eighteen, 2, 10);
    assert.deepEqual(ids(p.events), ids(eighteen.slice(10)));
    assert.deepEqual({ page: p.page, pages: p.pages, first: p.first, last: p.last, total: p.total }, { page: 2, pages: 2, first: 11, last: 18, total: 18 });
  });

  test('pageSize 25: all 18 on page 1', () => {
    const p = pageOf(eighteen, 1, 25);
    assert.equal(p.events.length, 18);
    assert.deepEqual({ page: p.page, pages: p.pages, first: p.first, last: p.last, total: p.total }, { page: 1, pages: 1, first: 1, last: 18, total: 18 });
  });

  test('the order handed in is kept', () => {
    const reversed = [...eighteen].reverse();
    assert.deepEqual(ids(pageOf(reversed, 1, 5).events), ids(reversed.slice(0, 5)));
  });

  test('a page past the last gives the last (scenario 9)', () => {
    const p = pageOf(eighteen, 3, 10);
    assert.equal(p.page, 2);
    assert.equal(p.first, 11);
    assert.equal(p.last, 18);
    assert.deepEqual(ids(p.events), ids(eighteen.slice(10)));
    assert.equal(pageOf(eighteen, 99, 10).page, 2);
  });

  test('a page below 1 gives the first', () => {
    for (const page of [0, -1]) {
      const p = pageOf(eighteen, page, 10);
      assert.equal(p.page, 1, `page ${String(page)}`);
      assert.equal(p.first, 1);
      assert.equal(p.last, 10);
    }
  });

  test('an exact number of pages: no empty last page', () => {
    const twenty = many(20);
    const p = pageOf(twenty, 2, 10);
    assert.deepEqual({ page: p.page, pages: p.pages, first: p.first, last: p.last, total: p.total }, { page: 2, pages: 2, first: 11, last: 20, total: 20 });
    assert.equal(pageOf(twenty, 3, 10).page, 2);
  });

  test('no event: page 1 of 0, showing nothing, first and last 0', () => {
    for (const page of [1, 0, 5]) {
      const p = pageOf([], page, 25);
      assert.deepEqual(p, { events: [], page: 1, pages: 0, first: 0, last: 0, total: 0 }, `page ${String(page)}`);
    }
  });

  test('pageSize 0, 101, 2.5, missing, or not a number counts as 25 (scenario 9)', () => {
    const forty = many(40);
    for (const size of [0, 101, 2.5, undefined, null, -10, Number.NaN, 'ten']) {
      const p = pageOf(forty, 1, size);
      assert.equal(p.events.length, 25, `pageSize ${String(size)}`);
      assert.equal(p.pages, 2, `pageSize ${String(size)}`);
      assert.equal(p.last, 25, `pageSize ${String(size)}`);
    }
  });

  test('pageSize 1 and 100 are taken', () => {
    const forty = many(40);
    const one = pageOf(forty, 3, 1);
    assert.deepEqual({ page: one.page, pages: one.pages, first: one.first, last: one.last }, { page: 3, pages: 40, first: 3, last: 3 });
    assert.deepEqual(ids(one.events), ['ev-003']);
    const hundred = pageOf(forty, 1, 100);
    assert.equal(hundred.events.length, 40);
    assert.equal(hundred.pages, 1);
  });
});
