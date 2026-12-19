// Rules K1 to K5 and R1 of the spec (scenarios 3 to 6), through what its interface gives
// `src/clinical/contacts.ts`: listContacts and contactRole. Pure: "today" is handed in. Every
// person is made up. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  contactOf,
  contactRole,
  fieldsOf,
  listOf,
  patient,
  person,
  rel,
  roleSettings,
  types,
  type RelationshipIn,
} from './module.mts';

const ids = (cs: { relationshipId: string }[]): string[] => cs.map((c) => c.relationshipId);
const sorted = (xs: string[]): string[] => [...xs].sort();

describe('K1, K3: the contact is the other person, and the label is what they are to the patient', () => {
  test('the contact as person A: the type’s aIsToB (scenario 4, "Parent")', () => {
    const parent = person('Demo Fcparent');
    const r = rel(types.parentChild, parent, 'A', { id: 'r-parent' });
    const { current } = listOf([r]);
    assert.equal(current.length, 1);
    assert.deepEqual(fieldsOf(current[0]!), {
      relationshipId: 'r-parent',
      person: parent,
      typeId: types.parentChild,
      side: 'A',
      label: 'Parent',
      startDate: null,
      endDate: null,
    });
  });
  test('the contact as person B: the type’s bIsToA (scenario 4, "Child")', () => {
    const child = person('Demo Fcchild');
    const r = rel(types.parentChild, child, 'B', { id: 'r-child', startDate: '2016-01-01' });
    const [c] = listOf([r]).current;
    assert.equal(c!.side, 'B');
    assert.equal(c!.label, 'Child');
    assert.deepEqual(c!.person, child);
    assert.equal(c!.startDate, '2016-01-01');
  });
  test('the patient is never listed as their own contact, on either side', () => {
    const a = rel(types.sibling, person('Demo Fcsiba'), 'A');
    const b = rel(types.sibling, person('Demo Fcsibb'), 'B');
    for (const c of listOf([a, b]).current) assert.notEqual(c.person.id, patient.id);
  });
  test('scenario 3’s labels: Partner, Child, Sibling', () => {
    const rs = [
      rel(types.partner, person('Demo Fcpartner', { birthdate: '1987-06-02' }), 'A', { startDate: '2020-05-01' }),
      rel(types.parentChild, person('Demo Fckid', { sex: 'F', birthdate: '2016-01-01', birthdateEstimated: true, isPatient: false }), 'B'),
      rel(types.sibling, person('Demo Fcsister', { sex: 'F' }), 'B'),
    ];
    assert.deepEqual(sorted(listOf(rs).current.map((c) => c.label)), ['Child', 'Partner', 'Sibling']);
  });
});

describe('K2: listed types, and other relationships', () => {
  test('a type not in relationshipTypes is not listed; its label is in others (scenario 5, "Doctor")', () => {
    const doctor = rel(types.doctor, person('Demo Fcdoctor'), 'A');
    const r = listOf([doctor]);
    assert.deepEqual(r.current, []);
    assert.deepEqual(r.ended, []);
    assert.deepEqual(r.others, ['Doctor']);
  });
  test('the label in others follows K3: the patient as person A of Doctor/Patient reads "Patient"', () => {
    const r = listOf([rel(types.doctor, person('Demo Fcpatientofhers'), 'B')]);
    assert.deepEqual(r.others, ['Patient']);
  });
  test('listed and other relationships together; one entry in others per relationship left out', () => {
    const rs = [
      rel(types.partner, person('Demo Fcpartner'), 'A'),
      rel(types.doctor, person('Demo Fcdoctorone'), 'A'),
      rel(types.supervisor, person('Demo Fcsupervisor'), 'A'),
      rel(types.doctor, person('Demo Fcdoctortwo'), 'A'),
    ];
    const r = listOf(rs);
    assert.equal(r.current.length, 1);
    assert.equal(r.current[0]!.label, 'Partner');
    assert.deepEqual(sorted(r.others), ['Doctor', 'Doctor', 'Supervisor']);
  });
  test('the list of listed types is the one handed in, not a fixed one', () => {
    const rs = [rel(types.partner, person('Demo Fcpartner'), 'A'), rel(types.sibling, person('Demo Fcsib'), 'A')];
    const r = listOf(rs, undefined, [types.sibling]);
    assert.deepEqual(r.current.map((c) => c.label), ['Sibling']);
    assert.deepEqual(r.others, ['Partner']);
  });
  test('no relationship: nothing current, nothing ended, no others (scenario 2)', () => {
    assert.deepEqual(listOf([]), { current: [], ended: [], others: [] });
  });
});

