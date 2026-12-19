// Rules W2 to W7 of the spec, with O1 to O3 and S2 as marDay applies them (scenarios 3 to 7 and 10
// to 16 as pure cases; 5's 07:00 and 07:30; 13; 14's 09:30, 10:00 and 10:01; a record whose
// scheduled time is no due time), through what its interface gives `src/clinical/doses.ts`:
// marDay({ orders, records, day, now }). Pure: "now" is handed in. Not proven by planted faults
// (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  A,
  B,
  C,
  D,
  E,
  F,
  G,
  H,
  J,
  counts,
  day,
  doseAt,
  everyHours,
  medicationsUnavailable,
  nothingByMouth,
  on,
  order,
  other,
  rec,
  rowOf,
  states,
  today,
  yesterday,
  ciel,
  type DoseRecord,
} from './module.mts';

const ids = (p: { rows: { order: { id: string } }[] }): string[] => p.rows.map((r) => r.order.id);
const recIds = (rs: DoseRecord[]): string[] => rs.map((r) => r.id);

describe('Scenario 3: the day’s doses, at 11:20', () => {
  const p = day([A, B, C]);
  test('rows Amlodipine, Amoxicillin, Atenolol (O3), whatever the order given', () => {
    assert.deepEqual(ids(p), [B.id, A.id, C.id]);
    assert.deepEqual(ids(day([C, A, B])), [B.id, A.id, C.id]);
  });
  test('each row is its order, scheduled, with its window (W1)', () => {
    assert.deepEqual(rowOf(p, A).order, A);
    for (const [o, w] of [[A, 60], [B, 120], [C, 60]] as const) {
      assert.equal(rowOf(p, o).kind, 'scheduled', o.name);
      assert.equal(rowOf(p, o).window, w, o.name);
    }
  });
  test('A: 00:00 and 06:00 missed, 12:00 due, 18:00 not yet due', () => {
    assert.deepEqual(states(rowOf(p, A)), [
      [`${today}T00:00`, 'missed'],
      [`${today}T06:00`, 'missed'],
      [`${today}T12:00`, 'due'],
      [`${today}T18:00`, 'upcoming'],
    ]);
  });
  test('B: 08:00 missed', () => assert.deepEqual(states(rowOf(p, B)), [[`${today}T08:00`, 'missed']]));
  test('C: 08:00 missed, 20:00 not yet due', () => {
    assert.deepEqual(states(rowOf(p, C)), [
      [`${today}T08:00`, 'missed'],
      [`${today}T20:00`, 'upcoming'],
    ]);
  });
  test('no dose has a record, and no row has other records', () => {
    for (const r of p.rows) {
      for (const d of r.doses) assert.deepEqual([d.record, d.records], [null, 0], d.due);
      assert.deepEqual(r.others, []);
    }
  });
  test('the counts: missed 4, due 1, not yet due 2, the rest 0 (W7)', () => assert.deepEqual(p.counts, counts({ missed: 4, due: 1, upcoming: 2 })));
});

describe('W3: a dose with no record, by now', () => {
  const a12 = (now: string) => doseAt(rowOf(day([A], [], { now }), A), `${today}T12:00`).state;
  test("A's 12:00 (60 minutes): 10:59 not yet due, 11:00 due, 13:00 due, 13:01 missed", () => {
    assert.deepEqual(['10:59', '11:00', '12:00', '13:00', '13:01'].map((t) => a12(`${today}T${t}`)), ['upcoming', 'due', 'due', 'due', 'missed']);
  });
  test("scenario 14: B's 08:00 (120 minutes) at 09:30 and 10:00 due, at 10:01 missed", () => {
    const b08 = (t: string) => doseAt(rowOf(day([B], [], { now: `${today}T${t}` }), B), `${today}T08:00`).state;
    assert.deepEqual(['05:59', '06:00', '09:30', '10:00', '10:01'].map(b08), ['upcoming', 'due', 'due', 'due', 'missed']);
  });
  test("scenario 13: J every hour (30 minutes) at 11:20: 07:00 to 10:00 missed, 11:00 due, 12:00 to 23:00 not yet due", () => {
    assert.deepEqual(states(rowOf(day([J]), J)), [
      ...on(today, '07:00', '08:00', '09:00', '10:00').map((d): [string, string] => [d, 'missed']),
      [`${today}T11:00`, 'due'],
      ...on(today, ...everyHours(1).slice(12)).map((d): [string, string] => [d, 'upcoming']),
    ]);
  });
  test("J's 11:00 at 10:29 not yet due, 10:30 due, 11:30 due, 11:31 missed", () => {
    const j11 = (t: string) => doseAt(rowOf(day([J], [], { now: `${today}T${t}` }), J), `${today}T11:00`).state;
    assert.deepEqual(['10:29', '10:30', '11:30', '11:31'].map(j11), ['upcoming', 'due', 'due', 'missed']);
  });
  test("a day before now's day: every dose with no record is missed", () => {
    const p = day([A, B, C], [], { day: yesterday });
    assert.deepEqual(p.rows.flatMap((r) => r.doses.map((d) => d.state)), ['missed', 'missed', 'missed', 'missed', 'missed']);
    assert.deepEqual(p.counts, counts({ missed: 5 }));
  });
});

