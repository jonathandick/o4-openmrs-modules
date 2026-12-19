// The data folder against its mock: the made-up starting list (`seedBodies`) and `listBodies`,
// `bodyOfPatient`, `admit`, `admitFromChart`, `release` and `resetMock` as "What is read and what is
// saved" gives them, with the rejections of M3 to M5, C4 (D1, D2), A2 and R1 (scenario 23 whole,
// and scenarios 8 to 11, 14, 16, 18 and 22 as the data folder sees them). The tab's
// `sessionStorage` is an in-memory stand-in (clinical/module.mts). No browser, no backend. Not
// proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import {
  LOAD,
  OTHER,
  PLACE,
  REL,
  SETTINGS,
  STORAGE_KEY,
  addDays,
  admission,
  dataFolder,
  emptyAdmission,
  emptyRelease,
  plain,
  r,
  releasing,
  seed,
  storage,
  type Body,
  type ChartPatient,
  type Death,
  type Refusal,
} from './module.mts';

const data = await dataFolder();
const by = 'Made-up User';
/** `{ by, now }` as the spec gives them; the settings left to the defaults. */
const o = (now = LOAD) => ({ by, now });

const patient: ChartPatient = { uuid: 'made-up-uuid-1', name: 'Madeup Morguecheck', identifier: '10000Y', sex: 'F', birthDate: '1990-05-02' };
const other: ChartPatient = { uuid: 'made-up-uuid-2', name: 'Madeup Morguechecktwo', identifier: '10001W', sex: 'M', birthDate: null };
const died: Death = { dead: true, deathAt: '2026-12-18T22:40', cause: 'Made-up cause for a check' };
const notDead: Death = { dead: false, deathAt: null, cause: null };
/** Scenario 16's admission from the chart: Compartment 2, now, "T-1300", in this hospital. */
const s16 = admission({ compartmentId: 'MC-02', admittedAt: LOAD, tagNumber: 'T-1300', placeOfDeathId: PLACE.hospital });

const FIELDS = [
  'id', 'number', 'deceased', 'deathAt', 'cause', 'placeOfDeathId', 'notifiedAt', 'notifiedBy', 'status', 'admittedAt', 'admittedBy', 'compartmentId', 'tagNumber',
  'policeCase', 'policeReference', 'admissionNote', 'releasedAt', 'releasedBy', 'collector', 'permitNumber', 'policeCleared', 'releaseNote',
] as const;
/** A body's fields as the spec names them, and no others (in the deceased and the collector too). */
function spec(b: Body): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of FIELDS) out[k] = b[k];
  const d = b.deceased;
  out['deceased'] = d && { key: d.key, uuid: d.uuid, name: d.name, identifier: d.identifier, sex: d.sex, age: d.age };
  const c = b.collector;
  out['collector'] = c && { name: c.name, relationshipId: c.relationshipId, relationshipOther: c.relationshipOther, idNumber: c.idNumber, phone: c.phone };
  return out;
}
const byNumber = (bs: Body[]) => [...bs].sort((a, b) => a.number - b.number);
const list = async () => (await data.listBodies()).map(spec);
const one = async (id: string): Promise<Body> => {
  const b = (await data.listBodies()).find((x) => x.id === id);
  assert.ok(b, `${id} is listed`);
  return b;
};
const seededSpec = (id: string, load = LOAD) => spec(seed(load).find((b) => b.id === id) as Body);

