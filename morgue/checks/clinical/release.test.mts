// Rule R1 of the spec through `src/clinical/release.ts`: releaseRefusals and isValidPhone
// (scenario 12 whole, and scenarios 10, 11 and 14 as the pure function sees them). Pure: "now" is
// handed in. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { LOAD, OTHER, REL, emptyRelease, plain, r, releaseFns, releasing, type ReleaseCandidate, type ReleaseContext, type Refusal } from './module.mts';

const { releaseRefusals, isValidPhone } = await releaseFns();

/** The context: releasing MB-03 (admitted 20 Dec 22:15, not a police case), Other is 5622, a permit required, now = load, unless told. */
const ctx = (x: Partial<ReleaseContext> = {}): ReleaseContext => ({
  body: { admittedAt: '2026-12-20T22:15', policeCase: false },
  otherRelationship: OTHER,
  requireBurialPermit: true,
  now: LOAD,
  ...x,
});
/** MB-06's context: a police case, admitted 13 Dec 00:30. */
const police = (x: Partial<ReleaseContext> = {}): ReleaseContext => ctx({ body: { admittedAt: '2026-12-13T00:30', policeCase: true }, ...x });
const refusals = (c: Partial<ReleaseCandidate>, x: ReleaseContext = ctx()): Refusal[] => plain(releaseRefusals(releasing(c), x));
const at = (field: string, c: Partial<ReleaseCandidate>, x: ReleaseContext = ctx()): Refusal[] => refusals(c, x).filter((y) => y.field === field);

describe('releaseRefusals: an empty list when every answer is accepted', () => {
  test('scenario 10 with Sibling', () => assert.deepEqual(refusals({}), []));
  test('scenario 10 with "Other" and "Cousin"', () => assert.deepEqual(refusals({ relationshipId: OTHER, relationshipOther: 'Cousin' }), []));
  test('scenario 11: a police case, cleared', () => assert.deepEqual(refusals({ policeCleared: true }, police()), []));
  test('each relationship of the settings but Other, with no words', () => {
    for (const id of Object.values(REL).filter((x) => x !== OTHER)) assert.deepEqual(refusals({ relationshipId: id }), [], id);
  });
});

describe('releasedAt', () => {
  test('missing → required', () => {
    assert.deepEqual(at('releasedAt', { releasedAt: null }), [r('releasedAt', 'required')]);
    assert.deepEqual(at('releasedAt', { releasedAt: '' }), [r('releasedAt', 'required')]);
  });
  test('scenario 10 (admitted 20 Dec 22:15): 22:14 beforeAdmission, 22:15 accepted, 21 Dec 10:31 future, 10:30 accepted', () => {
    assert.deepEqual(at('releasedAt', { releasedAt: '2026-12-20T22:14' }), [r('releasedAt', 'beforeAdmission')]);
    assert.deepEqual(at('releasedAt', { releasedAt: '2026-12-20T22:15' }), []);
    assert.deepEqual(at('releasedAt', { releasedAt: '2026-12-21T10:31' }), [r('releasedAt', 'future')]);
    assert.deepEqual(at('releasedAt', { releasedAt: '2026-12-21T10:30' }), []);
  });
  test('at most one: before the admission and in the future (an admission after now) → beforeAdmission only', () => {
    const x = ctx({ body: { admittedAt: '2026-12-21T12:00', policeCase: false } });
    assert.deepEqual(at('releasedAt', { releasedAt: '2026-12-21T11:00' }, x), [r('releasedAt', 'beforeAdmission')]);
  });
  test('"now" is handed in', () => {
    assert.deepEqual(at('releasedAt', { releasedAt: '2026-12-21T10:30' }, ctx({ now: '2026-12-21T10:29' })), [r('releasedAt', 'future')]);
    assert.deepEqual(at('releasedAt', { releasedAt: '2030-01-01T00:00' }, ctx({ now: '2030-01-01T00:00' })), []);
  });
});

describe('collectorName, relationship, relationshipOther, idNumber', () => {
  test('collectorName: empty or spaces → required', () => {
    assert.deepEqual(at('collectorName', { collectorName: '' }), [r('collectorName', 'required')]);
    assert.deepEqual(at('collectorName', { collectorName: '  ' }), [r('collectorName', 'required')]);
  });
  test("relationship: missing → required; the candidate's relationshipId is refused as `relationship`", () => {
    assert.deepEqual(at('relationship', { relationshipId: null }), [r('relationship', 'required')]);
    assert.deepEqual(at('relationship', { relationshipId: '' }), [r('relationship', 'required')]);
    assert.deepEqual(at('relationshipId', { relationshipId: null }), []);
  });
  test('relationshipOther (scenario 10): "Other" with no words → required; spaces → required; "Cousin" accepted', () => {
    assert.deepEqual(at('relationshipOther', { relationshipId: OTHER, relationshipOther: '' }), [r('relationshipOther', 'required')]);
    assert.deepEqual(at('relationshipOther', { relationshipId: OTHER, relationshipOther: '   ' }), [r('relationshipOther', 'required')]);
    assert.deepEqual(at('relationshipOther', { relationshipId: OTHER, relationshipOther: 'Cousin' }), []);
  });
  test('relationshipOther is asked only for the setting otherRelationship, whatever it is', () => {
    assert.deepEqual(at('relationshipOther', { relationshipId: REL.friend, relationshipOther: '' }), []);
    assert.deepEqual(at('relationshipOther', { relationshipId: REL.friend, relationshipOther: '' }, ctx({ otherRelationship: REL.friend })), [r('relationshipOther', 'required')]);
    assert.deepEqual(at('relationshipOther', { relationshipId: OTHER, relationshipOther: '' }, ctx({ otherRelationship: REL.friend })), []);
  });
  test('idNumber: empty or spaces → required', () => {
    assert.deepEqual(at('idNumber', { idNumber: '' }), [r('idNumber', 'required')]);
    assert.deepEqual(at('idNumber', { idNumber: ' ' }), [r('idNumber', 'required')]);
  });
});

