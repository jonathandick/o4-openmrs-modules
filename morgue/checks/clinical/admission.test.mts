// Rule A2 of the spec through `src/clinical/admission.ts`: admissionRefusals (scenarios 8, 9, 16,
// 19 and 24 as the pure function sees them). Pure: "now" is handed in. Not proven by planted faults
// (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  COMPARTMENTS,
  LOAD,
  PLACE,
  admission,
  admissionFns,
  emptyAdmission,
  held,
  plain,
  r,
  seed,
  seeded,
  type AdmissionCandidate,
  type AdmissionContext,
  type Body,
  type Compartment,
  type Refusal,
} from './module.mts';

const { admissionRefusals } = await admissionFns();

/** The context: admitting MB-01 (died 06:50) from the starting list, the default compartments, now = load, unless told. */
const ctx = (x: Partial<AdmissionContext> = {}): AdmissionContext => ({
  body: { id: 'MB-01', deathAt: seeded('MB-01').deathAt },
  bodies: seed(),
  compartments: COMPARTMENTS,
  now: LOAD,
  ...x,
});
/** MB-02's context (died 09:40), scenario 9. */
const mb02 = (x: Partial<AdmissionContext> = {}): AdmissionContext => ctx({ body: { id: 'MB-02', deathAt: '2026-12-21T09:40' }, ...x });
const refusals = (c: Partial<AdmissionCandidate>, x: AdmissionContext = ctx()): Refusal[] => plain(admissionRefusals(admission(c), x));
const at = (field: string, c: Partial<AdmissionCandidate>, x: AdmissionContext = ctx()): Refusal[] => refusals(c, x).filter((y) => y.field === field);

describe('admissionRefusals: an empty list when every answer is accepted', () => {
  test('scenario 8: Compartment 3, now, "T-1204", in this hospital', () => assert.deepEqual(refusals({}), []));
  test('with a note, and a police case with its reference', () => assert.deepEqual(refusals({ note: 'Made-up note.', policeCase: true, policeReference: 'OB/120/2026' }), []));
});

describe('compartment', () => {
  test('missing → required (scenario 8: none chosen)', () => assert.deepEqual(at('compartment', { compartmentId: null }), [r('compartment', 'required')]));
  test('an empty id → required', () => assert.deepEqual(at('compartment', { compartmentId: '' }), [r('compartment', 'required')]));
  test('an id not in the settings counts as missing → required', () => assert.deepEqual(at('compartment', { compartmentId: 'MC-99' }), [r('compartment', 'required')]));
  test('Compartment 4, 3 of 3 held → full (scenario 24: even though the screen disables it)', () =>
    assert.deepEqual(at('compartment', { compartmentId: 'MC-04' }), [r('compartment', 'full')]));
  test('Compartments 1 to 3 (2, 2 and 1 of 3) accepted', () => {
    for (const id of ['MC-01', 'MC-02', 'MC-03']) assert.deepEqual(at('compartment', { compartmentId: id }), [], id);
  });
  test('a capacity of 0 with none held → full', () => {
    const cs: Compartment[] = [...COMPARTMENTS, { id: 'MC-05', name: 'Compartment 5', capacity: 0 }];
    assert.deepEqual(at('compartment', { compartmentId: 'MC-05' }, ctx({ compartments: cs })), [r('compartment', 'full')]);
  });
  test('over capacity (a site lowered it to 1 with 2 held) → full', () => {
    const cs = COMPARTMENTS.map((c) => (c.id === 'MC-01' ? { ...c, capacity: 1 } : c));
    assert.deepEqual(at('compartment', { compartmentId: 'MC-01' }, ctx({ compartments: cs })), [r('compartment', 'full')]);
  });
  test('the capacity is read from the compartments handed in (Compartment 3 at 2: 1 held, accepted; at 1: full)', () => {
    const cap = (n: number) => COMPARTMENTS.map((c) => (c.id === 'MC-03' ? { ...c, capacity: n } : c));
    assert.deepEqual(at('compartment', { compartmentId: 'MC-03' }, ctx({ compartments: cap(2) })), []);
    assert.deepEqual(at('compartment', { compartmentId: 'MC-03' }, ctx({ compartments: cap(1) })), [r('compartment', 'full')]);
  });
  test('only bodies with status admitted are counted (MB-11 and MB-12 kept their compartments when released)', () => {
    const cs = COMPARTMENTS.map((c) => (c.id === 'MC-03' ? { ...c, capacity: 2 } : c));
    assert.deepEqual(at('compartment', { compartmentId: 'MC-03' }, ctx({ compartments: cs })), [], 'MB-06 held and MB-11 released: 1 of 2');
  });
  test('the body being admitted is not counted (U1, "not counting the body being admitted")', () => {
    const bodies: Body[] = [...seed(), held('MB-20', 'MC-03', '2026-12-21T09:00', 'T-2000'), held('MB-21', 'MC-03', '2026-12-21T09:10', 'T-2001')];
    assert.deepEqual(at('compartment', { compartmentId: 'MC-03' }, ctx({ bodies })), [r('compartment', 'full')], 'MB-06, MB-20, MB-21: full for another body');
    assert.deepEqual(at('compartment', { compartmentId: 'MC-03', tagNumber: 'T-2001' }, ctx({ bodies, body: { id: 'MB-21', deathAt: null } })), [], 'MB-21 itself: 2 others of 3');
  });
});

