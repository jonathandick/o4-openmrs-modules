// Where the checks find the module's clinical folder, and the shapes they give its functions.
//
// The module is the folder named by FC_MODULE_DIR, or this module's own folder when it is not set.
// Only what "The interface a checks session needs" of the spec names is imported: contacts.ts,
// age.ts, testing.ts, forms.ts and dates.ts in src/clinical/, and the names they export there.
//
// The shapes below are the spec's, written out here in one place, so that if the builder's differ,
// the difference is in this file and is said in ../README.md. Every person and value is made up.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['FC_MODULE_DIR'] ?? ownModuleDir);

async function load(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', 'clinical', file)).href)) as Record<string, unknown>;
}

// ---- contacts.ts (K1 to K5, R1) ----

export type Sex = 'M' | 'F' | 'O' | 'U';
export interface PersonIn {
  id: string;
  name: string;
  sex: Sex | null;
  birthdate: string | null;
  birthdateEstimated: boolean;
  dead: boolean;
  isPatient: boolean;
}
export interface RelationshipIn {
  id: string;
  typeId: string;
  aIsToB: string;
  bIsToA: string;
  personA: PersonIn;
  personB: PersonIn;
  startDate: string | null;
  endDate: string | null;
}
export interface Contact {
  relationshipId: string;
  person: PersonIn;
  typeId: string;
  side: 'A' | 'B';
  label: string;
  startDate: string | null;
  endDate: string | null;
}
export type Role = 'partner' | 'child' | 'parent' | 'sibling' | 'other';

const contacts = await load('contacts.ts');
export const listContacts = contacts['listContacts'] as (a: {
  patientId: string;
  relationships: RelationshipIn[];
  relationshipTypes: string[];
  today: string;
}) => { current: Contact[]; ended: Contact[]; others: string[] };
export const contactRole = contacts['contactRole'] as (
  contact: Contact,
  o: { partnerTypes: string[]; parentChildType: string; siblingType: string },
) => Role;

// ---- age.ts (A1 to A4) ----

export interface Age {
  value: number;
  unit: 'years' | 'months';
  estimated: boolean;
}
const age = await load('age.ts');
export const ageOn = age['ageOn'] as (a: { birthdate: string | null; estimated: boolean; on: string }) => Age | null;
export const birthdateFromAge = age['birthdateFromAge'] as (years: number, today: string) => string | null;

// ---- testing.ts (I1, X1 to X4, T1 to T6) ----

export interface EligibilityLine {
  rule: string;
  role: Role;
  patientUnder15: boolean | null;
  counted: boolean;
}
export interface Enrolment {
  dateEnrolled: string;
  dateCompleted: string | null;
}
export interface Result {
  datetime: string; // YYYY-MM-DDTHH:MM
  result: 'positive' | 'negative' | 'inconclusive' | null;
}
export type Status = 'notRegistered' | 'neverTested' | 'negative' | 'inconclusive' | 'positive';
export interface TestingStatus {
  status: Status;
  resultDate: string | null;
  inCareSince: string | null;
  dueFrom: string | null;
  due: boolean;
}
const testing = await load('testing.ts');
export const ELIGIBILITY = testing['ELIGIBILITY'] as EligibilityLine[];
export const inHivCare = testing['inHivCare'] as (enrolments: Enrolment[], today: string) => { since: string } | null;
export const countedForTesting = testing['countedForTesting'] as (a: {
  role: Role;
  patientAgeYears: number | null;
  current: boolean;
  dead: boolean;
}) => boolean;
export const testingStatus = testing['testingStatus'] as (a: {
  isPatient: boolean;
  results: Result[];
  enrolments: Enrolment[];
  today: string;
  retestIntervalMonths: number;
}) => TestingStatus;

// ---- forms.ts (F1, F2) ----

export interface Option {
  value: string;
  label: string;
  typeId: string;
  side: 'A' | 'B';
}
const forms = await load('forms.ts');
export const relationshipOptions = forms['relationshipOptions'] as (types: { id: string; aIsToB: string; bIsToA: string }[]) => Option[];
export const alreadyListed = forms['alreadyListed'] as (current: Contact[], o: { personId: string; typeId: string; side: 'A' | 'B' }) => boolean;

// ---- dates.ts (F4 to F6, and the date arithmetic of T4, T5) ----

const dates = await load('dates.ts');
export const addMonths = dates['addMonths'] as (date: string, n: number) => string;
export const addDays = dates['addDays'] as (date: string, n: number) => string;
export const dateRefusal = dates['dateRefusal'] as (
  date: string,
  o: { today: string; notBefore: string | null },
) => null | 'future' | 'beforeStart';

// ---- Made-up values ----

/** "Today" of the spec's scenarios and mockups. */
export const today = '2026-12-19';
/** The made-up patient of every scenario: born 15 Mar 1990, 36 on 19 Dec 2026. */
export const patientId = 'patient-index-made-up';
export const patientBirthdate = '1990-03-15';