describe('W4: a dose with a record', () => {
  test('scenario 4: A’s 12:00 given at 11:15 is given on time; due 0, given on time 1', () => {
    const r = rec(A, `${today}T11:15`, { scheduled: `${today}T12:00` });
    const p = day([A, B, C], [r]);
    const d = doseAt(rowOf(p, A), `${today}T12:00`);
    assert.equal(d.state, 'givenOnTime');
    assert.deepEqual(d.record, r);
    assert.equal(d.records, 1);
    assert.deepEqual(p.counts, counts({ missed: 4, givenOnTime: 1, upcoming: 2 }));
  });
  test('scenario 5: A’s 06:00 given at 07:30 is given late; at 07:00 on time (the window’s edge); at 07:01 late', () => {
    const at = (t: string) => doseAt(rowOf(day([A], [rec(A, `${today}T${t}`, { scheduled: `${today}T06:00` })]), A), `${today}T06:00`).state;
    assert.equal(at('07:30'), 'givenLate');
    assert.equal(at('07:00'), 'givenOnTime');
    assert.equal(at('07:01'), 'givenLate');
    assert.deepEqual(day([A, B, C], [rec(A, `${today}T07:30`, { scheduled: `${today}T06:00` })]).counts, counts({ missed: 3, due: 1, givenLate: 1, upcoming: 2 }));
  });
  test('given before its due time, within or at the start of the window, is on time', () => {
    const at = (t: string) => doseAt(rowOf(day([A], [rec(A, `${today}T${t}`, { scheduled: `${today}T06:00` })]), A), `${today}T06:00`).state;
    assert.equal(at('05:00'), 'givenOnTime');
    assert.equal(at('06:00'), 'givenOnTime');
  });
  test('scenario 14 by the pure tests: B’s 08:00 given at 10:00 on time, at 10:01 late', () => {
    const at = (t: string) => doseAt(rowOf(day([B], [rec(B, `${today}T${t}`, { scheduled: `${today}T08:00` })]), B), `${today}T08:00`).state;
    assert.equal(at('10:00'), 'givenOnTime');
    assert.equal(at('10:01'), 'givenLate');
  });
  test('scenario 13: J’s 10:00 given at 11:10 late, 11:00 given at 11:20 on time; 10:00 at 10:30 on time, 10:31 late', () => {
    const p = day([J], [rec(J, `${today}T11:10`, { scheduled: `${today}T10:00` }), rec(J, `${today}T11:20`, { scheduled: `${today}T11:00` })]);
    assert.equal(doseAt(rowOf(p, J), `${today}T10:00`).state, 'givenLate');
    assert.equal(doseAt(rowOf(p, J), `${today}T11:00`).state, 'givenOnTime');
    const at = (t: string) => doseAt(rowOf(day([J], [rec(J, `${today}T${t}`, { scheduled: `${today}T10:00` })]), J), `${today}T10:00`).state;
    assert.equal(at('10:30'), 'givenOnTime');
    assert.equal(at('10:31'), 'givenLate');
  });
  test('a given dose is given whatever now is (a record is not re-judged by the clock)', () => {
    const r = rec(A, `${today}T18:10`, { scheduled: `${today}T18:00` });
    assert.equal(doseAt(rowOf(day([A], [r], { now: `${today}T23:59` }), A), `${today}T18:00`).state, 'givenOnTime');
  });
  test('scenario 6: B’s 08:00 not given at 11:20 is not given, never late or missed; missed goes down by one', () => {
    const r = rec(B, `${today}T11:20`, { scheduled: `${today}T08:00`, status: 'notGiven', reason: medicationsUnavailable });
    const p = day([A, B, C], [r]);
    const d = doseAt(rowOf(p, B), `${today}T08:00`);
    assert.equal(d.state, 'notGiven');
    assert.deepEqual(d.record, r);
    assert.deepEqual(p.counts, counts({ missed: 3, due: 1, upcoming: 2, notGiven: 1 }));
  });
  test('scenario 7: C’s 08:00 held is held, never late or missed', () => {
    const r = rec(C, `${today}T11:20`, { scheduled: `${today}T08:00`, status: 'held', reason: other, note: 'Made-up: pulse 48 before the dose' });
    const p = day([A, B, C], [r]);
    assert.equal(doseAt(rowOf(p, C), `${today}T08:00`).state, 'held');
    assert.deepEqual(p.counts, counts({ missed: 3, due: 1, upcoming: 2, held: 1 }));
  });
  test('not given or held recorded hours after the window is still not given or held', () => {
    const late = (status: 'notGiven' | 'held') =>
      doseAt(rowOf(day([A], [rec(A, `${today}T11:00`, { scheduled: `${today}T00:00`, status, reason: nothingByMouth })]), A), `${today}T00:00`).state;
    assert.equal(late('notGiven'), 'notGiven');
    assert.equal(late('held'), 'held');
  });
  test('scenario 12: on the day before, A’s 18:00 given at 18:20 is on time; 12:00 missed; B’s and C’s doses missed', () => {
    const r = rec(A, `${yesterday}T18:20`, { scheduled: `${yesterday}T18:00` });
    const p = day([A, B, C], [r], { day: yesterday });
    assert.deepEqual(states(rowOf(p, A)), [
      [`${yesterday}T12:00`, 'missed'],
      [`${yesterday}T18:00`, 'givenOnTime'],
    ]);
    assert.deepEqual(states(rowOf(p, B)), [[`${yesterday}T08:00`, 'missed']]);
    assert.deepEqual(states(rowOf(p, C)), [
      [`${yesterday}T08:00`, 'missed'],
      [`${yesterday}T20:00`, 'missed'],
    ]);
    assert.deepEqual(p.counts, counts({ missed: 4, givenOnTime: 1 }));
  });
  test('a dose recorded the day after it was due counts on its own day, and is not shown on the next', () => {
    const r = rec(C, `${today}T00:30`, { scheduled: `${yesterday}T20:00` });
    assert.equal(doseAt(rowOf(day([C], [r], { day: yesterday }), C), `${yesterday}T20:00`).state, 'givenLate');
    const p = day([C], [r]);
    assert.deepEqual(rowOf(p, C).others, []);
    assert.ok(rowOf(p, C).doses.every((d) => d.record === null && d.records === 0));
  });
});

