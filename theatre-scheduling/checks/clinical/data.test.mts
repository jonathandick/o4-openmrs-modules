// The data folder against its mock: the made-up starting list (`seedBookings`, `SURGEONS`) and
// `listBookings`, `listSurgeons`, `bookTheatre`, `rebook`, `intoTheatre`, `outOfTheatre`,
// `postpone`, `cancel` and `resetMock` as "What is read and what is saved" gives them, with the
// refusals of B1 to B7, S5 to S8, I1, RB1 and R3 to R6 (scenario 25, and scenarios 9 to 15, 17,
// 21 and 23 as the data folder sees them). The tab's `sessionStorage` is an in-memory stand-in
// (clinical/module.mts). No browser, no backend. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import {
  ALL_TICKED,
  ANAES,
  LOAD,
  OTHER,
  PROC,
  REASON,
  SETTINGS,
  STORAGE_KEY,
  SURGEON,
  cand,
  dataFolder,
  plain,
  r,
  seed,
  storage,
  type Booking,
  type BookingRefusal,
  type Candidate,
  type DataCandidate,
  type Patient,
} from './module.mts';

const data = await dataFolder();
const by = 'Made-up User';
/** `{ by, now }` as the spec gives them, and the settings' defaults beside them (read: see ../README.md). */
const o = (now = LOAD) => ({ by, now, ...SETTINGS });

const chartPatient: Patient = { key: 'made-up-uuid-4', uuid: 'made-up-uuid-4', name: 'Madeup Theatrecheck', identifier: '10000Z', sex: 'F', age: 36 };
const faraji: Patient = { key: 'MOCK-2007', uuid: null, name: 'Faraji Mockpatient', identifier: 'MOCK-2007', sex: 'M', age: 41 };
/** A candidate as the data folder takes it: the form's values, the patient, and the note. */
const dc = (x: Partial<Candidate> = {}, patient = chartPatient, note = ''): DataCandidate => ({ ...cand({ patientKey: patient.key, ...x }), patient, note });

const FIELDS = [
  'id', 'number', 'patient', 'date', 'theatreId', 'start', 'durationMinutes', 'procedureId', 'priority', 'surgeonId', 'anaesthesiaId', 'note', 'status',
  'bookedAt', 'bookedBy', 'inAt', 'inBy', 'signIn', 'outAt', 'outBy', 'outNote', 'stoppedAt', 'stoppedBy', 'reasonId', 'stopNote', 'rebookedAs', 'rebookedFrom',
] as const;
/** A booking's fields as the spec names them, and no others. */
function spec(b: Booking): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of FIELDS) out[k] = b[k] && typeof b[k] === 'object' ? { ...(b[k] as object) } : b[k];
  return out;
}
/**
 * A starting-list booking as the checks compare it: the spec's fields; `note` left out (the spec
 * gives none for the starting list); TB-05's `signIn` left out (not said); an empty and a null
 * `outNote` or `stopNote` alike ("no note").
 */
function asSeed(b: Booking): Record<string, unknown> {
  const s = spec(b);
  delete s['note'];
  if (b.id === 'TB-05') delete s['signIn'];
  for (const k of ['outNote', 'stopNote']) if (s[k] === '') s[k] = null;
  return s;
}
const byNumber = (bs: Booking[]) => [...bs].sort((a, b) => a.number - b.number);
const list = async () => byNumber(await data.listBookings());
const one = async (id: string) => {
  const b = (await data.listBookings()).find((x) => x.id === id);
  assert.ok(b, `${id} is listed`);
  return b;
};

/** A rejection: an Error of that name, with `refusals` (BookingRefused) or `rule` (TransitionRefused). */
async function bookingRefused(p: Promise<unknown>, refusals: BookingRefusal[]): Promise<void> {
  await assert.rejects(p, (e: Error & { refusals?: BookingRefusal[] }) => {
    assert.equal(e.name, 'BookingRefused');
    assert.ok(e instanceof Error, 'an Error');
    assert.deepEqual(plain(e.refusals ?? []), refusals);
    return true;
  });
}
async function transitionRefused(p: Promise<unknown>, rule: string): Promise<void> {
  await assert.rejects(p, (e: Error & { rule?: string }) => {
    assert.ok(e instanceof Error, 'an Error');
    assert.equal(e.name, 'TransitionRefused');
    assert.equal(e.rule, rule);
    return true;
  });
}
/** The list is as it was. */
async function unchanged(before: Booking[]): Promise<void> {
  assert.deepEqual((await list()).map(spec), before.map(spec));
}

