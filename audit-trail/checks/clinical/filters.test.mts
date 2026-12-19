// Rules F1 to F5 and U1 (`filterEvents`, `dateRangeRefusal`, `usersIn` in src/clinical/filters.ts),
// from the spec's table "Filters", scenario 17's edges and the pure part of scenario 7. No browser,
// no backend. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { dateRangeRefusal, event, filterEvents, ids, noFilter, usersIn, type AuditEvent, type Filters, type UserRef } from './module.mts';

const ann: UserRef = { id: 'u-ann', name: 'Ann Testuser', username: 'ann.test' };
const bo: UserRef = { id: 'u-bo', name: 'Bo Testuser', username: 'bo.test' };

const imara = { id: 'p-1', name: 'Imara Testpatient', identifier: 'TEST-2001' };
const tumaini = { id: 'p-2', name: 'Tumaini Testpatient', identifier: 'TEST-2002' };
const noId = { id: 'p-3', name: 'Zuri Testpatient', identifier: null };

const f = (x: Partial<Filters>): Filters => ({ ...noFilter, ...x });

// Kept in a set order, newest first, so that "the order handed in" is checked.
const list: AuditEvent[] = [
  event({ id: 'a', at: '2026-12-19T23:59:59', user: ann, action: 'created', patient: imara }),
  event({ id: 'b', at: '2026-12-19T00:00:00', user: bo, action: 'changed', patient: tumaini }),
  event({ id: 'c', at: '2026-12-18T23:59:59', user: null, action: 'voided', patient: imara }),
  event({ id: 'd', at: '2026-12-18T12:00:00', user: ann, action: 'loggedIn', patient: null, record: null, location: 'Made-up Ward' }),
  event({ id: 'e', at: '2026-12-18T00:00:00', user: bo, action: 'loginFailed', patient: null, record: null }),
  event({ id: 'g', at: '2026-12-17T08:00:00', user: ann, action: 'voided', patient: noId }),
];

describe('F1: user', () => {
  test('none chosen: every event', () => {
    assert.deepEqual(ids(filterEvents(list, noFilter)), ['a', 'b', 'c', 'd', 'e', 'g']);
  });
  test('one chosen: only events whose user has that id; an event with no user left out (scenario 17)', () => {
    assert.deepEqual(ids(filterEvents(list, f({ user: 'u-ann' }))), ['a', 'd', 'g']);
    assert.deepEqual(ids(filterEvents(list, f({ user: 'u-bo' }))), ['b', 'e']);
  });
  test('a user of no event: nothing', () => {
    assert.deepEqual(filterEvents(list, f({ user: 'u-nobody' })), []);
  });
  test('matched by id, not by name', () => {
    const sameName = event({ id: 'x', user: { id: 'u-other', name: ann.name, username: 'ann.other' } });
    assert.deepEqual(ids(filterEvents([sameName, ...list], f({ user: 'u-ann' }))), ['a', 'd', 'g']);
  });
});

describe('F2: patient text', () => {
  test('empty or only spaces: every event, logins too', () => {
    assert.deepEqual(ids(filterEvents(list, f({ patient: '' }))), ['a', 'b', 'c', 'd', 'e', 'g']);
    assert.deepEqual(ids(filterEvents(list, f({ patient: '   ' }))), ['a', 'b', 'c', 'd', 'e', 'g']);
  });
  test('the name contains it, ignoring case; logins left out (scenario 17)', () => {
    assert.deepEqual(ids(filterEvents(list, f({ patient: 'tumaini' }))), ['b']);
    assert.deepEqual(ids(filterEvents(list, f({ patient: 'IMARA' }))), ['a', 'c']);
    assert.deepEqual(ids(filterEvents(list, f({ patient: 'testpatient' }))), ['a', 'b', 'c', 'g']);
  });
  test('the ID contains it, ignoring case; trimmed', () => {
    assert.deepEqual(ids(filterEvents(list, f({ patient: 'TEST-2002' }))), ['b']);
    assert.deepEqual(ids(filterEvents(list, f({ patient: '  test-200 ' }))), ['a', 'b', 'c']);
  });
  test('a patient with no ID is matched by name only', () => {
    assert.deepEqual(ids(filterEvents(list, f({ patient: 'zuri' }))), ['g']);
    assert.deepEqual(ids(filterEvents(list, f({ patient: 'null' }))), []);
  });
  test('no match: nothing', () => {
    assert.deepEqual(filterEvents(list, f({ patient: 'Wanjiru' })), []);
  });
});

describe('F3: action', () => {
  test('none chosen: every event', () => {
    assert.equal(filterEvents(list, f({ action: null })).length, list.length);
  });
  test('one chosen: only events with that action', () => {
    assert.deepEqual(ids(filterEvents(list, f({ action: 'voided' }))), ['c', 'g']);
    assert.deepEqual(ids(filterEvents(list, f({ action: 'created' }))), ['a']);
    assert.deepEqual(ids(filterEvents(list, f({ action: 'changed' }))), ['b']);
    assert.deepEqual(ids(filterEvents(list, f({ action: 'loggedIn' }))), ['d']);
    assert.deepEqual(ids(filterEvents(list, f({ action: 'loginFailed' }))), ['e']);
  });
});