const ACCEPTED = ['0700 000 333', '0700000333', '+254700000333'];
const REFUSED = ['07000000', '07OO000333', '0700-000-333', '+2547000003331234'];

describe('phone (scenario 12)', () => {
  for (const p of ACCEPTED) test(`"${p}" accepted`, () => assert.deepEqual(at('phone', { phone: p }), []));
  for (const p of REFUSED) test(`"${p}" refused invalid`, () => assert.deepEqual(at('phone', { phone: p }), [r('phone', 'invalid')]));
  test('an empty phone is required, not invalid; spaces only too', () => {
    assert.deepEqual(at('phone', { phone: '' }), [r('phone', 'required')]);
    assert.deepEqual(at('phone', { phone: '   ' }), [r('phone', 'required')]);
  });
  test('scenario 10: "07000000" invalid, "0700 000 333" accepted; scenario 18: "0711 000 444" accepted', () => {
    assert.deepEqual(at('phone', { phone: '07000000' }), [r('phone', 'invalid')]);
    assert.deepEqual(at('phone', { phone: '0700 000 333' }), []);
    assert.deepEqual(at('phone', { phone: '0711 000 444' }), []);
  });
});

describe('isValidPhone (R1: an optional + and 9 to 15 digits 0 to 9, every space removed)', () => {
  const cases: [string, boolean][] = [
    ...ACCEPTED.map((p): [string, boolean] => [p, true]),
    ...REFUSED.map((p): [string, boolean] => [p, false]),
    ['070000033', true],
    ['07000003', false],
    ['123456789012345', true],
    ['1234567890123456', false],
    ['+123456789', true],
    ['+12345678', false],
    ['+254 700 000 333', true],
    ['+ 254700000333', true],
    [' 0700000333 ', true],
    ['0 7 0 0 0 0 0 3 3 3', true],
    ['+', false],
    ['++254700000333', false],
    ['254+700000333', false],
    ['0700000333+', false],
    ['(0700) 000333', false],
    ['0700.000.333', false],
    ['0700000333x', false],
    ['٠٧٠٠٠٠٠٠٣٣٣', false],
  ];
  for (const [p, ok] of cases) test(`"${p}": ${String(ok)}`, () => assert.equal(isValidPhone(p), ok));
});

describe('permitNumber (only when requireBurialPermit)', () => {
  test('required: empty or spaces → required; "BP-MOCK-0102" accepted', () => {
    assert.deepEqual(at('permitNumber', { permitNumber: '' }), [r('permitNumber', 'required')]);
    assert.deepEqual(at('permitNumber', { permitNumber: '  ' }), [r('permitNumber', 'required')]);
    assert.deepEqual(at('permitNumber', { permitNumber: 'BP-MOCK-0102' }), []);
  });
  test('scenario 14: requireBurialPermit false → an empty permit is not refused', () => {
    assert.deepEqual(refusals({ permitNumber: '' }, ctx({ requireBurialPermit: false })), []);
  });
});

describe('policeCleared (only for a police case)', () => {
  test('scenario 11: a police case not ticked → required; ticked accepted', () => {
    assert.deepEqual(at('policeCleared', { policeCleared: false }, police()), [r('policeCleared', 'required')]);
    assert.deepEqual(at('policeCleared', { policeCleared: true }, police()), []);
  });
  test('scenario 10: not a police case → no clearance asked', () => assert.deepEqual(at('policeCleared', { policeCleared: false }), []));
});

describe('every refusal, at most one per field, in the order of the fields', () => {
  test('scenario 10 as the panel opens (released at now, nothing typed): collectorName, relationship, idNumber, phone, permitNumber', () => {
    assert.deepEqual(plain(releaseRefusals({ ...emptyRelease(), releasedAt: LOAD }, ctx())), [
      r('collectorName', 'required'),
      r('relationship', 'required'),
      r('idNumber', 'required'),
      r('phone', 'required'),
      r('permitNumber', 'required'),
    ]);
  });
  test('nothing answered, a police case, no permit required', () => {
    assert.deepEqual(plain(releaseRefusals(emptyRelease(), police({ requireBurialPermit: false }))), [
      r('releasedAt', 'required'),
      r('collectorName', 'required'),
      r('relationship', 'required'),
      r('idNumber', 'required'),
      r('phone', 'required'),
      r('policeCleared', 'required'),
    ]);
  });
  test('beforeAdmission, required, required (Other), required, invalid, required, required: in that order', () => {
    assert.deepEqual(
      refusals({ releasedAt: '2026-12-12T23:00', collectorName: '', relationshipId: OTHER, relationshipOther: '', idNumber: '', phone: '0700-000-333', permitNumber: '', policeCleared: false }, police()),
      [
        r('releasedAt', 'beforeAdmission'),
        r('collectorName', 'required'),
        r('relationshipOther', 'required'),
        r('idNumber', 'required'),
        r('phone', 'invalid'),
        r('permitNumber', 'required'),
        r('policeCleared', 'required'),
      ],
    );
  });
});