beforeEach(async () => {
  storage().clear();
  await data.resetMock(LOAD);
});

describe('the made-up starting list', () => {
  test('SURGEONS and listSurgeons: Surgeon Mock A, B and C', async () => {
    const want = [
      { id: SURGEON.A, name: 'Surgeon Mock A' },
      { id: SURGEON.B, name: 'Surgeon Mock B' },
      { id: SURGEON.C, name: 'Surgeon Mock C' },
    ];
    assert.deepEqual(data.SURGEONS.map((s) => ({ id: s.id, name: s.name })), want);
    assert.deepEqual((await data.listSurgeons()).map((s) => ({ id: s.id, name: s.name })), want);
  });
  test('seedBookings(Mon 21 Dec 2026 10:30): the twelve of the spec’s table, field by field', () => {
    assert.deepEqual(byNumber(data.seedBookings(LOAD)).map(asSeed), seed(LOAD).map(asSeed));
  });
  test('seedBookings(Mon 1 Mar 2027 07:00): dated from load (D − 5 is 24 Feb, D − 3 26 Feb), times as written', () => {
    const load = '2027-03-01T07:00';
    assert.deepEqual(byNumber(data.seedBookings(load)).map(asSeed), seed(load).map(asSeed));
  });
  test('every made-up patient’s key is their identifier, uuid null', () => {
    for (const b of data.seedBookings(LOAD)) {
      assert.equal(b.patient.key, b.patient.identifier, b.id);
      assert.equal(b.patient.uuid, null, b.id);
      assert.match(b.patient.name, /Mockpatient$/, b.id);
    }
  });
  test('listBookings after resetMock(load): the starting list dated from load', async () => {
    assert.deepEqual((await list()).map(asSeed), seed(LOAD).map(asSeed));
  });
  test('resetMock(another load): dated from it', async () => {
    await data.resetMock('2026-12-30T10:30');
    assert.deepEqual((await list()).map(asSeed), seed('2026-12-30T10:30').map(asSeed));
  });
  test(`kept in the tab's sessionStorage under "${STORAGE_KEY}"`, async () => {
    assert.ok(storage().getItem(STORAGE_KEY), 'something is kept under the key');
  });
});