describe('F4: dates', () => {
  test('From and To the same day: that whole day, 00:00:00 and 23:59:59 in (scenario 17)', () => {
    assert.deepEqual(ids(filterEvents(list, f({ from: '2026-12-19', to: '2026-12-19' }))), ['a', 'b']);
    assert.deepEqual(ids(filterEvents(list, f({ from: '2026-12-18', to: '2026-12-18' }))), ['c', 'd', 'e']);
  });
  test('From alone: on or after it', () => {
    assert.deepEqual(ids(filterEvents(list, f({ from: '2026-12-18' }))), ['a', 'b', 'c', 'd', 'e']);
    assert.deepEqual(ids(filterEvents(list, f({ from: '2026-12-20' }))), []);
  });
  test('To alone: on or before it', () => {
    assert.deepEqual(ids(filterEvents(list, f({ to: '2026-12-18' }))), ['c', 'd', 'e', 'g']);
    assert.deepEqual(ids(filterEvents(list, f({ to: '2026-12-16' }))), []);
  });
  test('a range of two days', () => {
    assert.deepEqual(ids(filterEvents(list, f({ from: '2026-12-17', to: '2026-12-18' }))), ['c', 'd', 'e', 'g']);
  });
  test('To before From: neither date applied (scenario 7)', () => {
    assert.deepEqual(ids(filterEvents(list, f({ from: '2026-12-19', to: '2026-12-18' }))), ['a', 'b', 'c', 'd', 'e', 'g']);
  });
  test('To before From: the other filters still apply (scenario 7, with "tumaini")', () => {
    assert.deepEqual(ids(filterEvents(list, f({ from: '2026-12-19', to: '2026-12-18', patient: 'imara' }))), ['a', 'c']);
  });
  test('dateRangeRefusal: toBeforeFrom only when both are set and To is before From', () => {
    assert.equal(dateRangeRefusal({ from: '2026-12-19', to: '2026-12-18' }), 'toBeforeFrom');
    assert.equal(dateRangeRefusal({ from: '2027-01-01', to: '2026-12-31' }), 'toBeforeFrom');
    assert.equal(dateRangeRefusal({ from: '2026-12-19', to: '2026-12-19' }), null);
    assert.equal(dateRangeRefusal({ from: '2026-12-18', to: '2026-12-19' }), null);
    assert.equal(dateRangeRefusal({ from: '2026-12-19', to: null }), null);
    assert.equal(dateRangeRefusal({ from: null, to: '2026-12-18' }), null);
    assert.equal(dateRangeRefusal({ from: null, to: null }), null);
  });
});

describe('F5: together', () => {
  test('an event is shown only when every filter lets it in', () => {
    assert.deepEqual(ids(filterEvents(list, f({ user: 'u-ann', action: 'voided' }))), ['g']);
    assert.deepEqual(ids(filterEvents(list, f({ user: 'u-ann', patient: 'imara' }))), ['a']);
    assert.deepEqual(ids(filterEvents(list, f({ user: 'u-ann', from: '2026-12-18', to: '2026-12-18' }))), ['d']);
    assert.deepEqual(ids(filterEvents(list, f({ user: 'u-bo', action: 'voided' }))), []);
    assert.deepEqual(ids(filterEvents(list, f({ user: 'u-ann', patient: 'test', action: 'created', from: '2026-12-19', to: '2026-12-19' }))), ['a']);
  });
  test('the order handed in is kept', () => {
    const reversed = [...list].reverse();
    assert.deepEqual(ids(filterEvents(reversed, f({ user: 'u-ann' }))), ['g', 'd', 'a']);
  });
});

describe('U1: the users offered', () => {
  test('each user once, by name A to Z ignoring case, then by username; no user adds none', () => {
    const cleo: UserRef = { id: 'u-cleo', name: 'cleo Testuser', username: 'cleo.test' };
    const ann2: UserRef = { id: 'u-ann2', name: 'Ann Testuser', username: 'ann.second' };
    const es = [
      event({ user: bo }),
      event({ user: cleo }),
      event({ user: null }),
      event({ user: ann }),
      event({ user: bo }),
      event({ user: ann2 }),
      event({ user: ann }),
    ];
    const got = usersIn(es);
    assert.deepEqual(
      got.map((u) => u.id),
      ['u-ann2', 'u-ann', 'u-bo', 'u-cleo'],
    );
    assert.deepEqual(got[0], ann2);
    assert.deepEqual(got[3], cleo);
  });
  test('ignoring case: a lower-case name between two capitalised ones', () => {
    const z: UserRef = { id: 'u-z', name: 'Zed Testuser', username: 'zed' };
    const m: UserRef = { id: 'u-m', name: 'mo Testuser', username: 'mo' };
    assert.deepEqual(
      usersIn([event({ user: z }), event({ user: m }), event({ user: ann })]).map((u) => u.id),
      ['u-ann', 'u-m', 'u-z'],
    );
  });
  test('no events, or none with a user: none', () => {
    assert.deepEqual(usersIn([]), []);
    assert.deepEqual(usersIn([event({ user: null })]), []);
  });
});