describe('K4: ended and current', () => {
  const p = (name: string) => person(name);
  test('an end date before today: ended (scenario 6, 30 Jun 2019)', () => {
    const r = rel(types.partner, p('Demo Fcformer'), 'A', { id: 'r-old', startDate: '2012-03-03', endDate: '2019-06-30' });
    const out = listOf([r]);
    assert.deepEqual(out.current, []);
    assert.deepEqual(ids(out.ended), ['r-old']);
    assert.equal(out.ended[0]!.endDate, '2019-06-30');
  });
  test('an end date after today: current (scenario 6, 1 Mar 2027)', () => {
    const r = rel(types.partner, p('Demo Fclater'), 'A', { id: 'r-later', endDate: '2027-03-01' });
    const out = listOf([r]);
    assert.deepEqual(ids(out.current), ['r-later']);
    assert.deepEqual(out.ended, []);
  });
  test('an end date today: ended (scenario 16, ended today)', () => {
    const r = rel(types.partner, p('Demo Fctoday'), 'A', { id: 'r-today', endDate: '2026-12-19' });
    assert.deepEqual(ids(listOf([r]).ended), ['r-today']);
    assert.deepEqual(listOf([r]).current, []);
  });
  test('an end date tomorrow: current', () => {
    const r = rel(types.partner, p('Demo Fctomorrow'), 'A', { id: 'r-tomorrow', endDate: '2026-12-20' });
    assert.deepEqual(ids(listOf([r]).current), ['r-tomorrow']);
  });
  test('no end date: current', () => {
    const r = rel(types.partner, p('Demo Fcnoend'), 'A', { id: 'r-noend' });
    assert.deepEqual(ids(listOf([r]).current), ['r-noend']);
  });
  test('"today" is handed in: the same end date is current the day before it', () => {
    const r = rel(types.partner, p('Demo Fcday'), 'A', { id: 'r-day', endDate: '2026-12-19' });
    assert.deepEqual(ids(listOf([r], '2026-12-18').current), ['r-day']);
    assert.deepEqual(ids(listOf([r], '2026-12-19').ended), ['r-day']);
  });
});

describe('K5: the order of the rows', () => {
  test('current rows by the contact’s name, whatever the order given (scenario 3)', () => {
    const rs: RelationshipIn[] = [
      rel(types.sibling, person('Demo Fcsibling'), 'B', { id: 'r-s' }),
      rel(types.partner, person('Demo Fcpartner'), 'A', { id: 'r-p' }),
      rel(types.parentChild, person('Demo Fcchild', { isPatient: false }), 'B', { id: 'r-c' }),
    ];
    assert.deepEqual(ids(listOf(rs).current), ['r-c', 'r-p', 'r-s']);
    assert.deepEqual(ids(listOf([...rs].reverse()).current), ['r-c', 'r-p', 'r-s']);
  });
  test('names compared without regard to case', () => {
    const rs = [
      rel(types.partner, person('demo zeta'), 'A', { id: 'r-z' }),
      rel(types.partner, person('Demo Beta'), 'A', { id: 'r-b' }),
      rel(types.partner, person('DEMO alpha'), 'A', { id: 'r-a' }),
    ];
    assert.deepEqual(ids(listOf(rs).current), ['r-a', 'r-b', 'r-z']);
  });
  test('the same name: by label', () => {
    const twin = 'Demo Fcsame';
    const rs = [
      rel(types.sibling, person(twin), 'A', { id: 'r-sibling' }),
      rel(types.other, person(twin), 'A', { id: 'r-other' }),
      rel(types.auntUncle, person(twin), 'B', { id: 'r-niece' }),
    ];
    // Labels: Sibling, Other, Niece/Nephew.
    assert.deepEqual(ids(listOf(rs).current), ['r-niece', 'r-other', 'r-sibling']);
  });
  test('a person in two listed relationships has two rows (scenario 13)', () => {
    const someone = person('Demo Fctwice');
    const rs = [rel(types.partner, someone, 'A', { id: 'r-1' }), rel(types.other, someone, 'A', { id: 'r-2' })];
    const { current } = listOf(rs);
    assert.equal(current.length, 2);
    assert.deepEqual(sorted(ids(current)), ['r-1', 'r-2']);
    assert.deepEqual(ids(current), ['r-2', 'r-1'], 'the same name: "Other" before "Partner"');
  });
  test('ended rows by end date, newest first', () => {
    const rs = [
      rel(types.partner, person('Demo Fca'), 'A', { id: 'r-2015', endDate: '2015-01-10' }),
      rel(types.partner, person('Demo Fcb'), 'A', { id: 'r-2019', endDate: '2019-06-30' }),
      rel(types.partner, person('Demo Fcc'), 'A', { id: 'r-2017', endDate: '2017-08-01' }),
    ];
    assert.deepEqual(ids(listOf(rs).ended), ['r-2019', 'r-2017', 'r-2015']);
  });
  test('ended on the same date: by name', () => {
    const rs = [
      rel(types.partner, person('Demo Fcyork'), 'A', { id: 'r-y', endDate: '2019-06-30' }),
      rel(types.sibling, person('demo fcbaker'), 'A', { id: 'r-b', endDate: '2019-06-30' }),
      rel(types.other, person('Demo Fcmill'), 'A', { id: 'r-m', endDate: '2019-06-30' }),
    ];
    assert.deepEqual(ids(listOf(rs).ended), ['r-b', 'r-m', 'r-y']);
  });
  test('current and ended apart (scenario 8’s partner G is only under ended)', () => {
    const rs = [
      rel(types.partner, person('Demo Fcg'), 'A', { id: 'r-g', startDate: '2012-03-03', endDate: '2019-06-30' }),
      rel(types.partner, person('Demo Fca'), 'A', { id: 'r-a', startDate: '2020-05-01' }),
    ];
    const out = listOf(rs);
    assert.deepEqual(ids(out.current), ['r-a']);
    assert.deepEqual(ids(out.ended), ['r-g']);
  });
});

