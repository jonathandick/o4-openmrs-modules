// The module's data folder: the only place that calls the backend. It reads the patient's
// relationships, enrolments and the counted contacts' results as plain values, and saves a
// relationship, a person (not a patient) or the end date of a relationship. Nothing is ever voided
// except the person this folder has just made when the relationship to them is refused.
import { callBackend } from '@o4/backend';
import type { PersonIn, RelationshipIn, Sex } from '../clinical/contacts.ts';
import type { Enrolment, ResultIn } from '../clinical/testing.ts';
import type { Settings } from '../settings.ts';

const REST = '/ws/rest/v1';
const enc = encodeURIComponent;
const pad = (n: number) => String(n).padStart(2, '0');

const day = (s: string | null | undefined): string | null => (s ? s.slice(0, 10) : null);
const minute = (s: string): string => {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s.slice(0, 16);
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const sexOf = (g: string | null | undefined): Sex | null => {
  if (g === null || g === undefined || g === '') return null;
  const up = g.toUpperCase();
  return up === 'M' || up === 'F' || up === 'O' ? up : 'U';
};

interface RawPerson {
  uuid: string;
  /** For a patient this starts with the identifier ("10001MJ - Madeup Indexcase"), so a patient's name is read again from the patient. */
  display?: string;
  gender?: string | null;
  birthdate?: string | null;
  birthdateEstimated?: boolean;
  dead?: boolean;
  isPatient?: boolean;
}
interface RawRelationship {
  uuid: string;
  startDate: string | null;
  endDate: string | null;
  relationshipType: { uuid: string; aIsToB: string; bIsToA: string };
  personA: RawPerson;
  personB: RawPerson;
}

const PERSON = 'uuid,display,gender,birthdate,birthdateEstimated,dead,deathDate,isPatient';

const toPerson = (p: RawPerson): PersonIn => ({
  id: p.uuid,
  name: p.display ?? '',
  sex: sexOf(p.gender),
  birthdate: day(p.birthdate),
  birthdateEstimated: p.birthdateEstimated === true,
  dead: p.dead === true,
  isPatient: p.isPatient === true,
});

/**
 * Every relationship of the person, with both people, as plain values, and the identifier of each
 * contact who is a patient. The backend answers at most 50 relationships at a time. A patient's
 * name is read from the patient, because a patient's `display` inside a relationship starts with
 * their identifier, and `preferredName` is not offered on a patient there (tried).
 */
export async function readRelationships(
  personUuid: string,
): Promise<{ relationships: RelationshipIn[]; identifiers: Record<string, string> }> {
  const raw: RawRelationship[] = [];
  const view = `custom:(uuid,startDate,endDate,relationshipType:(uuid,aIsToB,bIsToA),personA:(${PERSON}),personB:(${PERSON}))`;
  for (let start = 0; ; start += 50) {
    const page = await callBackend<{ results: RawRelationship[] }>(
      `${REST}/relationship?person=${enc(personUuid)}&v=${view}&limit=50&startIndex=${String(start)}`,
    );
    raw.push(...page.results);
    if (page.results.length < 50) break;
  }
  const patients = new Set<string>();
  for (const r of raw) for (const p of [r.personA, r.personB]) if (p.isPatient === true && p.uuid !== personUuid) patients.add(p.uuid);
  const cards = await Promise.all(
    [...patients].map(async (id) => {
      try {
        const p = await callBackend<{
          identifiers: Array<{ identifier: string; preferred: boolean }>;
          person: { preferredName?: { display?: string } | null };
        }>(`${REST}/patient/${enc(id)}?v=custom:(uuid,identifiers:(identifier,preferred),person:(preferredName:(display)))`);
        return [id, { name: p.person.preferredName?.display ?? '', identifier: (p.identifiers.find((i) => i.preferred) ?? p.identifiers[0])?.identifier ?? '' }] as const;
      } catch {
        return [id, { name: '', identifier: '' }] as const;
      }
    }),
  );
  const card = new Map(cards);
  const person = (p: RawPerson): PersonIn => {
    const plain = toPerson(p);
    const name = card.get(p.uuid)?.name;
    return name ? { ...plain, name } : plain;
  };
  return {
    relationships: raw.map((r) => ({
      id: r.uuid,
      typeId: r.relationshipType.uuid,
      aIsToB: r.relationshipType.aIsToB,
      bIsToA: r.relationshipType.bIsToA,
      personA: person(r.personA),
      personB: person(r.personB),
      startDate: day(r.startDate),
      endDate: day(r.endDate),
    })),
    identifiers: Object.fromEntries(cards.map(([id, c]) => [id, c.identifier])),
  };
}

export interface RelationshipTypeIn {
  id: string;
  aIsToB: string;
  bIsToA: string;
}

/** The listed types, in the site's order, for the form's choices; one the backend does not return, or has retired, is left out. */
export async function readRelationshipTypes(ids: string[]): Promise<RelationshipTypeIn[]> {
  const found = await Promise.all(
    ids.map(async (id) => {
      try {
        const t = await callBackend<{ uuid: string; aIsToB: string; bIsToA: string; retired: boolean }>(
          `${REST}/relationshiptype/${enc(id)}?v=custom:(uuid,aIsToB,bIsToA,retired)`,
        );
        return t.retired ? null : { id: t.uuid, aIsToB: t.aIsToB, bIsToA: t.bIsToA };
      } catch {
        return null;
      }
    }),
  );
  return found.filter((t): t is RelationshipTypeIn => t !== null);
}

/** A person's enrolments in the site's HIV programme (voided ones are left out). */
export async function readEnrolments(personUuid: string, programUuid: string): Promise<Enrolment[]> {
  const page = await callBackend<{
    results: Array<{ program: { uuid: string }; dateEnrolled: string; dateCompleted: string | null; voided?: boolean }>;
  }>(
    `${REST}/programenrollment?patient=${enc(personUuid)}&v=custom:(uuid,program:(uuid),dateEnrolled,dateCompleted,voided)&limit=100`,
  );
  return page.results
    .filter((e) => e.program.uuid === programUuid && e.voided !== true)
    .map((e) => ({ dateEnrolled: day(e.dateEnrolled) ?? '', dateCompleted: day(e.dateCompleted) }));
}

/** A contact's HIV test results: the date-time and one of the three answers, or none for any other answer. */
export async function readResults(personUuid: string, settings: Settings): Promise<ResultIn[]> {
  const c = settings.concepts;
  const page = await callBackend<{ results: Array<{ obsDatetime: string; value: { uuid?: string } | string | number | null }> }>(
    `${REST}/obs?patient=${enc(personUuid)}&concept=${enc(c.hivTestResult)}&v=custom:(uuid,obsDatetime,value:(uuid))&limit=100`,
  );
  return page.results.map((o) => {
    const answer = typeof o.value === 'object' && o.value !== null ? o.value.uuid : undefined;
    return {
      datetime: minute(o.obsDatetime),
      result: answer === c.positive ? 'positive' : answer === c.negative ? 'negative' : answer === c.inconclusive ? 'inconclusive' : null,
    };
  });
}

/** The patient's own birth date and whether it is estimated, for the age that decides who is counted. */
export async function readPatientBirth(patientUuid: string): Promise<{ birthdate: string | null; estimated: boolean }> {
  const p = await callBackend<{ person?: { birthdate?: string | null; birthdateEstimated?: boolean } }>(
    `${REST}/patient/${enc(patientUuid)}?v=custom:(person:(birthdate,birthdateEstimated))`,
  );
  return { birthdate: day(p.person?.birthdate), estimated: p.person?.birthdateEstimated === true };
}

/** The HIV programme's name, for the sentence under the lists. */
export async function readProgramName(programUuid: string): Promise<string> {
  const p = await callBackend<{ display: string }>(`${REST}/program/${enc(programUuid)}?v=custom:(display)`);
  return p.display;
}

export interface FoundPatient {
  id: string;
  name: string;
  sex: Sex | null;
  birthdate: string | null;
  birthdateEstimated: boolean;
  identifier: string;
}

/** Patients matching a name or an identifier, at most 10. */
export async function searchPatients(text: string): Promise<FoundPatient[]> {
  const page = await callBackend<{
    results: Array<{
      uuid: string;
      identifiers: Array<{ identifier: string; preferred: boolean }>;
      person: { preferredName?: { display?: string } | null; gender?: string | null; birthdate?: string | null; birthdateEstimated?: boolean };
    }>;
  }>(
    `${REST}/patient?q=${enc(text)}&v=custom:(uuid,identifiers:(identifier,preferred),person:(preferredName:(display),gender,birthdate,birthdateEstimated))&limit=10`,
  );
  return page.results.map((p) => ({
    id: p.uuid,
    name: p.person.preferredName?.display ?? '',
    sex: sexOf(p.person.gender),
    birthdate: day(p.person.birthdate),
    birthdateEstimated: p.person.birthdateEstimated === true,
    identifier: (p.identifiers.find((i) => i.preferred) ?? p.identifiers[0])?.identifier ?? '',
  }));
}

export interface RelationshipToSave {
  patientUuid: string;
  contactUuid: string;
  typeId: string;
  /** The contact's side. */
  side: 'A' | 'B';
  startDate: string;
}

async function saveRelationship(r: RelationshipToSave): Promise<void> {
  const [personA, personB] = r.side === 'A' ? [r.contactUuid, r.patientUuid] : [r.patientUuid, r.contactUuid];
  await callBackend(`${REST}/relationship`, {
    method: 'POST',
    body: { personA, personB, relationshipType: r.typeId, ...(r.startDate === '' ? {} : { startDate: r.startDate }) },
  });
}

/** Saves a relationship with a patient who is registered here. */
export async function addRegisteredContact(r: RelationshipToSave): Promise<void> {
  await saveRelationship(r);
}

export interface NewPerson {
  givenName: string;
  familyName: string;
  sex: Sex;
  /** `YYYY-MM-DD`, or empty for none. */
  birthdate: string;
  birthdateEstimated: boolean;
}

export type NewContactOutcome = { kind: 'saved' } | { kind: 'notSaved' } | { kind: 'personKept'; name: string };

/**
 * Saves a person who is not a patient, then the relationship to them. When the relationship is
 * refused, the person just made is voided; when that also fails, the outcome says the person was kept.
 */
export async function addNewContact(
  person: NewPerson,
  relationship: Omit<RelationshipToSave, 'contactUuid'>,
): Promise<NewContactOutcome> {
  let made: { uuid: string };
  try {
    made = await callBackend<{ uuid: string }>(`${REST}/person`, {
      method: 'POST',
      body: {
        names: [{ givenName: person.givenName, familyName: person.familyName }],
        gender: person.sex,
        ...(person.birthdate === '' ? {} : { birthdate: person.birthdate, birthdateEstimated: person.birthdateEstimated }),
      },
    });
  } catch {
    return { kind: 'notSaved' };
  }
  try {
    await saveRelationship({ ...relationship, contactUuid: made.uuid });
    return { kind: 'saved' };
  } catch {
    try {
      await callBackend(`${REST}/person/${enc(made.uuid)}`, { method: 'DELETE' });
      return { kind: 'notSaved' };
    } catch {
      return { kind: 'personKept', name: `${person.givenName} ${person.familyName}` };
    }
  }
}

/** Ends a relationship: an end date, nothing else. */
export async function endRelationship(relationshipUuid: string, endDate: string): Promise<void> {
  await callBackend(`${REST}/relationship/${enc(relationshipUuid)}`, { method: 'POST', body: { endDate } });
}
