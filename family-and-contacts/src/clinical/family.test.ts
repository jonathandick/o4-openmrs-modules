import { describe, expect, it } from 'vitest';
import { ageOn, birthdateFromAge } from './age.ts';
import { contactRole, listContacts, type PersonIn, type RelationshipIn } from './contacts.ts';
import { addDays, addMonths, dateRefusal } from './dates.ts';
import { alreadyListed, relationshipOptions } from './forms.ts';
import { countedForTesting, ELIGIBILITY, inHivCare, testingStatus } from './testing.ts';

const TODAY = '2026-12-19';
const person = (id: string, name: string, extra: Partial<PersonIn> = {}): PersonIn => ({
  id,
  name,
  sex: 'F',
  birthdate: '1990-01-01',
  birthdateEstimated: false,
  dead: false,
  isPatient: true,
  ...extra,
});
const PATIENT = person('p', 'Demo Patient');
const rel = (id: string, contact: PersonIn, side: 'A' | 'B', extra: Partial<RelationshipIn> = {}): RelationshipIn => ({
  id,
  typeId: 'pc',
  aIsToB: 'Parent',
  bIsToA: 'Child',
  personA: side === 'A' ? contact : PATIENT,
  personB: side === 'A' ? PATIENT : contact,
  startDate: null,
  endDate: null,
  ...extra,
});

describe('contacts (K1 to K5, R1)', () => {
  it('labels by the contact side, lists by type, sorts by name, splits ended from current', () => {
    const r = listContacts({
      patientId: 'p',
      today: TODAY,
      relationshipTypes: ['pc'],
      relationships: [
        rel('1', person('c1', 'zed'), 'A'),
        rel('2', person('c2', 'Abe'), 'B'),
        rel('3', person('c3', 'Old'), 'B', { endDate: '2019-06-30' }),
        rel('4', person('c4', 'Future'), 'B', { endDate: '2027-03-01' }),
        rel('5', person('c5', 'Doc'), 'A', { typeId: 'doc', aIsToB: 'Doctor', bIsToA: 'Patient' }),
      ],
    });
    expect(r.current.map((c) => [c.person.name, c.label])).toEqual([['Abe', 'Child'], ['Future', 'Child'], ['zed', 'Parent']]);
    expect(r.ended.map((c) => c.person.name)).toEqual(['Old']);
    expect(r.others).toEqual(['Doctor']);
  });
  it('ends on the end date itself, not the day before', () => {
    const r = listContacts({ patientId: 'p', today: TODAY, relationshipTypes: ['pc'], relationships: [rel('1', person('c', 'A'), 'B', { endDate: TODAY })] });
    expect(r.ended).toHaveLength(1);
  });
  it('roles', () => {
    const types = { partnerTypes: ['pt'], parentChildType: 'pc', siblingType: 'sb' };
    expect(contactRole({ typeId: 'pt', side: 'A' }, types)).toBe('partner');
    expect(contactRole({ typeId: 'pc', side: 'B' }, types)).toBe('child');
    expect(contactRole({ typeId: 'pc', side: 'A' }, types)).toBe('parent');
    expect(contactRole({ typeId: 'sb', side: 'A' }, types)).toBe('sibling');
    expect(contactRole({ typeId: 'x', side: 'A' }, types)).toBe('other');
  });
});

describe('age (A1 to A4)', () => {
  it('years, months and unknown', () => {
    expect(ageOn({ birthdate: '1987-06-02', estimated: false, on: TODAY })).toEqual({ value: 39, unit: 'years', estimated: false });
    expect(ageOn({ birthdate: '2016-01-01', estimated: true, on: TODAY })).toEqual({ value: 10, unit: 'years', estimated: true });
    expect(ageOn({ birthdate: '2026-05-20', estimated: false, on: TODAY })).toEqual({ value: 6, unit: 'months', estimated: false });
    expect(ageOn({ birthdate: null, estimated: false, on: TODAY })).toBeNull();
  });
  it('the edges: 11 and 12 months, a birthday today, under a month', () => {
    expect(ageOn({ birthdate: '2025-12-20', estimated: false, on: TODAY })).toMatchObject({ value: 11, unit: 'months' });
    expect(ageOn({ birthdate: '2025-12-19', estimated: false, on: TODAY })).toMatchObject({ value: 1, unit: 'years' });
    expect(ageOn({ birthdate: '1990-12-19', estimated: false, on: TODAY })).toMatchObject({ value: 36, unit: 'years' });
    expect(ageOn({ birthdate: '2026-12-10', estimated: false, on: TODAY })).toMatchObject({ value: 0, unit: 'months' });
  });
  it('an age in years becomes an estimated birth date', () => {
    expect(birthdateFromAge(10, TODAY)).toBe('2016-12-19');
    expect(birthdateFromAge(0, TODAY)).toBe(TODAY);
    expect(birthdateFromAge(120, TODAY)).toBe('1906-12-19');
    expect(birthdateFromAge(4, '2028-02-29')).toBe('2024-02-29');
    expect(birthdateFromAge(1, '2028-02-29')).toBe('2027-02-28');
    for (const bad of [121, -1, 2.5, Number.NaN]) expect(birthdateFromAge(bad, TODAY)).toBeNull();
  });
});