describe('bookTheatre (B1 to B7 again)', () => {
  test('scenario 17: 22 Dec, Theatre 1, 10:30, 60: TB-13, Booked, booked now by the user, nothing else recorded', async () => {
    const c = dc({ procedureId: PROC.hernia, priority: 'elective', date: '2026-12-22', theatreId: 'T1', start: '10:30', duration: '60', surgeonId: SURGEON.A, anaesthesiaId: ANAES.spinal }, chartPatient, 'Made-up: left side.');
    const made = await data.bookTheatre(c, o());
    const want = {
      id: 'TB-13',
      number: 13,
      patient: { ...chartPatient },
      date: '2026-12-22',
      theatreId: 'T1',
      start: '10:30',
      durationMinutes: 60,
      procedureId: PROC.hernia,
      priority: 'elective',
      surgeonId: SURGEON.A,
      anaesthesiaId: ANAES.spinal,
      note: 'Made-up: left side.',
      status: 'booked',
      bookedAt: LOAD,
      bookedBy: by,
      inAt: null,
      inBy: null,
      signIn: null,
      outAt: null,
      outBy: null,
      outNote: null,
      stoppedAt: null,
      stoppedBy: null,
      reasonId: null,
      stopNote: null,
      rebookedAs: null,
      rebookedFrom: null,
    };
    assert.deepEqual(spec(made), want);
    assert.deepEqual(spec(await one('TB-13')), want);
    assert.equal((await data.listBookings()).length, 13);
  });
  test('the next is TB-14, then TB-15 (two digits at least)', async () => {
    const a = await data.bookTheatre(dc({ date: '2026-12-23', theatreId: 'T1', start: '08:00' }), o());
    const b = await data.bookTheatre(dc({ date: '2026-12-23', theatreId: 'T2', start: '08:00' }, faraji), o());
    assert.deepEqual([a.id, a.number, b.id, b.number], ['TB-13', 13, 'TB-14', 14]);
  });
  test('scenario 17: 08:30: rejected, BookingRefused with TB-10 then TB-11; nothing made', async () => {
    const before = await list();
    await bookingRefused(data.bookTheatre(dc({ date: '2026-12-22', theatreId: 'T1', start: '08:30' }), o()), [
      r('start', 'theatreOverlap', 'TB-10'),
      r('start', 'theatreOverlap', 'TB-11'),
    ]);
    await unchanged(before);
    assert.equal((await data.bookTheatre(dc({ date: '2026-12-22', theatreId: 'T1', start: '10:30' }), o())).id, 'TB-13', 'the number was not used up');
  });
  test('B1 and B2: rejected with the fields', async () => {
    await bookingRefused(data.bookTheatre(dc({ surgeonId: null, duration: '721' }), o()), [r('surgeon', 'required'), r('duration', 'outOfRange')]);
  });
  test('B3 with "now" handed in: 10:29 rejected as past, 10:30 made', async () => {
    const e = { priority: 'emergency' as const, date: '2026-12-21', theatreId: 'T2' };
    await bookingRefused(data.bookTheatre(dc({ ...e, start: '10:29' }), o()), [r('start', 'past')]);
    assert.equal((await data.bookTheatre(dc({ ...e, start: '10:30' }), o())).id, 'TB-13');
  });
  test('B4 and B5: elective, Saturday 26 Dec, Theatre 1, 16:30: rejected; as an emergency, made', async () => {
    const c = { date: '2026-12-26', theatreId: 'T1', start: '16:30' };
    await bookingRefused(data.bookTheatre(dc(c), o()), [r('date', 'closedDay'), r('start', 'outsideHours')]);
    assert.equal((await data.bookTheatre(dc({ ...c, priority: 'emergency' }), o())).status, 'booked');
  });
  test('scenario 21: the same patient twice: TB-13 made; Minor theatre 11:30 rejected (TB-13); 12:00 made as TB-14', async () => {
    await data.bookTheatre(dc({ priority: 'emergency', date: '2026-12-21', theatreId: 'T2', start: '11:00' }), o());
    const c = { date: '2026-12-21', theatreId: 'MT', start: '11:30', duration: '30' };
    await bookingRefused(data.bookTheatre(dc(c), o()), [r('start', 'patientOverlap', 'TB-13')]);
    assert.equal((await data.bookTheatre(dc({ ...c, start: '12:00' }), o())).id, 'TB-14');
  });
  test('a booking made counts in the next one’s B6', async () => {
    await data.bookTheatre(dc({ date: '2026-12-23', theatreId: 'T1', start: '08:00' }), o());
    await bookingRefused(data.bookTheatre(dc({ date: '2026-12-23', theatreId: 'T1', start: '08:30' }, faraji), o()), [r('start', 'theatreOverlap', 'TB-13')]);
  });
});

describe('intoTheatre (S1, I1, R3, R6)', () => {
  test('scenario 9: TB-03 at 10:30 with all three ticks: In theatre, in at 10:30 by the user, the sign-in kept; nothing else changed', async () => {
    const before = spec(await one('TB-03'));
    const got = await data.intoTheatre('TB-03', { ...o(), inAt: LOAD, signIn: { ...ALL_TICKED } });
    const want = { ...before, status: 'inTheatre', inAt: LOAD, inBy: by, signIn: { ...ALL_TICKED } };
    assert.deepEqual(spec(got), want);
    assert.deepEqual(spec(await one('TB-03')), want);
  });
  test('scenario 10: 00:00 of the day accepted', async () => {
    assert.equal((await data.intoTheatre('TB-03', { ...o(), inAt: '2026-12-21T00:00', signIn: ALL_TICKED })).inAt, '2026-12-21T00:00');
  });
  test('scenario 10: 23:59 the day before (R3), 10:31 (R3): rejected, unchanged', async () => {
    const before = await list();
    await transitionRefused(data.intoTheatre('TB-03', { ...o(), inAt: '2026-12-20T23:59', signIn: ALL_TICKED }), 'R3');
    await transitionRefused(data.intoTheatre('TB-03', { ...o(), inAt: '2026-12-21T10:31', signIn: ALL_TICKED }), 'R3');
    await unchanged(before);
  });
  test('R6: a tick missing: rejected, unchanged', async () => {
    const before = await list();
    await transitionRefused(data.intoTheatre('TB-03', { ...o(), inAt: LOAD, signIn: { identity: true, siteMarked: true, anaesthesiaCheck: false } }), 'R6');
    await transitionRefused(data.intoTheatre('TB-06', { ...o(), inAt: LOAD, signIn: { identity: false, siteMarked: false, anaesthesiaCheck: false } }), 'R6');
    await unchanged(before);
  });
});

