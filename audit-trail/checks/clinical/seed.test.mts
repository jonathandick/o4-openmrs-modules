// The made-up list (`seedEvents(load)` in src/data/mock/events.ts) against the spec's table "The
// mocked list", at the mockups' load and at another, and the pure parts of scenarios 3 to 8 on it
// (the rules applied to the list give what the scenarios say the page lists). No browser, no
// backend. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  DAY,
  H,
  filterEvents,
  ids,
  minus,
  noFilter,
  seedEventsOf,
  sortEvents,
  usersIn,
  type Action,
  type AuditEvent,
  type Filters,
  type RecordKind,
} from './module.mts';

const seedEvents = await seedEventsOf();

interface Row {
  minutes: number;
  user: string; // username
  action: Action;
  record?: { kind: RecordKind; label: (day: string) => string };
  patient?: string; // the patient's name
  from?: string;
  to?: string;
  reason?: string;
  folded?: number;
  location?: string;
}

const users: Record<string, string> = {
  'clerk.mock.a': 'Clerk Mock A',
  'nurse.mock.b': 'Nurse Mock B',
  'clinician.mock.c': 'Clinician Mock C',
  'admin.mock.d': 'Admin Mock D',
};
const patients: Record<string, string> = {
  'Imara Mockpatient': 'MOCK-2001',
  'Tumaini Mockpatient': 'MOCK-2002',
  'Zuri Mockpatient': 'MOCK-2003',
  'Kito Mockpatient': 'MOCK-2004',
};
const label = (text: string) => () => text;

// The spec's table, row by row.
const table: Record<string, Row> = {
  'MOCK-E01': { minutes: 5, user: 'nurse.mock.b', action: 'loggedIn', location: 'Inpatient Ward' },
  'MOCK-E02': { minutes: 12, user: 'nurse.mock.b', action: 'created', record: { kind: 'observation', label: label('Weight (kg): 61') }, patient: 'Imara Mockpatient' },
  'MOCK-E03': { minutes: 12, user: 'nurse.mock.b', action: 'created', record: { kind: 'encounter', label: label('Vitals') }, patient: 'Imara Mockpatient' },
  'MOCK-E04': {
    minutes: 40,
    user: 'clinician.mock.c',
    action: 'changed',
    record: { kind: 'observation', label: label('Temperature (°C): 37.9') },
    patient: 'Tumaini Mockpatient',
    from: '38.9',
    to: '37.9',
  },
  'MOCK-E05': { minutes: 58, user: 'clerk.mock.a', action: 'loginFailed', location: 'Outpatient Clinic' },
  'MOCK-E06': { minutes: H + 5, user: 'clinician.mock.c', action: 'created', record: { kind: 'observation', label: label('Temperature (°C): 38.9') }, patient: 'Tumaini Mockpatient' },
  'MOCK-E07': { minutes: H + 30, user: 'clerk.mock.a', action: 'loggedIn', location: 'Outpatient Clinic' },
  'MOCK-E08': { minutes: H + 32, user: 'clerk.mock.a', action: 'created', record: { kind: 'patient', label: label('Zuri Mockpatient') }, patient: 'Zuri Mockpatient' },
  'MOCK-E09': { minutes: 2 * H, user: 'clinician.mock.c', action: 'created', record: { kind: 'order', label: label('ORD-MOCK-11 Amoxicillin 500 mg') }, patient: 'Tumaini Mockpatient' },
  'MOCK-E10': {
    minutes: 2 * H + 10,
    user: 'clinician.mock.c',
    action: 'voided',
    record: { kind: 'encounter', label: (day) => `Consultation, ${day}T08:05` },
    patient: 'Tumaini Mockpatient',
    reason: 'Entered for the wrong patient',
    folded: 3,
  },
  'MOCK-E11': { minutes: 3 * H, user: 'clerk.mock.a', action: 'changed', record: { kind: 'patient', label: label('Imara Mockpatient') }, patient: 'Imara Mockpatient' },
  'MOCK-E12': {
    minutes: 5 * H,
    user: 'admin.mock.d',
    action: 'voided',
    record: { kind: 'patient', label: label('Kito Mockpatient') },
    patient: 'Kito Mockpatient',
    reason: 'Duplicate record',
  },
  'MOCK-E13': { minutes: DAY + H, user: 'admin.mock.d', action: 'loggedIn', location: 'Outpatient Clinic' },
  'MOCK-E14': {
    minutes: DAY + 2 * H,
    user: 'nurse.mock.b',
    action: 'voided',
    record: { kind: 'observation', label: label('Pulse: 88') },
    patient: 'Zuri Mockpatient',
    reason: 'Recorded in error',
  },
  'MOCK-E15': { minutes: DAY + 3 * H, user: 'clinician.mock.c', action: 'created', record: { kind: 'encounter', label: label('Consultation') }, patient: 'Zuri Mockpatient' },
  'MOCK-E16': { minutes: 2 * DAY, user: 'clinician.mock.c', action: 'loggedIn', location: 'Outpatient Clinic' },
  'MOCK-E17': { minutes: 3 * DAY, user: 'clerk.mock.a', action: 'created', record: { kind: 'patient', label: label('Imara Mockpatient') }, patient: 'Imara Mockpatient' },
  'MOCK-E18': { minutes: 8 * DAY, user: 'nurse.mock.b', action: 'loggedIn', location: 'Inpatient Ward' },
};
const all = Object.keys(table);
const E = (...ns: number[]): string[] => ns.map((n) => `MOCK-E${String(n).padStart(2, '0')}`);
const range = (a: number, b: number): string[] => E(...Array.from({ length: b - a + 1 }, (_, i) => a + i));