describe('R1: a contact’s role', () => {
  const role = (r: RelationshipIn) => contactRole(contactOf(r), roleSettings);
  test('partner: a type in partnerRelationshipTypes, on either side', () => {
    assert.equal(role(rel(types.partner, person('Demo Fcpa'), 'A')), 'partner');
    assert.equal(role(rel(types.partner, person('Demo Fcpb'), 'B')), 'partner');
  });
  test('child: Parent/Child with the contact as person B', () => {
    assert.equal(role(rel(types.parentChild, person('Demo Fcchild'), 'B')), 'child');
  });
  test('parent: Parent/Child with the contact as person A', () => {
    assert.equal(role(rel(types.parentChild, person('Demo Fcparent'), 'A')), 'parent');
  });
  test('sibling: the sibling type, on either side', () => {
    assert.equal(role(rel(types.sibling, person('Demo Fcsa'), 'A')), 'sibling');
    assert.equal(role(rel(types.sibling, person('Demo Fcsb'), 'B')), 'sibling');
  });
  test('other: any other type (Aunt/Uncle, Other)', () => {
    assert.equal(role(rel(types.auntUncle, person('Demo Fcaunt'), 'A')), 'other');
    assert.equal(role(rel(types.auntUncle, person('Demo Fcniece'), 'B')), 'other');
    assert.equal(role(rel(types.other, person('Demo Fcother'), 'A')), 'other');
  });
  test('the types are the ones handed in', () => {
    const settings = { partnerTypes: [types.other, types.partner], parentChildType: types.auntUncle, siblingType: types.partner };
    assert.equal(contactRole(contactOf(rel(types.other, person('Demo Fcx'), 'A')), settings), 'partner');
    assert.equal(contactRole(contactOf(rel(types.auntUncle, person('Demo Fcy'), 'B')), settings), 'child');
    assert.equal(contactRole(contactOf(rel(types.auntUncle, person('Demo Fcz'), 'A')), settings), 'parent');
    assert.equal(contactRole(contactOf(rel(types.sibling, person('Demo Fcw'), 'A')), settings), 'other');
  });
  test('a contact from listContacts has the role of its relationship', () => {
    const { current } = listOf([rel(types.parentChild, person('Demo Fckid'), 'B'), rel(types.parentChild, person('Demo Fcmum'), 'A')]);
    const roles = Object.fromEntries(current.map((c) => [c.label, contactRole(c, roleSettings)]));
    assert.deepEqual(roles, { Child: 'child', Parent: 'parent' });
  });
});