/** Made-up relationship type ids (the pure tests need not use the test backend's). */
export const types = {
  partner: 'type-partner',
  parentChild: 'type-parent-child',
  sibling: 'type-sibling',
  auntUncle: 'type-aunt-uncle',
  other: 'type-other',
  doctor: 'type-doctor',
  supervisor: 'type-supervisor',
};
export const labels: Record<string, [string, string]> = {
  [types.partner]: ['Partner', 'Partner'],
  [types.parentChild]: ['Parent', 'Child'],
  [types.sibling]: ['Sibling', 'Sibling'],
  [types.auntUncle]: ['Aunt/Uncle', 'Niece/Nephew'],
  [types.other]: ['Other', 'Other'],
  [types.doctor]: ['Doctor', 'Patient'],
  [types.supervisor]: ['Supervisor', 'Supervisee'],
};
/** The site's listed types, in the order the test site gives them. */
export const listedTypes = [types.partner, types.parentChild, types.sibling, types.auntUncle, types.other];
export const roleSettings = { partnerTypes: [types.partner], parentChildType: types.parentChild, siblingType: types.sibling };

/** The index patient as a person. */
export const patient: PersonIn = {
  id: patientId,
  name: 'Demo Fcindex',
  sex: 'F',
  birthdate: patientBirthdate,
  birthdateEstimated: false,
  dead: false,
  isPatient: true,
};

let n = 0;
/** A made-up contact person: a patient, born 1 Jan 1980, unless told. */
export function person(name: string, o: Partial<PersonIn> = {}): PersonIn {
  n += 1;
  return {
    id: o.id ?? `person-${String(n)}`,
    name,
    sex: o.sex === undefined ? 'M' : o.sex,
    birthdate: o.birthdate === undefined ? '1980-01-01' : o.birthdate,
    birthdateEstimated: o.birthdateEstimated ?? false,
    dead: o.dead ?? false,
    isPatient: o.isPatient ?? true,
  };
}

/**
 * A relationship between the patient and a contact: `contactSide` is the contact's side (A or B);
 * the patient is on the other.
 */
export function rel(
  typeId: string,
  contact: PersonIn,
  contactSide: 'A' | 'B',
  o: { id?: string; startDate?: string | null; endDate?: string | null; index?: PersonIn } = {},
): RelationshipIn {
  n += 1;
  const [aIsToB, bIsToA] = labels[typeId] ?? ['A-label', 'B-label'];
  const index = o.index ?? patient;
  return {
    id: o.id ?? `rel-${String(n)}`,
    typeId,
    aIsToB,
    bIsToA,
    personA: contactSide === 'A' ? contact : index,
    personB: contactSide === 'A' ? index : contact,
    startDate: o.startDate ?? null,
    endDate: o.endDate ?? null,
  };
}

/** The contacts of these relationships on a day (19 Dec 2026 unless told), with the test site's types. */
export const listOf = (relationships: RelationshipIn[], on = today, relationshipTypes = listedTypes) =>
  listContacts({ patientId, relationships, relationshipTypes, today: on });

/** A Contact as the spec names it, for `contactRole` and `alreadyListed`. */
export function contactOf(r: RelationshipIn): Contact {
  const side: 'A' | 'B' = r.personA.id === patientId ? 'B' : 'A';
  return {
    relationshipId: r.id,
    person: side === 'A' ? r.personA : r.personB,
    typeId: r.typeId,
    side,
    label: side === 'A' ? r.aIsToB : r.bIsToA,
    startDate: r.startDate,
    endDate: r.endDate,
  };
}

/** A Contact as the spec names its fields, nothing more. */
export const fieldsOf = (c: Contact): Contact => ({
  relationshipId: c.relationshipId,
  person: c.person,
  typeId: c.typeId,
  side: c.side,
  label: c.label,
  startDate: c.startDate,
  endDate: c.endDate,
});

/** A test result at a date (10:00 unless told). */
export const result = (date: string, r: Result['result'], time = '10:00'): Result => ({ datetime: `${date}T${time}`, result: r });

/** A testing status as the spec names its fields, nothing more. */
export const statusOf = (s: TestingStatus): TestingStatus => ({
  status: s.status,
  resultDate: s.resultDate,
  inCareSince: s.inCareSince,
  dueFrom: s.dueFrom,
  due: s.due,
});

/** A registered contact's status on a day (19 Dec 2026 unless told), 12 months between tests unless told. */
export const statusFor = (
  results: Result[],
  o: { enrolments?: Enrolment[]; on?: string; months?: number; isPatient?: boolean } = {},
): TestingStatus =>
  statusOf(
    testingStatus({
      isPatient: o.isPatient ?? true,
      results,
      enrolments: o.enrolments ?? [],
      today: o.on ?? today,
      retestIntervalMonths: o.months ?? 12,
    }),
  );