/** The mockups' load: Saturday 19 Dec 2026, 10:30:00. And another, with seconds, across a year's end. */
const loads = ['2026-12-19T10:30:00', '2027-01-01T15:45:30'];

for (const load of loads) {
  describe(`seedEvents at ${load}`, () => {
    const es = seedEvents(load);

    test('18 events, MOCK-E01 to MOCK-E18, in the table\'s order', () => {
      assert.deepEqual(ids(es), all);
    });

    for (const id of all) {
      test(`${id} as the table gives it`, () => {
        const row = table[id]!;
        const e = es.find((x) => x.id === id);
        assert.ok(e, `no ${id}`);
        assert.equal(e.at, minus(load, row.minutes), 'at: load minus the offset, to the second');
        assert.equal(e.action, row.action, 'action');
        assert.equal(e.source, 'mocked', 'source');
        assert.ok(e.user, 'a user');
        assert.equal(e.user.username, row.user, 'username');
        assert.equal(e.user.name, users[row.user], 'name');
        if (row.record) {
          assert.equal(e.record?.kind, row.record.kind, 'record kind');
          assert.equal(e.record?.label, row.record.label(load.slice(0, 10)), 'record label (E7, as the function gives it)');
          assert.ok(e.record?.id, 'a record id');
        } else {
          assert.equal(e.record, null, 'no record for a login');
        }
        if (row.patient) {
          assert.equal(e.patient?.name, row.patient, 'patient name');
          assert.equal(e.patient?.identifier, patients[row.patient], 'patient ID');
          assert.ok(e.patient?.id, 'a patient id');
        } else {
          assert.equal(e.patient, null, 'no patient for a login');
        }
        assert.equal(e.from, row.from ?? null, 'from');
        assert.equal(e.to, row.to ?? null, 'to');
        assert.equal(e.reason, row.reason ?? null, 'reason');
        assert.equal(e.foldedObservations, row.folded ?? 0, 'foldedObservations');
        assert.equal(e.foldedOrders, 0, 'foldedOrders');
        assert.equal(e.location, row.location ?? null, 'location');
      });
    }

    test('one id for each made-up user, and for each made-up patient', () => {
      const byUser = new Map<string, Set<string>>();
      const byPatient = new Map<string, Set<string>>();
      for (const e of es) {
        if (e.user) byUser.set(e.user.username, (byUser.get(e.user.username) ?? new Set()).add(e.user.id));
        if (e.patient) byPatient.set(e.patient.name, (byPatient.get(e.patient.name) ?? new Set()).add(e.patient.id));
      }
      for (const [u, s] of byUser) assert.equal(s.size, 1, `${u} has ids ${[...s].join(', ')}`);
      for (const [p, s] of byPatient) assert.equal(s.size, 1, `${p} has ids ${[...s].join(', ')}`);
      assert.equal(new Set([...byUser.values()].map((s) => [...s][0])).size, 4, 'four users, four ids');
      assert.equal(new Set([...byPatient.values()].map((s) => [...s][0])).size, 4, 'four patients, four ids');
    });

    test('the counts under the table', () => {
      const count = (f: (e: AuditEvent) => boolean): number => es.filter(f).length;
      assert.equal(count((e) => e.action === 'created'), 7);
      assert.equal(count((e) => e.action === 'changed'), 2);
      assert.equal(count((e) => e.action === 'voided'), 3);
      assert.equal(count((e) => e.action === 'loggedIn'), 5);
      assert.equal(count((e) => e.action === 'loginFailed'), 1);
      assert.equal(count((e) => e.user?.name === 'Clerk Mock A'), 5);
      assert.equal(count((e) => e.user?.name === 'Nurse Mock B'), 5);
      assert.equal(count((e) => e.user?.name === 'Clinician Mock C'), 6);
      assert.equal(count((e) => e.user?.name === 'Admin Mock D'), 2);
      assert.equal(count((e) => e.patient === null), 6);
    });

    test('called again with the same load: the same list (nothing reads the clock)', () => {
      assert.deepEqual(seedEvents(load), es);
    });
  });
}

