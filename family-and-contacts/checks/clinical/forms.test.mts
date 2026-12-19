// Rules F1 and F2 of the spec (scenarios 12 to 14, and mockup 3's list of choices), through what
// its interface gives `src/clinical/forms.ts`: relationshipOptions and alreadyListed. Every person is
// made up. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { alreadyListed, contactOf, labels, listOf, listedTypes, person, rel, relationshipOptions, types, type Option } from './module.mts';

const typeList = (ids: string[]) => ids.map((id) => ({ id, aIsToB: labels[id]![0], bIsToA: labels[id]![1] }));
const fields = (o: Option): Option => ({ value: o.value, label: o.label, typeId: o.typeId, side: o.side });

describe('F1: the relationships offered', () => {
  test('the test site’s five types: Partner, Parent, Child, Sibling, Aunt/Uncle, Niece/Nephew, Other (mockup 3)', () => {
    assert.deepEqual(relationshipOptions(typeList(listedTypes)).map(fields), [
      { value: `${types.partner}:A`, label: 'Partner', typeId: types.partner, side: 'A' },
      { value: `${types.parentChild}:A`, label: 'Parent', typeId: types.parentChild, side: 'A' },
      { value: `${types.parentChild}:B`, label: 'Child', typeId: types.parentChild, side: 'B' },
      { value: `${types.sibling}:A`, label: 'Sibling', typeId: types.sibling, side: 'A' },
      { value: `${types.auntUncle}:A`, label: 'Aunt/Uncle', typeId: types.auntUncle, side: 'A' },
      { value: `${types.auntUncle}:B`, label: 'Niece/Nephew', typeId: types.auntUncle, side: 'B' },
      { value: `${types.other}:A`, label: 'Other', typeId: types.other, side: 'A' },
    ]);
  });
  test('"Parent": the contact will be person A (scenario 12); "Child": person B (scenario 14)', () => {
    const opts = relationshipOptions(typeList([types.parentChild]));
    assert.equal(opts.find((o) => o.label === 'Parent')?.side, 'A');
    assert.equal(opts.find((o) => o.label === 'Child')?.side, 'B');
  });
  test('in the order of the types handed in', () => {
    const labelsOf = (ids: string[]) => relationshipOptions(typeList(ids)).map((o) => o.label);
    assert.deepEqual(labelsOf([types.other, types.auntUncle, types.partner]), ['Other', 'Aunt/Uncle', 'Niece/Nephew', 'Partner']);
    assert.deepEqual(labelsOf([types.sibling, types.parentChild]), ['Sibling', 'Parent', 'Child']);
  });
  test('a type whose two labels are the same is offered once, the contact as person A', () => {
    const opts = relationshipOptions([{ id: 'made-up-friend', aIsToB: 'Friend', bIsToA: 'Friend' }]);
    assert.deepEqual(opts.map(fields), [{ value: 'made-up-friend:A', label: 'Friend', typeId: 'made-up-friend', side: 'A' }]);
  });
  test('no type: nothing offered', () => {
    assert.deepEqual(relationshipOptions([]), []);
  });
});

describe('F2: already listed', () => {
  const partner = person('Demo Fcpartner');
  const kid = person('Demo Fckid');
  const current = listOf([rel(types.partner, partner, 'A'), rel(types.parentChild, kid, 'B')]).current;

  test('the same person, type and side: refused (scenario 13, "Partner")', () => {
    assert.equal(alreadyListed(current, { personId: partner.id, typeId: types.partner, side: 'A' }), true);
    assert.equal(alreadyListed(current, { personId: kid.id, typeId: types.parentChild, side: 'B' }), true);
  });
  test('the same person with another type: accepted (scenario 13, "Other")', () => {
    assert.equal(alreadyListed(current, { personId: partner.id, typeId: types.other, side: 'A' }), false);
  });
  test('the same person and type on the other side: accepted (the child as "Parent")', () => {
    assert.equal(alreadyListed(current, { personId: kid.id, typeId: types.parentChild, side: 'A' }), false);
  });
  test('another person with the same type and side: accepted', () => {
    assert.equal(alreadyListed(current, { personId: person('Demo Fcnew').id, typeId: types.partner, side: 'A' }), false);
  });
  test('no current relationship: accepted', () => {
    assert.equal(alreadyListed([], { personId: partner.id, typeId: types.partner, side: 'A' }), false);
  });
  test('only the current relationships handed in count: an ended one is not handed in', () => {
    const former = person('Demo Fcformer');
    const out = listOf([rel(types.partner, former, 'A', { endDate: '2019-06-30' })]);
    assert.equal(alreadyListed(out.current, { personId: former.id, typeId: types.partner, side: 'A' }), false);
    assert.equal(alreadyListed([contactOf(rel(types.partner, former, 'A'))], { personId: former.id, typeId: types.partner, side: 'A' }), true);
  });
});