describe('W2: a dose’s records', () => {
  const given = rec(A, `${today}T06:10`, { scheduled: `${today}T06:00` });
  const notGiven = rec(A, `${today}T06:30`, { scheduled: `${today}T06:00`, status: 'notGiven', reason: ciel(127750) });
  test('scenario 15: given at 06:10 then not given at 06:30: not given counts, 2 records', () => {
    const d = doseAt(rowOf(day([A], [given, notGiven]), A), `${today}T06:00`);
    assert.equal(d.state, 'notGiven');
    assert.deepEqual(d.record, notGiven);
    assert.equal(d.records, 2);
  });
  test('the latest time counts, whatever the order handed in', () => {
    const d = doseAt(rowOf(day([A], [notGiven, given]), A), `${today}T06:00`);
    assert.deepEqual(d.record, notGiven);
    assert.equal(d.records, 2);
  });
  test('at the same minute, the one later in the list counts', () => {
    const one = rec(A, `${today}T06:20`, { scheduled: `${today}T06:00` });
    const two = rec(A, `${today}T06:20`, { scheduled: `${today}T06:00`, status: 'held', reason: nothingByMouth });
    assert.deepEqual(doseAt(rowOf(day([A], [one, two]), A), `${today}T06:00`).record, two);
    assert.deepEqual(doseAt(rowOf(day([A], [two, one]), A), `${today}T06:00`).record, one);
  });
  test('three records are counted 3', () => {
    const third = rec(A, `${today}T07:15`, { scheduled: `${today}T06:00` });
    const d = doseAt(rowOf(day([A], [given, third, notGiven]), A), `${today}T06:00`);
    assert.equal(d.records, 3);
    assert.deepEqual(d.record, third);
    assert.equal(d.state, 'givenLate');
  });
  test('the rest are not otherwise shown: neither among the other records', () => {
    assert.deepEqual(rowOf(day([A], [given, notGiven]), A).others, []);
  });
  test('the counts count the dose once, by the record that counts', () => {
    assert.deepEqual(day([A], [given, notGiven]).counts, counts({ missed: 1, due: 1, upcoming: 1, notGiven: 1 }));
  });
  test('a record of another order at the same time is not this dose’s', () => {
    const p = day([A, F], [rec(F, `${today}T06:05`, { scheduled: `${today}T06:00` })]);
    assert.equal(doseAt(rowOf(p, A), `${today}T06:00`).state, 'missed');
    assert.equal(doseAt(rowOf(p, A), `${today}T06:00`).records, 0);
    assert.equal(doseAt(rowOf(p, F), `${today}T06:00`).state, 'givenOnTime');
  });
  test('a record of the same order at the same hour on another day is not this dose’s', () => {
    const p = day([A], [rec(A, `${yesterday}T12:05`, { scheduled: `${yesterday}T12:00` })]);
    assert.equal(doseAt(rowOf(p, A), `${today}T12:00`).state, 'due');
    assert.equal(doseAt(rowOf(p, A), `${today}T12:00`).records, 0);
  });
});