describe('The scenarios\' lists, by the rules, on the list seeded at the mockups\' load', () => {
  const es = sortEvents(seedEvents('2026-12-19T10:30:00'));
  const userId = (name: string): string => es.find((e) => e.user?.name === name)!.user!.id;
  const shown = (f: Partial<Filters>): string[] => ids(filterEvents(es, { ...noFilter, ...f }));

  test('3: MOCK-E01 to E18 in that order, E02 before E03 at the same time (L1)', () => {
    assert.deepEqual(ids(es), all);
  });
  test('4: the users offered, and Clinician Mock C\'s events (U1, F1)', () => {
    assert.deepEqual(
      usersIn(es).map((u) => u.name),
      ['Admin Mock D', 'Clerk Mock A', 'Clinician Mock C', 'Nurse Mock B'],
    );
    assert.deepEqual(shown({ user: userId('Clinician Mock C') }), E(4, 6, 9, 10, 15, 16));
  });
  test('5: by patient (F2)', () => {
    assert.deepEqual(shown({ patient: 'tumaini' }), E(4, 6, 9, 10));
    assert.deepEqual(shown({ patient: 'MOCK-2003' }), E(8, 14, 15));
    assert.deepEqual(shown({ patient: '  ' }), all);
    assert.deepEqual(shown({ patient: 'Wanjiru' }), []);
  });
  test('6: by action (F3)', () => {
    assert.deepEqual(shown({ action: 'voided' }), E(10, 12, 14));
    assert.deepEqual(shown({ action: 'loggedIn' }), E(1, 7, 13, 16, 18));
    assert.deepEqual(shown({ action: 'loginFailed' }), E(5));
  });
  test('7: by date (F4)', () => {
    assert.deepEqual(shown({ from: '2026-12-19', to: '2026-12-19' }), range(1, 12));
    assert.deepEqual(shown({ from: '2026-12-18', to: '2026-12-18' }), E(13, 14, 15));
    assert.deepEqual(shown({ from: '2026-12-18' }), range(1, 15));
    assert.deepEqual(shown({ to: '2026-12-18' }), range(13, 18));
    assert.deepEqual(shown({ from: '2026-12-19', to: '2026-12-18' }), all);
    assert.deepEqual(shown({ from: '2026-12-19', to: '2026-12-18', patient: 'tumaini' }), E(4, 6, 9, 10));
  });
  test('8: Nurse Mock B with Voided (F5)', () => {
    assert.deepEqual(shown({ user: userId('Nurse Mock B'), action: 'voided' }), E(14));
  });
});