/** A rejection: an Error of that name, with `refusals` or `rule`. */
async function rejected(p: Promise<unknown>, name: string, check: (e: Error & { refusals?: Refusal[]; rule?: string }) => void = () => {}): Promise<void> {
  await assert.rejects(p, (e: Error & { refusals?: Refusal[]; rule?: string }) => {
    assert.ok(e instanceof Error, 'an Error');
    assert.equal(e.name, name);
    check(e);
    return true;
  });
}
const transition = (p: Promise<unknown>, rule: string) => rejected(p, 'TransitionRefused', (e) => assert.equal(e.rule, rule));
const admissionRefused = (p: Promise<unknown>, refusals: Refusal[]) => rejected(p, 'AdmissionRefused', (e) => assert.deepEqual(plain(e.refusals ?? []), refusals));
const releaseRefused = (p: Promise<unknown>, refusals: Refusal[]) => rejected(p, 'ReleaseRefused', (e) => assert.deepEqual(plain(e.refusals ?? []), refusals));
/** The list is as it was. */
async function unchanged(before: Record<string, unknown>[]): Promise<void> {
  assert.deepEqual(await list(), before);
}

beforeEach(async () => {
  storage().clear();
  await data.resetMock(LOAD);
});

describe('the made-up starting list', () => {
  test('seedBodies(Mon 21 Dec 2026 10:30): the twelve of the spec’s tables, field by field', () => {
    assert.deepEqual(byNumber(data.seedBodies(LOAD)).map(spec), seed(LOAD).map(spec));
  });
  test('seedBodies(Mon 1 Mar 2027 07:00): dated from load (D − 12 is 17 Feb, D − 1 28 Feb), times as written', () => {
    const load = '2027-03-01T07:00';
    assert.deepEqual(byNumber(data.seedBodies(load)).map(spec), seed(load).map(spec));
  });
  test('every made-up deceased’s key is their identifier, uuid null; every name made up', () => {
    for (const b of data.seedBodies(LOAD)) {
      assert.equal(b.deceased.key, b.deceased.identifier, b.id);
      assert.equal(b.deceased.uuid, null, b.id);
      assert.match(b.deceased.name, /Mockpatient$/, b.id);
      if (b.collector) assert.match(b.collector.name, /Mockrelative$/, b.id);
    }
  });
  test('listBodies after resetMock(load): the starting list dated from load, in number order', async () => {
    assert.deepEqual(await list(), seed(LOAD).map(spec));
  });
  test('resetMock(another load): dated from it', async () => {
    await data.resetMock('2026-12-30T10:30');
    assert.deepEqual(await list(), seed('2026-12-30T10:30').map(spec));
  });
  test('resetMock() with no load: dated from the clock’s now (today’s date on this machine)', async () => {
    const today = () => {
      const n = new Date();
      return `${String(n.getFullYear())}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
    };
    const before = today();
    await data.resetMock();
    const after = today();
    const mb01 = await one('MB-01');
    assert.ok([`${before}T06:50`, `${after}T06:50`].includes(mb01.deathAt as string), `MB-01 died ${String(mb01.deathAt)}`);
    const mb12 = await one('MB-12');
    assert.ok([`${addDays(before, -8)}T10:00`, `${addDays(after, -8)}T10:00`].includes(mb12.releasedAt as string), `MB-12 released ${String(mb12.releasedAt)}`);
  });
  test(`kept in the tab's sessionStorage under "${STORAGE_KEY}"`, () => {
    assert.ok(storage().getItem(STORAGE_KEY), 'something is kept under the key');
  });
  test('bodyOfPatient: no seeded body has a uuid, so none is found, not by identifier either', async () => {
    assert.equal(await data.bodyOfPatient('MOCK-3001'), null);
    assert.equal(await data.bodyOfPatient(patient.uuid), null);
  });
});

describe('admit (scenario 8, A2 again)', () => {
  test('scenario 8: MB-01 into Compartment 3, tag T-1204: admitted now by the user, the answers kept, nothing else changed', async () => {
    const made = await data.admit('MB-01', admission(), o());
    const want = { ...seededSpec('MB-01'), status: 'admitted', admittedAt: LOAD, admittedBy: by, compartmentId: 'MC-03', tagNumber: 'T-1204', placeOfDeathId: PLACE.hospital, policeCase: false, policeReference: null, admissionNote: null };
    assert.deepEqual(spec(made), want);
    assert.deepEqual(spec(await one('MB-01')), want);
    for (const b of seed()) if (b.id !== 'MB-01') assert.deepEqual(spec(await one(b.id)), spec(b), b.id);
  });
  test('text kept trimmed; a note kept; the place replacing the notified one; a police case with its reference', async () => {
    const made = await data.admit(
      'MB-02',
      admission({ compartmentId: 'MC-02', tagNumber: '  t-1205 ', placeOfDeathId: PLACE.unknown, policeCase: true, policeReference: ' OB/120/2026 ', note: '  Made-up note.  ' }),
      o(),
    );
    assert.equal(made.tagNumber, 't-1205');
    assert.equal(made.placeOfDeathId, PLACE.unknown);
    assert.equal(made.policeCase, true);
    assert.equal(made.policeReference, 'OB/120/2026');
    assert.equal(made.admissionNote, 'Made-up note.');
  });
  test('an empty note and a reference given for a body that is not a police case are kept as null', async () => {
    const made = await data.admit('MB-02', admission({ compartmentId: 'MC-02', tagNumber: 'T-1205', policeCase: false, policeReference: 'OB/999/2026', note: '   ' }), o());
    assert.equal(made.policeCase, false);
    assert.equal(made.policeReference, null);
    assert.equal(made.admissionNote, null);
  });
  test('scenario 9: MB-02 at 09:39 refused beforeDeath; " t-1203 " duplicate with MB-03; a police case without reference required; nothing changed', async () => {
    const before = await list();
    await admissionRefused(data.admit('MB-02', admission({ compartmentId: 'MC-02', admittedAt: '2026-12-21T09:39' }), o()), [r('admittedAt', 'beforeDeath')]);
    await admissionRefused(data.admit('MB-02', admission({ compartmentId: 'MC-02', tagNumber: ' t-1203 ' }), o()), [r('tagNumber', 'duplicate', 'MB-03')]);
    await admissionRefused(data.admit('MB-02', admission({ compartmentId: 'MC-02', policeCase: true, policeReference: '' }), o()), [r('policeReference', 'required')]);
    await admissionRefused(data.admit('MB-02', admission({ admittedAt: '2026-12-21T10:31' }), o()), [r('admittedAt', 'future')]);
    await unchanged(before);
  });
  test('scenario 9: "T-1190" (MB-11, released) accepted at 09:40', async () => {
    const made = await data.admit('MB-02', admission({ compartmentId: 'MC-02', admittedAt: '2026-12-21T09:40', tagNumber: 'T-1190' }), o());
    assert.equal(made.status, 'admitted');
  });
  test('Compartment 4 full: AdmissionRefused, compartment full; nothing answered: every field required, in order', async () => {
    await admissionRefused(data.admit('MB-01', admission({ compartmentId: 'MC-04' }), o()), [r('compartment', 'full')]);
    await admissionRefused(data.admit('MB-01', emptyAdmission(), o()), [r('compartment', 'required'), r('admittedAt', 'required'), r('tagNumber', 'required'), r('placeOfDeath', 'required')]);
  });
  test('"now" comes from the options: at 06:00 the next day 10:31 is accepted', async () => {
    const made = await data.admit('MB-01', admission({ admittedAt: '2026-12-21T10:31' }), o('2026-12-22T06:00'));
    assert.equal(made.admittedAt, '2026-12-21T10:31');
  });
  test('the settings, when handed in, are the ones checked: Compartment 3 at capacity 1 is full', async () => {
    const settings = { ...SETTINGS, compartments: SETTINGS.compartments.map((c) => (c.id === 'MC-03' ? { ...c, capacity: 1 } : c)) };
    await admissionRefused(data.admit('MB-01', admission(), { by, now: LOAD, settings }), [r('compartment', 'full')]);
  });
  test('a compartment filled by admissions: Compartment 3 (1 of 3) takes MB-01 and a body from the chart, then refuses full', async () => {
    await data.admit('MB-01', admission({ tagNumber: 'T-1204' }), o());
    await data.admitFromChart(patient, died, admission({ tagNumber: 'T-1206' }), o());
    await admissionRefused(data.admitFromChart(other, died, admission({ tagNumber: 'T-1207' }), o()), [r('compartment', 'full')]);
  });
  test('a tag admitted is then a duplicate', async () => {
    await data.admit('MB-01', admission({ tagNumber: 'T-1204' }), o());
    await admissionRefused(data.admit('MB-02', admission({ compartmentId: 'MC-02', tagNumber: 't-1204' }), o()), [r('tagNumber', 'duplicate', 'MB-01')]);
  });
});

describe('release (scenarios 10, 11, 14, R1 again)', () => {
  test('scenario 10: MB-03 to Zuhura Mockrelative, Other: Cousin: released now by the user, the answers kept, nothing else changed', async () => {
    const c = releasing({ relationshipId: OTHER, relationshipOther: 'Cousin', phone: '0700 000 333', permitNumber: 'BP-MOCK-0102' });
    const made = await data.release('MB-03', c, o());
    const want = {
      ...seededSpec('MB-03'),
      status: 'released',
      releasedAt: LOAD,
      releasedBy: by,
      collector: { name: 'Zuhura Mockrelative', relationshipId: OTHER, relationshipOther: 'Cousin', idNumber: 'MOCKID-61203', phone: '0700 000 333' },
      permitNumber: 'BP-MOCK-0102',
      policeCleared: null,
      releaseNote: null,
    };
    assert.deepEqual(spec(made), want);
    assert.deepEqual(spec(await one('MB-03')), want);
    for (const b of seed()) if (b.id !== 'MB-03') assert.deepEqual(spec(await one(b.id)), spec(b), b.id);
  });
  test('trimmed; the phone kept as typed, trimmed; a note kept; an empty relationshipOther null; policeCleared null for a body that is not a police case, even ticked', async () => {
    const made = await data.release(
      'MB-04',
      releasing({ collectorName: '  Neema Mockrelative ', relationshipId: REL.sibling, relationshipOther: '', idNumber: ' MOCKID-70001 ', phone: '  0711 000 444 ', permitNumber: ' BP-MOCK-0200 ', policeCleared: true, note: ' Made-up note. ' }),
      o(),
    );
    assert.deepEqual(made.collector && { ...made.collector }, { name: 'Neema Mockrelative', relationshipId: REL.sibling, relationshipOther: null, idNumber: 'MOCKID-70001', phone: '0711 000 444' });
    assert.equal(made.permitNumber, 'BP-MOCK-0200');
    assert.equal(made.policeCleared, null);
    assert.equal(made.releaseNote, 'Made-up note.');
  });
  test('scenario 11: MB-06, a police case: refused required until cleared; then released, policeCleared true', async () => {
    await releaseRefused(data.release('MB-06', releasing({ policeCleared: false }), o()), [r('policeCleared', 'required')]);
    const made = await data.release('MB-06', releasing({ policeCleared: true }), o());
    assert.equal(made.status, 'released');
    assert.equal(made.policeCleared, true);
    assert.equal(made.policeReference, 'OB/112/2026');
  });
  test('scenario 10’s refusals: 22:14 beforeAdmission, 10:31 future, Other without words, "07000000" invalid; nothing changed', async () => {
    const before = await list();
    await releaseRefused(data.release('MB-03', releasing({ releasedAt: '2026-12-20T22:14' }), o()), [r('releasedAt', 'beforeAdmission')]);
    await releaseRefused(data.release('MB-03', releasing({ releasedAt: '2026-12-21T10:31' }), o()), [r('releasedAt', 'future')]);
    await releaseRefused(data.release('MB-03', releasing({ relationshipId: OTHER, relationshipOther: ' ' }), o()), [r('relationshipOther', 'required')]);
    await releaseRefused(data.release('MB-03', releasing({ phone: '07000000' }), o()), [r('phone', 'invalid')]);
    await releaseRefused(data.release('MB-03', { ...emptyRelease(), releasedAt: LOAD }, o()), [
      r('collectorName', 'required'),
      r('relationship', 'required'),
      r('idNumber', 'required'),
      r('phone', 'required'),
      r('permitNumber', 'required'),
    ]);
    await unchanged(before);
  });
  test('scenario 10: at 22:15 (the admission) accepted', async () => {
    const made = await data.release('MB-03', releasing({ releasedAt: '2026-12-20T22:15' }), o());
    assert.equal(made.releasedAt, '2026-12-20T22:15');
  });
  test('scenario 14: with requireBurialPermit false, a release with no permit is saved with permitNumber null', async () => {
    const settings = { ...SETTINGS, requireBurialPermit: false };
    const made = await data.release('MB-03', releasing({ permitNumber: '' }), { by, now: LOAD, settings });
    assert.equal(made.status, 'released');
    assert.equal(made.permitNumber, null);
    assert.equal((await one('MB-03')).permitNumber, null);
  });
  test('without settings the defaults hold: no permit is refused required', async () => {
    await releaseRefused(data.release('MB-03', releasing({ permitNumber: '' }), o()), [r('permitNumber', 'required')]);
  });
  test('a body admitted then released here: MB-01 admitted, released', async () => {
    await data.admit('MB-01', admission(), o());
    const made = await data.release('MB-01', releasing(), o());
    assert.equal(made.status, 'released');
    assert.equal(made.compartmentId, 'MC-03');
  });
});

describe('admitFromChart (scenarios 16 to 18, C4)', () => {
  test('scenario 16: MB-13, admitted (not awaiting), the deceased from the patient, the death from the backend, notified when admitted', async () => {
    const made = await data.admitFromChart(patient, died, s16, o());
    const want = {
      id: 'MB-13',
      number: 13,
      deceased: { key: patient.uuid, uuid: patient.uuid, name: patient.name, identifier: patient.identifier, sex: 'F', age: 36 },
      deathAt: '2026-12-18T22:40',
      cause: 'Made-up cause for a check',
      placeOfDeathId: PLACE.hospital,
      notifiedAt: LOAD,
      notifiedBy: by,
      status: 'admitted',
      admittedAt: LOAD,
      admittedBy: by,
      compartmentId: 'MC-02',
      tagNumber: 'T-1300',
      policeCase: false,
      policeReference: null,
      admissionNote: null,
      releasedAt: null,
      releasedBy: null,
      collector: null,
      permitNumber: null,
      policeCleared: null,
      releaseNote: null,
    };
    assert.deepEqual(spec(made), want);
    assert.deepEqual((await list()).map((b) => b['id']), [...seed().map((b) => b.id), 'MB-13']);
    assert.deepEqual(spec((await data.bodyOfPatient(patient.uuid)) as Body), want);
    assert.equal(await data.bodyOfPatient(other.uuid), null);
  });
  test('notifiedAt is the admission’s time, not now', async () => {
    const made = await data.admitFromChart(patient, died, admission({ ...s16, admittedAt: '2026-12-19T08:00' }), o());
    assert.equal(made.notifiedAt, '2026-12-19T08:00');
    assert.equal(made.admittedAt, '2026-12-19T08:00');
  });
  test('the next ids: MB-13, then MB-14 (two digits at least)', async () => {
    assert.equal((await data.admitFromChart(patient, died, s16, o())).id, 'MB-13');
    const second = await data.admitFromChart(other, died, admission({ compartmentId: 'MC-03', tagNumber: 'T-1301' }), o());
    assert.equal(second.id, 'MB-14');
    assert.equal(second.number, 14);
  });
  test('age by I1: at the date of death (born 19 Dec 1990, died 18 Dec 2026: 35); at today without a death date (36); null without a birth date', async () => {
    const a = await data.admitFromChart({ ...patient, birthDate: '1990-12-19' }, died, s16, o());
    assert.equal(a.deceased.age, 35);
    const b = await data.admitFromChart({ ...other, birthDate: '1990-12-19' }, { dead: true, deathAt: null, cause: null }, admission({ compartmentId: 'MC-03', tagNumber: 'T-1301' }), o());
    assert.equal(b.deceased.age, 36);
    assert.equal(b.deathAt, null);
    assert.equal(b.cause, null);
    await data.resetMock(LOAD);
    const c = await data.admitFromChart(other, died, s16, o());
    assert.equal(c.deceased.age, null);
  });
  test('scenario 16: 22:39 refused beforeDeath, 22:40 accepted; no place → required', async () => {
    await admissionRefused(data.admitFromChart(patient, died, admission({ ...s16, admittedAt: '2026-12-18T22:39' }), o()), [r('admittedAt', 'beforeDeath')]);
    await admissionRefused(data.admitFromChart(patient, died, admission({ ...s16, placeOfDeathId: null }), o()), [r('placeOfDeath', 'required')]);
    const made = await data.admitFromChart(patient, died, admission({ ...s16, admittedAt: '2026-12-18T22:40' }), o());
    assert.equal(made.admittedAt, '2026-12-18T22:40');
  });
  test('scenario 19: no time of death: 1 Dec 2026 00:00 accepted', async () => {
    const made = await data.admitFromChart(patient, { dead: true, deathAt: null, cause: 'Made-up cause for a check' }, admission({ ...s16, admittedAt: '2026-12-01T00:00' }), o());
    assert.equal(made.admittedAt, '2026-12-01T00:00');
  });
  test('a refused admission does not use up a number: the next made is still MB-13', async () => {
    await admissionRefused(data.admitFromChart(patient, died, admission({ ...s16, compartmentId: 'MC-04' }), o()), [r('compartment', 'full')]);
    await transition(data.admitFromChart(other, notDead, s16, o()), 'D1');
    assert.equal((await data.admitFromChart(patient, died, s16, o())).id, 'MB-13');
  });
  test('scenario 18: the body made from the chart released (Neema Mockrelative, Sibling): released, 1 day', async () => {
    await data.admitFromChart(patient, died, s16, o());
    const made = await data.release(
      'MB-13',
      releasing({ collectorName: 'Neema Mockrelative', relationshipId: REL.sibling, idNumber: 'MOCKID-70001', phone: '0711 000 444', permitNumber: 'BP-MOCK-0200' }),
      o(),
    );
    assert.equal(made.status, 'released');
    assert.equal(made.releasedAt, LOAD);
    assert.deepEqual(made.collector && { ...made.collector }, { name: 'Neema Mockrelative', relationshipId: REL.sibling, relationshipOther: null, idNumber: 'MOCKID-70001', phone: '0711 000 444' });
    assert.equal(made.permitNumber, 'BP-MOCK-0200');
    assert.equal((await data.bodyOfPatient(patient.uuid))?.status, 'released');
  });
});

describe('scenario 23: the data folder rejects, each before any refusal of A2 or R1', () => {
  test('admit on MB-99: NotFound (an empty candidate too)', async () => {
    await rejected(data.admit('MB-99', emptyAdmission(), o()), 'NotFound');
    await rejected(data.admit('MB-99', admission(), o()), 'NotFound');
  });
  test('release on MB-99: NotFound', async () => {
    await rejected(data.release('MB-99', emptyRelease(), o()), 'NotFound');
  });
  test('admit on MB-03 (admitted): TransitionRefused M4, an empty candidate too', async () => {
    await transition(data.admit('MB-03', emptyAdmission(), o()), 'M4');
    await transition(data.admit('MB-03', admission(), o()), 'M4');
  });
  test('admit on MB-11 (released): TransitionRefused M5', async () => {
    await transition(data.admit('MB-11', emptyAdmission(), o()), 'M5');
    await transition(data.admit('MB-11', admission(), o()), 'M5');
  });
  test('release on MB-01 (awaiting): TransitionRefused M3', async () => {
    await transition(data.release('MB-01', emptyRelease(), o()), 'M3');
    await transition(data.release('MB-01', releasing(), o()), 'M3');
  });
  test('release on MB-12 (released): TransitionRefused M5', async () => {
    await transition(data.release('MB-12', emptyRelease(), o()), 'M5');
    await transition(data.release('MB-12', releasing(), o()), 'M5');
  });
  test('admitFromChart with death.dead false: D1 (an empty candidate too)', async () => {
    await transition(data.admitFromChart(patient, notDead, emptyAdmission(), o()), 'D1');
    await transition(data.admitFromChart(patient, { ...notDead, cause: 'Made-up cause for a check' }, s16, o()), 'D1');
  });
  test('admitFromChart a second time for the same patient: D2, the first admitted or released', async () => {
    await data.admitFromChart(patient, died, s16, o());
    await transition(data.admitFromChart(patient, died, emptyAdmission(), o()), 'D2');
    await transition(data.admitFromChart(patient, died, admission({ compartmentId: 'MC-03', tagNumber: 'T-1301' }), o()), 'D2');
    await data.release('MB-13', releasing(), o());
    await transition(data.admitFromChart(patient, died, admission({ compartmentId: 'MC-03', tagNumber: 'T-1301' }), o()), 'D2');
  });
  test('D1 before D2: a patient with a record, no longer recorded as deceased', async () => {
    await data.admitFromChart(patient, died, s16, o());
    await transition(data.admitFromChart(patient, notDead, s16, o()), 'D1');
  });
  test('each rejection leaves the list as it was', async () => {
    const before = await list();
    for (const p of [
      data.admit('MB-99', emptyAdmission(), o()),
      data.admit('MB-03', admission(), o()),
      data.admit('MB-11', admission(), o()),
      data.release('MB-01', releasing(), o()),
      data.release('MB-12', releasing(), o()),
      data.admitFromChart(patient, notDead, s16, o()),
    ])
      await assert.rejects(p);
    await unchanged(before);
  });
});

describe('kept in the tab (scenario 22)', () => {
  test('changes are read back by a fresh copy of the data folder from the tab’s storage', async () => {
    await data.admit('MB-01', admission(), o());
    await data.release('MB-03', releasing(), o());
    await data.admitFromChart(patient, died, s16, o());
    const fresh = await dataFolder(`?copy=${String(Date.now())}`);
    const bodies = await fresh.listBodies();
    assert.equal(bodies.find((b) => b.id === 'MB-01')?.status, 'admitted');
    assert.equal(bodies.find((b) => b.id === 'MB-03')?.status, 'released');
    assert.equal(bodies.find((b) => b.id === 'MB-13')?.deceased.uuid, patient.uuid);
    assert.equal((await fresh.bodyOfPatient(patient.uuid))?.id, 'MB-13');
    assert.deepEqual((await fresh.listBodies()).map(spec), await list());
  });
  test('the next number is kept too: a fresh copy makes MB-14 after MB-13', async () => {
    await data.admitFromChart(patient, died, s16, o());
    const fresh = await dataFolder(`?copy=${String(Date.now())}b`);
    assert.equal((await fresh.admitFromChart(other, died, admission({ compartmentId: 'MC-03', tagNumber: 'T-1301' }), o())).id, 'MB-14');
  });
  test('resetMock after changes: the starting list again, MB-01 awaiting, no MB-13, the next MB-13 again', async () => {
    await data.admit('MB-01', admission(), o());
    await data.admitFromChart(patient, died, s16, o());
    await data.resetMock(LOAD);
    assert.deepEqual(await list(), seed(LOAD).map(spec));
    assert.equal(await data.bodyOfPatient(patient.uuid), null);
    assert.equal((await data.admitFromChart(patient, died, s16, o())).id, 'MB-13');
  });
});