describe('W5: a record with no status, or none of the three, is absent', () => {
  const unknown = rec(A, `${today}T06:15`, { scheduled: `${today}T06:00`, status: null });
  test('scenario 16: the dose still reads missed, with no record counted', () => {
    const d = doseAt(rowOf(day([A], [unknown]), A), `${today}T06:00`);
    assert.equal(d.state, 'missed');
    assert.equal(d.record, null);
    assert.equal(d.records, 0);
  });
  test('it is not shown among the other records, nor counted', () => {
    const p = day([A, D], [unknown, rec(D, `${today}T09:40`, { status: null })]);
    assert.deepEqual(rowOf(p, A).others, []);
    assert.deepEqual(rowOf(p, D).others, []);
    assert.equal(p.counts.otherGiven, 0);
    assert.equal(p.counts.missed, 2);
  });
  test('beside a record with a status, it is not counted and does not count, though later', () => {
    const given = rec(A, `${today}T06:05`, { scheduled: `${today}T06:00` });
    const d = doseAt(rowOf(day([A], [given, unknown]), A), `${today}T06:00`);
    assert.equal(d.state, 'givenOnTime');
    assert.deepEqual(d.record, given);
    assert.equal(d.records, 1);
  });
  test('a status that is none of the three answers is absent too', () => {
    const odd = { ...unknown, status: 'unknown' } as unknown as DoseRecord;
    const d = doseAt(rowOf(day([A], [odd]), A), `${today}T06:00`);
    assert.equal(d.state, 'missed');
    assert.equal(d.records, 0);
  });
});