describe('index testing (I1, X1 to X4)', () => {
  it('in care: started, and not completed by today', () => {
    expect(inHivCare([{ dateEnrolled: '2025-03-03', dateCompleted: null }], TODAY)).toEqual({ since: '2025-03-03' });
    expect(inHivCare([{ dateEnrolled: '2025-03-03', dateCompleted: TODAY }], TODAY)).toBeNull();
    expect(inHivCare([{ dateEnrolled: '2025-03-03', dateCompleted: '2026-12-20' }], TODAY)).not.toBeNull();
    expect(inHivCare([{ dateEnrolled: '2026-12-20', dateCompleted: null }], TODAY)).toBeNull();
    expect(inHivCare([], TODAY)).toBeNull();
  });
  it('who is counted', () => {
    const c = (role: 'partner' | 'child' | 'parent' | 'sibling' | 'other', patientAgeYears: number | null, extra = {}) =>
      countedForTesting({ role, patientAgeYears, current: true, dead: false, ...extra });
    expect(c('partner', 90)).toBe(true);
    expect(c('child', null)).toBe(true);
    expect(c('parent', 14)).toBe(true);
    expect(c('sibling', 14)).toBe(true);
    expect(c('parent', 15)).toBe(false);
    expect(c('sibling', null)).toBe(false);
    expect(c('other', 5)).toBe(false);
    expect(c('partner', 36, { dead: true })).toBe(false);
    expect(c('partner', 36, { current: false })).toBe(false);
    expect(ELIGIBILITY.map((l) => l.rule)).toEqual(['X1', 'X2', 'X3', 'X3', 'X3', 'X3', 'X4']);
  });
});

describe('testing status (T1 to T6)', () => {
  const base = { isPatient: true, enrolments: [], today: TODAY, retestIntervalMonths: 12 };
  const r = (datetime: string, result: 'positive' | 'negative' | 'inconclusive' | null) => ({ datetime, result });
  it('not registered and never tested are due', () => {
    expect(testingStatus({ ...base, isPatient: false, results: [] })).toMatchObject({ status: 'notRegistered', due: true, dueFrom: TODAY });
    expect(testingStatus({ ...base, results: [] })).toMatchObject({ status: 'neverTested', due: true, dueFrom: TODAY });
  });
  it('a negative is due after the interval, the day itself included', () => {
    expect(testingStatus({ ...base, results: [r('2025-12-19T09:00', 'negative')] })).toMatchObject({ dueFrom: '2026-12-19', due: true });
    expect(testingStatus({ ...base, results: [r('2025-12-20T09:00', 'negative')] })).toMatchObject({ dueFrom: '2026-12-20', due: false });
    expect(testingStatus({ ...base, retestIntervalMonths: 6, results: [r('2026-08-31T09:00', 'negative')] }).dueFrom).toBe('2027-02-28');
  });
  it('an inconclusive result is retested after 14 days', () => {
    const results = [r('2026-02-01T09:00', 'negative'), r('2026-12-10T09:00', 'inconclusive')];
    expect(testingStatus({ ...base, results })).toMatchObject({ status: 'inconclusive', dueFrom: '2026-12-24', due: false });
    expect(testingStatus({ ...base, results, today: '2026-12-24' }).due).toBe(true);
  });
  it('positive stays positive, dated by the earliest; an enrolment alone is positive too', () => {
    const results = [r('2025-01-02T09:00', 'positive'), r('2026-06-01T09:00', 'negative')];
    expect(testingStatus({ ...base, results })).toMatchObject({ status: 'positive', resultDate: '2025-01-02', due: false, dueFrom: null });
    expect(testingStatus({ ...base, results: [], enrolments: [{ dateEnrolled: '2025-05-05', dateCompleted: null }] })).toMatchObject({
      status: 'positive',
      resultDate: null,
      inCareSince: '2025-05-05',
    });
  });
  it('other answers and future results are ignored; ties go to the more serious answer', () => {
    expect(testingStatus({ ...base, results: [r('2026-01-01T09:00', null), r('2027-01-01T09:00', 'negative')] }).status).toBe('neverTested');
    const tie = [r('2026-03-01T09:00', 'inconclusive'), r('2026-03-01T09:00', 'negative')];
    expect(testingStatus({ ...base, results: tie }).status).toBe('inconclusive');
  });
});

describe('forms (F1, F2, F4 to F6) and dates', () => {
  it('offers each label once, in the type order', () => {
    const o = relationshipOptions([
      { id: 'pt', aIsToB: 'Partner', bIsToA: 'Partner' },
      { id: 'pc', aIsToB: 'Parent', bIsToA: 'Child' },
    ]);
    expect(o.map((x) => [x.value, x.label])).toEqual([['pt:A', 'Partner'], ['pc:A', 'Parent'], ['pc:B', 'Child']]);
  });
  it('already listed: same person, type and side', () => {
    const current = [{ person: { id: 'c' }, typeId: 'pt', side: 'A' as const }];
    expect(alreadyListed(current, { personId: 'c', typeId: 'pt', side: 'A' })).toBe(true);
    expect(alreadyListed(current, { personId: 'c', typeId: 'pc', side: 'A' })).toBe(false);
    expect(alreadyListed(current, { personId: 'c', typeId: 'pt', side: 'B' })).toBe(false);
  });
  it('date refusals', () => {
    expect(dateRefusal('2026-12-20', { today: TODAY, notBefore: null })).toBe('future');
    expect(dateRefusal('2020-04-30', { today: TODAY, notBefore: '2020-05-01' })).toBe('beforeStart');
    expect(dateRefusal('2020-05-01', { today: TODAY, notBefore: '2020-05-01' })).toBeNull();
    expect(dateRefusal('2000-01-01', { today: TODAY, notBefore: null })).toBeNull();
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
