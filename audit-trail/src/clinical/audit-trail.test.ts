import { describe, expect, it } from 'vitest';
import { seedEvents } from '../data/mock/events.ts';
import { eventsFromRecords, recordLabel } from './events.ts';
import { dateRangeRefusal, filterEvents, usersIn } from './filters.ts';
import { pageOf, sortEvents } from './list.ts';
import type { AuditEvent, AuditInfo, Filters, UserRef } from './types.ts';

const U = (id: string): UserRef => ({ id, name: `User ${id}`, username: `u.${id}` });
const empty: AuditInfo = { creator: null, dateCreated: null, changedBy: null, dateChanged: null, voidedBy: null, dateVoided: null, voidReason: null };
const audit = (more: Partial<AuditInfo>): AuditInfo => ({ ...empty, ...more });
const patient = { id: 'p1', name: 'Pat Test', identifier: 'T1' };
const base = (more: Partial<Parameters<typeof eventsFromRecords>[0]> = {}) => ({
  patient: { ...patient, audit: audit({ creator: U('a'), dateCreated: '2026-12-19T08:00:00' }) },
  encounters: [],
  observations: [],
  orders: [],
  ...more,
});
const none: Filters = { user: null, patient: '', action: null, from: null, to: null };

describe('events (E1 to E8)', () => {
  it('E1/E6/E8: a created event with the patient and an id', () => {
    const [e] = eventsFromRecords(base());
    expect(e).toMatchObject({ id: 'patient:p1:created', at: '2026-12-19T08:00:00', action: 'created', source: 'backend', patient });
    expect(e?.user?.id).toBe('a');
  });
  it('E1: no date created gives no created event; no creator gives no user', () => {
    expect(eventsFromRecords({ ...base(), patient: { ...patient, audit: empty } })).toEqual([]);
    const [e] = eventsFromRecords({ ...base(), patient: { ...patient, audit: audit({ dateCreated: '2026-12-19T08:00:00' }) } });
    expect(e?.user).toBeNull();
  });
  it('E2: a change equal to the void to the second is the void; one second apart gives a change', () => {
    const mk = (changed: string) =>
      eventsFromRecords(
        base({
          encounters: [
            { id: 'e1', type: 'Vitals', datetime: '2026-12-19T09:05:00', audit: audit({ dateChanged: changed, changedBy: U('b'), dateVoided: '2026-12-19T10:00:00', voidedBy: U('b') }) },
          ],
        }),
      ).filter((e) => e.record?.kind === 'encounter');
    expect(mk('2026-12-19T10:00:00').map((e) => e.action)).toEqual(['voided']);
    expect(mk('2026-12-19T09:59:59').map((e) => e.action).sort()).toEqual(['changed', 'voided']);
  });
  it('E3: a void with and without a reason', () => {
    const evs = eventsFromRecords(
      base({ orders: [{ id: 'o1', encounterId: null, number: 'ORD-1', description: 'X', audit: audit({ dateVoided: '2026-12-19T10:00:00', voidedBy: U('b'), voidReason: '' }) }] }),
    );
    const v = evs.find((e) => e.action === 'voided');
    expect(v?.reason).toBeNull();
    expect(v?.user?.id).toBe('b');
  });
  const obs = (id: string, prev: string | null, value: string, created: string) => ({
    id, encounterId: 'e1', concept: 'Weight (kg)', value, previousVersionId: prev,
    audit: audit({ creator: U('a'), dateCreated: created }),
  });
  it('E4: an edit is one changed event with old and new value; the replaced one gives no void', () => {
    const old = { ...obs('o1', null, '70', '2026-12-19T09:00:00'), audit: audit({ creator: U('a'), dateCreated: '2026-12-19T09:00:00', dateVoided: '2026-12-19T09:30:00', voidedBy: U('b'), voidReason: 'REST web service' }) };
    const evs = eventsFromRecords(base({ observations: [old, obs('o2', 'o1', '72', '2026-12-19T09:30:00')] }));
    const o = evs.filter((e) => e.record?.kind === 'observation');
    expect(o.map((e) => e.id).sort()).toEqual(['observation:o1:created', 'observation:o2:changed']);
    expect(o.find((e) => e.id === 'observation:o2:changed')).toMatchObject({ from: '70', to: '72' });
  });
  it('E4: previous version not handed in gives no old value', () => {
    const e = eventsFromRecords(base({ observations: [obs('o2', 'gone', '72', '2026-12-19T09:30:00')] })).find((x) => x.action === 'changed');
    expect(e).toMatchObject({ from: null, to: '72' });
  });
  describe('E5', () => {
    const enc = audit({ dateVoided: '2026-12-19T10:00:00', voidedBy: U('b'), voidReason: 'Wrong patient' });
    const run = (voided: Partial<AuditInfo>, orderEncounter: string | null = 'e1') =>
      eventsFromRecords(
        base({
          encounters: [{ id: 'e1', type: 'Consultation', datetime: '2026-12-19T09:05:00', audit: enc }],
          observations: [{ id: 'o1', encounterId: 'e1', concept: 'W', value: '1', previousVersionId: null, audit: audit({ ...enc, ...voided }) }],
          orders: [{ id: 'r1', encounterId: orderEncounter, number: 'N', description: 'D', audit: audit({ ...enc }) }],
        }),
      );
    it('folds a void with the same second, user and reason', () => {
      const evs = run({});
      expect(evs.filter((e) => e.action === 'voided').map((e) => e.id)).toEqual(['encounter:e1:voided']);
      expect(evs.find((e) => e.action === 'voided')).toMatchObject({ foldedObservations: 1, foldedOrders: 1 });
    });
    it('does not fold one second later, by another user, or with another reason', () => {
      for (const v of [{ dateVoided: '2026-12-19T10:00:01' }, { voidedBy: U('c') }, { voidReason: 'Other' }]) {
        const evs = run(v);
        expect(evs.some((e) => e.id === 'observation:o1:voided')).toBe(true);
        expect(evs.find((e) => e.id === 'encounter:e1:voided')?.foldedObservations).toBe(0);
      }
    });
    it('never folds an order with no encounter', () => {
      const evs = run({}, null);
      expect(evs.some((e) => e.id === 'order:r1:voided')).toBe(true);
    });
  });
  it('E7: labels', () => {
    expect(recordLabel('patient', { ...patient, audit: empty })).toBe('Pat Test');
    expect(recordLabel('encounter', { id: 'e', type: 'Consultation', datetime: '2026-12-19T09:05:33', audit: empty })).toBe('Consultation, 2026-12-19T09:05');
    expect(recordLabel('encounter', { id: 'e', type: null, datetime: '2026-12-19T09:05:00', audit: empty })).toBe('2026-12-19T09:05');
    expect(recordLabel('observation', { id: 'o', encounterId: 'e', concept: 'Weight (kg)', value: '70', previousVersionId: null, audit: empty })).toBe('Weight (kg): 70');
    expect(recordLabel('order', { id: 'r', encounterId: null, number: 'ORD-1', description: null, audit: empty })).toBe('ORD-1');
    expect(recordLabel('order', { id: 'r', encounterId: null, number: null, description: null, audit: empty })).toBe('r');
  });
});