describe('W6: other records of the day', () => {
  test('scenario 10: D (as needed) has no dose and one other record, given at 09:40; other doses given 1', () => {
    const r = rec(D, `${today}T09:40`);
    const p = day([A, B, C, D], [r]);
    const row = rowOf(p, D);
    assert.equal(row.kind, 'asNeeded');
    assert.deepEqual(row.doses, []);
    assert.deepEqual(row.others, [r]);
    assert.deepEqual(p.counts, counts({ missed: 4, due: 1, upcoming: 2, otherGiven: 1 }));
  });
  test('as needed: nothing is ever missed, late in the evening or the day after', () => {
    assert.deepEqual(day([D], [], { now: `${today}T23:59` }).counts, counts());
    assert.deepEqual(day([D], [], { day: yesterday }).counts, counts());
  });
  test('scenario 11: H (no set times) has no dose; its record is another record of the day', () => {
    const r = rec(H, `${today}T21:30`);
    const row = rowOf(day([H], [r]), H);
    assert.equal(row.kind, 'noSetTimes');
    assert.deepEqual(row.doses, []);
    assert.deepEqual(row.others, [r]);
  });
  test('others are in time order, whatever the order handed in', () => {
    const late = rec(D, `${today}T14:00`);
    const early = rec(D, `${today}T09:40`);
    assert.deepEqual(recIds(rowOf(day([D], [late, early]), D).others), [early.id, late.id]);
  });
  test('only records made on the day: not the day before, not the next', () => {
    const before = rec(D, `${yesterday}T23:59`);
    const first = rec(D, `${today}T00:00`);
    const last = rec(D, `${today}T23:59`);
    const after = rec(D, '2026-12-19T00:00');
    assert.deepEqual(recIds(rowOf(day([D], [before, first, last, after], { now: '2026-12-19T09:00' }), D).others), [first.id, last.id]);
  });
  test('not given and held are shown among the others, and not counted as given', () => {
    const held = rec(D, `${today}T10:00`, { status: 'held', reason: nothingByMouth });
    const p = day([D], [held]);
    assert.deepEqual(rowOf(p, D).others, [held]);
    assert.equal(p.counts.otherGiven, 0);
    assert.equal(p.counts.held, 0);
  });
  test('a record of a scheduled order with no scheduled time, made on the day, is another record', () => {
    const r = rec(A, `${today}T09:00`);
    const p = day([A], [r]);
    assert.deepEqual(rowOf(p, A).others, [r]);
    assert.equal(p.counts.otherGiven, 1);
    assert.equal(p.counts.givenOnTime, 0);
  });
  test('a record whose scheduled time is on the day but no due time of its order is another record, never late or missed', () => {
    // As after a frequency was changed: A is due at 00, 06, 12 and 18; this one names 08:00.
    const r = rec(A, `${today}T08:05`, { scheduled: `${today}T08:00` });
    const p = day([A], [r]);
    assert.deepEqual(rowOf(p, A).others, [r]);
    assert.ok(rowOf(p, A).doses.every((d) => d.records === 0));
    assert.deepEqual(p.counts, counts({ missed: 2, due: 1, upcoming: 1, otherGiven: 1 }));
  });
  test('F, ending 12:00: a record naming 12:00 is no due time of it, so another record', () => {
    const r = rec(F, `${today}T11:50`, { scheduled: `${today}T12:00` });
    assert.deepEqual(rowOf(day([F], [r]), F).others, [r]);
  });
  test('a record whose scheduled time is on another day is not shown, though made on the day', () => {
    const r = rec(A, `${today}T00:45`, { scheduled: `${yesterday}T20:00` });
    assert.deepEqual(rowOf(day([A], [r]), A).others, []);
  });
  test('a record of an order not on the day’s page is not shown, nor counted', () => {
    const stopped = order('stopped', { name: 'Made-up stopped drug', end: '2026-12-17T20:00' });
    const p = day([A, stopped, G], [rec(stopped, `${today}T09:00`), rec(G, `${today}T09:00`), rec(order('nowhere'), `${today}T09:00`)]);
    assert.deepEqual(ids(p), [A.id]);
    assert.deepEqual(rowOf(p, A).others, []);
    assert.equal(p.counts.otherGiven, 0);
  });
});

describe('O1 to O3 and S2 in marDay', () => {
  test('scenario 9: E shows 12:00 and 18:00 only, F 00:00 and 06:00 only, G no row; rows by name', () => {
    const p = day([A, B, C, E, F, G]);
    assert.deepEqual(ids(p), [E.id, F.id, B.id, A.id, C.id]);
    assert.deepEqual(rowOf(p, E).doses.map((d) => d.due), on(today, '12:00', '18:00'));
    assert.deepEqual(rowOf(p, F).doses.map((d) => d.due), on(today, '00:00', '06:00'));
    assert.deepEqual(states(rowOf(p, E)), [
      [`${today}T12:00`, 'due'],
      [`${today}T18:00`, 'upcoming'],
    ]);
  });
  test('a discontinue order has no row', () => assert.deepEqual(ids(day([A, { ...B, discontinue: true }])), [A.id]));
  test('as-needed and no-set-times rows have no window', () => {
    const p = day([D, H]);
    assert.equal(rowOf(p, D).window, null);
    assert.equal(rowOf(p, H).window, null);
  });
  test('no order: no row, all counts 0', () => assert.deepEqual(day([]), { rows: [], counts: counts() }));
  test('doses are in due order', () => {
    for (const r of day([A, B, C, J, E, F]).rows) {
      const dues = r.doses.map((d) => d.due);
      assert.deepEqual(dues, [...dues].sort(), r.order.name);
    }
  });
});