describe('outOfTheatre (S2, R4)', () => {
  test('scenario 11: TB-02 out at 10:30 with a note: Done, in at 09:25 kept, out by the user', async () => {
    const before = spec(await one('TB-02'));
    const got = await data.outOfTheatre('TB-02', { ...o(), outAt: LOAD, note: 'Perforated duodenal ulcer, oversewn.' });
    const want = { ...before, status: 'done', outAt: LOAD, outBy: by, outNote: 'Perforated duodenal ulcer, oversewn.' };
    assert.deepEqual(spec(got), want);
    assert.deepEqual(spec(await one('TB-02')), want);
    assert.equal(before['inAt'], '2026-12-21T09:25');
  });
  test('scenario 11: 09:25 (equal to in) accepted, with no note', async () => {
    const got = await data.outOfTheatre('TB-02', { ...o(), outAt: '2026-12-21T09:25', note: '' });
    assert.deepEqual([got.status, got.outAt, got.outNote ?? ''], ['done', '2026-12-21T09:25', '']);
  });
  test('scenario 11: 09:24 (R4 beforeIn) and 10:31 (R4 future): rejected, unchanged', async () => {
    const before = await list();
    await transitionRefused(data.outOfTheatre('TB-02', { ...o(), outAt: '2026-12-21T09:24', note: '' }), 'R4');
    await transitionRefused(data.outOfTheatre('TB-02', { ...o(), outAt: '2026-12-21T10:31', note: '' }), 'R4');
    await unchanged(before);
  });
  test('into, then out: TB-03 Done', async () => {
    await data.intoTheatre('TB-03', { ...o(), inAt: '2026-12-21T09:00', signIn: ALL_TICKED });
    const got = await data.outOfTheatre('TB-03', { ...o(), outAt: '2026-12-21T10:15', note: '' });
    assert.deepEqual([got.status, got.inAt, got.outAt], ['done', '2026-12-21T09:00', '2026-12-21T10:15']);
  });
});

describe('postpone and cancel (S3, S4, R5)', () => {
  test('scenario 12: TB-06 with "Other" and no note, or only spaces, or no reason: rejected (R5), unchanged', async () => {
    const before = await list();
    await transitionRefused(data.postpone('TB-06', { ...o(), reasonId: OTHER, note: '' }), 'R5');
    await transitionRefused(data.postpone('TB-06', { ...o(), reasonId: OTHER, note: '   ' }), 'R5');
    await transitionRefused(data.postpone('TB-06', { ...o(), reasonId: null, note: 'Made-up note' }), 'R5');
    await transitionRefused(data.cancel('TB-06', { ...o(), reasonId: null, note: '' }), 'R5');
    await unchanged(before);
  });
  test('scenario 12: TB-06 postponed with "Other" and a note: stopped now by the user', async () => {
    const before = spec(await one('TB-06'));
    const got = await data.postpone('TB-06', { ...o(), reasonId: OTHER, note: 'Made-up: surgeon called away.' });
    const want = { ...before, status: 'postponed', stoppedAt: LOAD, stoppedBy: by, reasonId: OTHER, stopNote: 'Made-up: surgeon called away.' };
    assert.deepEqual(spec(got), want);
    assert.deepEqual(spec(await one('TB-06')), want);
  });
  test('scenario 13: TB-09 cancelled, "Patient declined", no note', async () => {
    const before = spec(await one('TB-09'));
    const got = spec(await data.cancel('TB-09', { ...o(), reasonId: REASON.declined, note: '' }));
    if (got['stopNote'] === '') got['stopNote'] = null;
    assert.deepEqual(got, { ...before, status: 'cancelled', stoppedAt: LOAD, stoppedBy: by, reasonId: REASON.declined, stopNote: null });
  });
  test('scenario 6: TB-12 (an earlier day) can be cancelled', async () => {
    assert.equal((await data.cancel('TB-12', { ...o(), reasonId: REASON.didNotAttend, note: '' })).status, 'cancelled');
  });
  test('TB-10 (a later day) can be postponed', async () => {
    assert.equal((await data.postpone('TB-10', { ...o(), reasonId: REASON.timeRanOut, note: '' })).status, 'postponed');
  });
});