describe('admittedAt', () => {
  test('missing → required', () => {
    assert.deepEqual(at('admittedAt', { admittedAt: null }), [r('admittedAt', 'required')]);
    assert.deepEqual(at('admittedAt', { admittedAt: '' }), [r('admittedAt', 'required')]);
  });
  test('scenario 9 (died 09:40): 09:39 beforeDeath, 09:40 accepted, 10:31 future, 10:30 accepted', () => {
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-21T09:39' }, mb02()), [r('admittedAt', 'beforeDeath')]);
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-21T09:40' }, mb02()), []);
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-21T10:31' }, mb02()), [r('admittedAt', 'future')]);
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-21T10:30' }, mb02()), []);
  });
  test('scenario 16, from the chart (`{ id: null, deathAt }`, died 18 Dec 22:40): 22:39 beforeDeath, 22:40 accepted', () => {
    const x = ctx({ body: { id: null, deathAt: '2026-12-18T22:40' } });
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-18T22:39' }, x), [r('admittedAt', 'beforeDeath')]);
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-18T22:40' }, x), []);
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-17T23:59' }, x), [r('admittedAt', 'beforeDeath')]);
  });
  test('scenario 19: no time of death: 1 Dec 2026 00:00 accepted; still not in the future', () => {
    const x = ctx({ body: { id: null, deathAt: null } });
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-01T00:00' }, x), []);
    assert.deepEqual(at('admittedAt', { admittedAt: '2000-01-01T00:00' }, x), []);
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-22T00:00' }, x), [r('admittedAt', 'future')]);
  });
  test('the future is after now to the minute, on another day too', () => {
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-22T00:00' }), [r('admittedAt', 'future')]);
    assert.deepEqual(at('admittedAt', { admittedAt: '2027-01-01T10:30' }), [r('admittedAt', 'future')]);
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-21T10:29' }), []);
  });
  test('at most one: before the death and in the future (a death after now) → beforeDeath only', () => {
    const x = ctx({ body: { id: 'MB-01', deathAt: '2026-12-21T12:00' } });
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-21T11:00' }, x), [r('admittedAt', 'beforeDeath')]);
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-21T12:30' }, x), [r('admittedAt', 'future')]);
  });
  test('"now" is handed in, not read from the clock', () => {
    assert.deepEqual(at('admittedAt', { admittedAt: '2026-12-21T10:30' }, ctx({ now: '2026-12-21T10:29' })), [r('admittedAt', 'future')]);
    assert.deepEqual(at('admittedAt', { admittedAt: '2030-06-01T08:00' }, ctx({ now: '2030-06-01T08:00' })), []);
  });
});