const mocks = seedEvents('2026-12-19T10:30:00');
describe('the mocked list', () => {
  it('has the 18 events of the table', () => {
    expect(mocks.map((e) => e.id)).toEqual(Array.from({ length: 18 }, (_, i) => `MOCK-E${String(i + 1).padStart(2, '0')}`));
    const count = (a: string) => mocks.filter((e) => e.action === a).length;
    expect([count('created'), count('changed'), count('voided'), count('loggedIn'), count('loginFailed')]).toEqual([7, 2, 3, 5, 1]);
    expect(mocks[0]?.at).toBe('2026-12-19T10:25:00');
    expect(mocks[9]).toMatchObject({ at: '2026-12-19T08:20:00', foldedObservations: 3, record: { label: 'Consultation, 2026-12-19T08:05' } });
    expect(mocks[17]?.at).toBe('2026-12-11T10:30:00');
    expect(mocks.every((e) => e.source === 'mocked')).toBe(true);
    expect(mocks.filter((e) => e.patient === null)).toHaveLength(6);
  });
  it('sorts as the table (L1)', () => {
    expect(sortEvents(mocks).map((e) => e.id)).toEqual(mocks.map((e) => e.id));
  });
});

describe('filters (F1 to F5, U1)', () => {
  it('F1 and U1', () => {
    expect(filterEvents(mocks, { ...none, user: 'mock-user-c' }).map((e) => e.id)).toEqual(['MOCK-E04', 'MOCK-E06', 'MOCK-E09', 'MOCK-E10', 'MOCK-E15', 'MOCK-E16']);
    expect(usersIn(mocks).map((u) => u.name)).toEqual(['Admin Mock D', 'Clerk Mock A', 'Clinician Mock C', 'Nurse Mock B']);
    const noUser = { ...mocks[0]!, user: null } as AuditEvent;
    expect(filterEvents([noUser], { ...none, user: 'x' })).toEqual([]);
    expect(usersIn([noUser])).toEqual([]);
  });
  it('F2', () => {
    expect(filterEvents(mocks, { ...none, patient: 'tumaini' }).map((e) => e.id)).toEqual(['MOCK-E04', 'MOCK-E06', 'MOCK-E09', 'MOCK-E10']);
    expect(filterEvents(mocks, { ...none, patient: 'MOCK-2003' }).map((e) => e.id)).toEqual(['MOCK-E08', 'MOCK-E14', 'MOCK-E15']);
    expect(filterEvents(mocks, { ...none, patient: '  ' })).toHaveLength(18);
    expect(filterEvents(mocks, { ...none, patient: 'Wanjiru' })).toHaveLength(0);
  });
  it('F3 and F5', () => {
    expect(filterEvents(mocks, { ...none, action: 'voided' }).map((e) => e.id)).toEqual(['MOCK-E10', 'MOCK-E12', 'MOCK-E14']);
    expect(filterEvents(mocks, { ...none, action: 'voided', user: 'mock-user-b' }).map((e) => e.id)).toEqual(['MOCK-E14']);
  });
  it('F4', () => {
    const d = (from: string | null, to: string | null) => filterEvents(mocks, { ...none, from, to }).length;
    expect(d('2026-12-19', '2026-12-19')).toBe(12);
    expect(d('2026-12-18', '2026-12-18')).toBe(3);
    expect(d('2026-12-18', null)).toBe(15);
    expect(d(null, '2026-12-18')).toBe(6);
    expect(d('2026-12-19', '2026-12-18')).toBe(18);
    expect(dateRangeRefusal({ from: '2026-12-19', to: '2026-12-18' })).toBe('toBeforeFrom');
    expect(dateRangeRefusal({ from: '2026-12-18', to: '2026-12-18' })).toBeNull();
    expect(dateRangeRefusal({ from: null, to: '2026-12-18' })).toBeNull();
  });
  it('F4 edges: 00:00:00 of From and 23:59:59 of To are in', () => {
    const at = (t: string) => ({ ...mocks[0]!, at: t });
    const evs = [at('2026-12-18T00:00:00'), at('2026-12-18T23:59:59'), at('2026-12-17T23:59:59'), at('2026-12-19T00:00:00')];
    expect(filterEvents(evs, { ...none, from: '2026-12-18', to: '2026-12-18' })).toHaveLength(2);
  });
  it('F2 leaves out an event with no patient', () => {
    expect(filterEvents([mocks[0]!], { ...none, patient: 'a' })).toEqual([]);
  });
});

describe('list (L1, L2)', () => {
  it('L1: ties by id', () => {
    const a = { ...mocks[0]!, id: 'b', at: '2026-12-19T10:00:00' };
    const b = { ...mocks[0]!, id: 'a', at: '2026-12-19T10:00:00' };
    const c = { ...mocks[0]!, id: 'c', at: '2026-12-19T10:00:01' };
    expect(sortEvents([a, b, c]).map((e) => e.id)).toEqual(['c', 'a', 'b']);
  });
  it('L2', () => {
    expect(pageOf(mocks, 1, 10)).toMatchObject({ page: 1, pages: 2, first: 1, last: 10, total: 18 });
    expect(pageOf(mocks, 2, 10)).toMatchObject({ first: 11, last: 18 });
    expect(pageOf(mocks, 9, 10).page).toBe(2);
    expect(pageOf(mocks, 0, 10).page).toBe(1);
    for (const bad of [0, 101, 2.5, undefined, '10', null]) expect(pageOf(mocks, 1, bad)).toMatchObject({ pages: 1, last: 18 });
    expect(pageOf([], 3, 10)).toEqual({ events: [], page: 1, pages: 0, first: 0, last: 0, total: 0 });
  });
});