describe('scenario 25: transitions refused, the booking unchanged', () => {
  const cases: [string, string, (d: typeof data) => Promise<unknown>][] = [
    ['intoTheatre on TB-10 (dated tomorrow)', 'I1', (d) => d.intoTheatre('TB-10', { ...o(), inAt: LOAD, signIn: ALL_TICKED })],
    ['intoTheatre on TB-12 (dated three days ago; its time accepted by R3)', 'I1', (d) => d.intoTheatre('TB-12', { ...o(), inAt: LOAD, signIn: ALL_TICKED })],
    ['cancel on TB-02 (in theatre)', 'S5', (d) => d.cancel('TB-02', { ...o(), reasonId: REASON.declined, note: '' })],
    ['postpone on TB-02 (in theatre)', 'S5', (d) => d.postpone('TB-02', { ...o(), reasonId: REASON.timeRanOut, note: '' })],
    ['postpone on TB-01 (done)', 'S6', (d) => d.postpone('TB-01', { ...o(), reasonId: REASON.declined, note: '' })],
    ['outOfTheatre on TB-05 (done)', 'S6', (d) => d.outOfTheatre('TB-05', { ...o(), outAt: LOAD, note: '' })],
    ['intoTheatre on TB-07 (postponed, dated today)', 'S6', (d) => d.intoTheatre('TB-07', { ...o(), inAt: LOAD, signIn: ALL_TICKED })],
    ['cancel on TB-07 (postponed)', 'S6', (d) => d.cancel('TB-07', { ...o(), reasonId: REASON.declined, note: '' })],
    ['postpone on TB-08 (cancelled)', 'S6', (d) => d.postpone('TB-08', { ...o(), reasonId: REASON.declined, note: '' })],
    ['outOfTheatre on TB-03 (booked)', 'S7', (d) => d.outOfTheatre('TB-03', { ...o(), outAt: LOAD, note: '' })],
    ['intoTheatre on TB-02 (in theatre)', 'S8', (d) => d.intoTheatre('TB-02', { ...o(), inAt: LOAD, signIn: ALL_TICKED })],
  ];
  for (const [what, rule, call] of cases) {
    test(`${what}: ${rule}`, async () => {
      const before = await list();
      await transitionRefused(call(data), rule);
      await unchanged(before);
    });
  }
  test('a case once Done stays Done: TB-02 out, then cancel (S6)', async () => {
    await data.outOfTheatre('TB-02', { ...o(), outAt: LOAD, note: '' });
    await transitionRefused(data.cancel('TB-02', { ...o(), reasonId: REASON.declined, note: '' }), 'S6');
    assert.equal((await one('TB-02')).status, 'done');
  });
});