describe('tagNumber', () => {
  test('missing → required; spaces only → required', () => {
    assert.deepEqual(at('tagNumber', { tagNumber: '' }), [r('tagNumber', 'required')]);
    assert.deepEqual(at('tagNumber', { tagNumber: '   ' }), [r('tagNumber', 'required')]);
  });
  test('scenario 9: " t-1203 " → duplicate with MB-03 (spaces trimmed, letter case ignored)', () =>
    assert.deepEqual(at('tagNumber', { tagNumber: ' t-1203 ' }, mb02()), [r('tagNumber', 'duplicate', 'MB-03')]));
  test('each tag held is a duplicate with its body', () => {
    const want: [string, string][] = [
      ['T-1198', 'MB-04'],
      ['t-1187', 'MB-05'],
      ['T-1160', 'MB-06'],
      ['T-1202', 'MB-10'],
    ];
    for (const [tag, id] of want) assert.deepEqual(at('tagNumber', { tagNumber: tag }), [r('tagNumber', 'duplicate', id)], tag);
  });
  test('scenario 9: "T-1190" (MB-11, released) accepted; "T-1150" (MB-12, released) too: a released tag may be used again', () => {
    assert.deepEqual(at('tagNumber', { tagNumber: 'T-1190' }, mb02()), []);
    assert.deepEqual(at('tagNumber', { tagNumber: 'T-1150' }, mb02()), []);
  });
  test('not the same tag: "T-1203A", "T 1203" accepted', () => {
    assert.deepEqual(at('tagNumber', { tagNumber: 'T-1203A' }), []);
    assert.deepEqual(at('tagNumber', { tagNumber: 'T 1203' }), []);
  });
  test('several bodies held under the tag: the first by number', () => {
    const bodies: Body[] = [...seed(), held('MB-30', 'MC-03', '2026-12-21T08:00', 'X-1'), held('MB-21', 'MC-02', '2026-12-21T09:00', 'x-1'), held('MB-25', 'MC-01', '2026-12-21T07:00', 'X-1')];
    assert.deepEqual(at('tagNumber', { tagNumber: 'X-1' }, ctx({ bodies })), [r('tagNumber', 'duplicate', 'MB-21')]);
  });
  test('the body being admitted is not "another body"', () => {
    const bodies: Body[] = [...seed(), held('MB-20', 'MC-03', '2026-12-21T09:00', 'T-2000')];
    assert.deepEqual(at('tagNumber', { tagNumber: 'T-2000' }, ctx({ bodies, body: { id: 'MB-20', deathAt: null } })), []);
    assert.deepEqual(at('tagNumber', { tagNumber: 'T-2000' }, ctx({ bodies })), [r('tagNumber', 'duplicate', 'MB-20')]);
  });
});

describe('placeOfDeath', () => {
  test('missing → required (scenario 16: the chart starts with none)', () => {
    assert.deepEqual(at('placeOfDeath', { placeOfDeathId: null }), [r('placeOfDeath', 'required')]);
    assert.deepEqual(at('placeOfDeath', { placeOfDeathId: '' }), [r('placeOfDeath', 'required')]);
  });
  test('each place of the settings accepted', () => {
    for (const id of Object.values(PLACE)) assert.deepEqual(at('placeOfDeath', { placeOfDeathId: id }), [], id);
  });
  test("the candidate's placeOfDeathId is refused as `placeOfDeath`, not under its own name", () => {
    assert.deepEqual(at('placeOfDeathId', { placeOfDeathId: null }), []);
  });
});

describe('policeReference (only for a police case)', () => {
  test('scenario 9: a police case with an empty reference → required; with "OB/120/2026" accepted', () => {
    assert.deepEqual(at('policeReference', { policeCase: true, policeReference: '' }, mb02()), [r('policeReference', 'required')]);
    assert.deepEqual(at('policeReference', { policeCase: true, policeReference: '   ' }, mb02()), [r('policeReference', 'required')]);
    assert.deepEqual(at('policeReference', { policeCase: true, policeReference: 'OB/120/2026' }, mb02()), []);
  });
  test('not a police case: an empty reference is not refused', () => assert.deepEqual(at('policeReference', { policeCase: false, policeReference: '' }), []));
});

describe('every refusal, at most one per field, in the order of the fields (scenario 24)', () => {
  test('nothing answered (scenario 8 before an answer is given): compartment, admittedAt, tagNumber, placeOfDeath', () => {
    assert.deepEqual(plain(admissionRefusals(emptyAdmission(), ctx())), [r('compartment', 'required'), r('admittedAt', 'required'), r('tagNumber', 'required'), r('placeOfDeath', 'required')]);
  });
  test('nothing answered, a police case: policeReference last', () => {
    assert.deepEqual(plain(admissionRefusals({ ...emptyAdmission(), policeCase: true }, ctx())), [
      r('compartment', 'required'),
      r('admittedAt', 'required'),
      r('tagNumber', 'required'),
      r('placeOfDeath', 'required'),
      r('policeReference', 'required'),
    ]);
  });
  test('scenario 8 as the panel opens (time now, place as notified): compartment and tagNumber required', () => {
    assert.deepEqual(refusals({ compartmentId: null, tagNumber: '' }), [r('compartment', 'required'), r('tagNumber', 'required')]);
  });
  test('full, beforeDeath, duplicate, required, required: in that order', () => {
    assert.deepEqual(refusals({ compartmentId: 'MC-04', admittedAt: '2026-12-21T09:39', tagNumber: 't-1203', placeOfDeathId: null, policeCase: true, policeReference: '' }, mb02()), [
      r('compartment', 'full'),
      r('admittedAt', 'beforeDeath'),
      r('tagNumber', 'duplicate', 'MB-03'),
      r('placeOfDeath', 'required'),
      r('policeReference', 'required'),
    ]);
  });
  test('a candidate refused at one field only gives that field (future alone)', () => {
    assert.deepEqual(refusals({ admittedAt: '2026-12-21T10:31' }, mb02()), [r('admittedAt', 'future')]);
  });
});