describe('rebook (RB1)', () => {
  const s15 = dc({ procedureId: PROC.debridement, priority: 'elective', date: '2026-12-22', theatreId: 'T2', start: '10:00', duration: '60', surgeonId: SURGEON.C, anaesthesiaId: ANAES.general }, faraji);
  test('scenario 15: TB-07 to 22 Dec, Theatre 2, 10:00: TB-13 rebooked from TB-07; TB-07 rebooked as TB-13, still Postponed', async () => {
    const before = spec(await one('TB-07'));
    const made = await data.rebook('TB-07', s15, o());
    assert.deepEqual(
      [made.id, made.status, made.rebookedFrom, made.rebookedAs, made.date, made.theatreId, made.start, made.durationMinutes, made.patient.key, made.procedureId, made.surgeonId, made.anaesthesiaId, made.bookedAt, made.bookedBy],
      ['TB-13', 'booked', 'TB-07', null, '2026-12-22', 'T2', '10:00', 60, 'MOCK-2007', PROC.debridement, SURGEON.C, ANAES.general, LOAD, by],
    );
    assert.deepEqual(spec(await one('TB-07')), { ...before, rebookedAs: 'TB-13' });
    assert.equal((await one('TB-13')).rebookedFrom, 'TB-07');
  });
  test('a second rebooking of TB-07: rejected (RB1), nothing made', async () => {
    await data.rebook('TB-07', s15, o());
    const before = await list();
    await transitionRefused(data.rebook('TB-07', { ...s15, date: '2026-12-23' }, o()), 'RB1');
    await unchanged(before);
  });
  test('rebooking a booking that is not postponed (TB-03): rejected (RB1)', async () => {
    const before = await list();
    await transitionRefused(data.rebook('TB-03', dc({ date: '2026-12-23', theatreId: 'T1', start: '08:00' }, faraji), o()), 'RB1');
    await unchanged(before);
  });
  test('held to B1 to B7: TB-07 into Theatre 1 at 08:30 on 22 Dec: BookingRefused (TB-10, TB-11); TB-07 not marked rebooked', async () => {
    const before = await list();
    await bookingRefused(data.rebook('TB-07', { ...s15, theatreId: 'T1', start: '08:30' }, o()), [r('start', 'theatreOverlap', 'TB-10'), r('start', 'theatreOverlap', 'TB-11')]);
    await unchanged(before);
  });
  test('scenario 23: book TB-13 and TB-14, postpone TB-14, rebook it: TB-15, from TB-14', async () => {
    await data.bookTheatre(dc({ date: '2026-12-23', theatreId: 'T1', start: '08:00' }), o());
    await data.bookTheatre(dc({ date: '2026-12-22', theatreId: 'T2', start: '11:00' }), o());
    await data.postpone('TB-14', { ...o(), reasonId: REASON.notFit, note: '' });
    const made = await data.rebook('TB-14', dc({ date: '2026-12-24', theatreId: 'T2', start: '08:00' }), o());
    assert.deepEqual([made.id, made.rebookedFrom, (await one('TB-14')).rebookedAs, (await one('TB-14')).status], ['TB-15', 'TB-14', 'TB-15', 'postponed']);
  });
});

describe('kept in the tab, and reset', () => {
  test('a fresh copy of the data folder reads the changes back from the tab’s storage', async () => {
    await data.intoTheatre('TB-03', { ...o(), inAt: LOAD, signIn: ALL_TICKED });
    await data.bookTheatre(dc({ date: '2026-12-23', theatreId: 'T1', start: '08:00' }), o());
    const fresh = await dataFolder(`?fresh=${String(Date.now())}`);
    const got = byNumber(await fresh.listBookings());
    assert.deepEqual(got.map(spec), (await list()).map(spec));
    assert.equal(got.find((b) => b.id === 'TB-03')?.status, 'inTheatre');
    assert.equal((await fresh.bookTheatre(dc({ date: '2026-12-23', theatreId: 'T2', start: '08:00' }, faraji), o())).id, 'TB-14', 'the next id from what is kept');
  });
  test('resetMock after changes: the starting list again, and the next new booking is TB-13 again', async () => {
    await data.intoTheatre('TB-03', { ...o(), inAt: LOAD, signIn: ALL_TICKED });
    await data.cancel('TB-12', { ...o(), reasonId: REASON.declined, note: '' });
    await data.bookTheatre(dc({ date: '2026-12-23', theatreId: 'T1', start: '08:00' }), o());
    await data.resetMock(LOAD);
    assert.deepEqual((await list()).map(asSeed), seed(LOAD).map(asSeed));
    assert.equal((await data.bookTheatre(dc({ date: '2026-12-23', theatreId: 'T1', start: '08:00' }), o())).id, 'TB-13');
  });
});
