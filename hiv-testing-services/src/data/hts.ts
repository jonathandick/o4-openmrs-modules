// The module's data folder: the only place that calls the backend, through the foundation's one
// function. It knows the backend's shapes (encounters and their observations, programme
// enrolments, concepts) and hands the screens plain values under the module's own names. Nothing
// is ever changed or voided: the only writes are a new test (an encounter) and, later, observations
// added to the encounter of a positive test.
import { callBackend } from '@o4/backend';
import type { SavedTest, Enrolment, Linkage } from '../clinical/status.ts';
import type { FinalResult } from '../clinical/algorithm.ts';
import type { Settings } from '../settings.ts';

const REST = '/ws/rest/v1';
const enc = encodeURIComponent;

const pad = (n: number) => String(n).padStart(2, '0');
/** A date written as the backend keeps it (a date concept's value): the day as written. */
const day = (s: string) => s.slice(0, 10);
/** A moment as a day on the clinic's calendar, which is the browser's. */
const localDay = (s: string) => {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s.slice(0, 10) : `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** The same moment as `YYYY-MM-DDTHH:MM` on the clinic's calendar. */
const minute = (s: string) => {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s.slice(0, 16) : `${localDay(s)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
/** A moment written with the clinic's (the browser's) offset, for sending to the backend. */
function withOffset(d: Date): string {
  const offset = -d.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const abs = Math.abs(offset);
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${ms}${sign}${pad(Math.floor(abs / 60))}${pad(abs % 60)}`;
}

interface Page<T> {
  results: T[];
}
interface Ref {
  uuid: string;
  display: string;
}
const isRef = (v: unknown): v is Ref => typeof v === 'object' && v !== null && 'uuid' in v && 'display' in v;

/** How a rapid test reads in a saved test: `other` for any answer the module does not use. */
export type RapidResult = 'reactive' | 'nonReactive' | 'other' | '';

export interface TestRow extends SavedTest {
  testingPoint: string;
  testingPointName: string;
  screening: RapidResult;
  screeningName: string;
  confirmatory: RapidResult;
  confirmatoryName: string;
  resultGiven: 'yes' | 'no' | '';
  /** The linkage answer that counts (rule S8), for the list. */
  linked: 'yes' | 'no' | '';
  linkageDate: string;
  reasonNotLinkedName: string;
  linkageNames: Record<string, string>;
}

export interface EnrolmentRow extends Enrolment {
  programName: string;
}

export interface TestingData {
  tests: TestRow[];
  enrolments: EnrolmentRow[];
}

interface RawObs {
  uuid: string;
  concept: { uuid: string };
  value: unknown;
  obsDatetime: string;
}

/** The saved tests of the patient, newest first: encounters of the test type that hold a final result. */
async function readTests(patientUuid: string, settings: Settings): Promise<TestRow[]> {
  const c = settings.concepts;
  const page = await callBackend<
    Page<{ uuid: string; encounterDatetime: string; obs: RawObs[] }>
  >(
    `${REST}/encounter?patient=${enc(patientUuid)}&encounterType=${enc(settings.encounterTypeUuid)}&v=custom:(uuid,encounterDatetime,location:(display),obs:(uuid,concept:(uuid),value,obsDatetime))&limit=100`,
  );
  const rows: TestRow[] = [];
  for (const e of page.results) {
    const of = (concept: string) => e.obs.filter((o) => o.concept.uuid === concept);
    const refOf = (concept: string): Ref | undefined => {
      const v = of(concept)[0]?.value;
      return isRef(v) ? v : undefined;
    };
    const finalRef = refOf(c.finalResult);
    const final: FinalResult | undefined =
      finalRef?.uuid === c.positive ? 'positive' : finalRef?.uuid === c.negative ? 'negative' : finalRef?.uuid === c.inconclusive ? 'inconclusive' : undefined;
    if (final === undefined) continue;
    const rapid = (concept: string): [RapidResult, string] => {
      const ref = refOf(concept);
      if (ref === undefined) return ['', ''];
      return [ref.uuid === c.reactive ? 'reactive' : ref.uuid === c.nonReactive ? 'nonReactive' : 'other', ref.display];
    };
    const [screening, screeningName] = rapid(c.screeningTest);
    const [confirmatory, confirmatoryName] = rapid(c.confirmatoryTest);
    const given = refOf(c.resultGiven)?.uuid;

    // A linkage answer is the observation of "linked to care" with the date or reason that was
    // recorded at the same moment.
    const linkage: Linkage[] = [];
    const names: Record<string, string> = {};
    for (const answer of of(c.linkedToCare)) {
      const v = answer.value;
      if (!isRef(v) || (v.uuid !== c.yes && v.uuid !== c.no)) continue;
      const at = new Date(answer.obsDatetime).getTime();
      const same = (concept: string) => of(concept).find((o) => new Date(o.obsDatetime).getTime() === at);
      const date = same(c.linkageDate)?.value;
      const reason = same(c.reasonNotLinked)?.value;
      if (isRef(reason)) names[reason.uuid] = reason.display;
      linkage.push({
        linked: v.uuid === c.yes,
        date: v.uuid === c.yes && typeof date === 'string' ? day(date) : null,
        reason: v.uuid === c.no && isRef(reason) ? reason.uuid : null,
        recordedAt: new Date(answer.obsDatetime).toISOString(),
      });
    }
    const test: SavedTest = { id: e.uuid, datetime: minute(e.encounterDatetime), final, linkage };
    const counted = [...linkage].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)).at(-1);
    const point = refOf(c.testingPoint);
    rows.push({
      ...test,
      testingPoint: point?.uuid ?? '',
      testingPointName: point?.display ?? '',
      screening,
      screeningName,
      confirmatory,
      confirmatoryName,
      resultGiven: given === c.yes ? 'yes' : given === c.no ? 'no' : '',
      linked: counted === undefined ? '' : counted.linked ? 'yes' : 'no',
      linkageDate: counted?.linked === true ? (counted.date ?? '') : '',
      reasonNotLinkedName: counted !== undefined && !counted.linked && counted.reason !== null ? (names[counted.reason] ?? '') : '',
      linkageNames: names,
    });
  }
  // Newest first, whatever order the backend used.
  return rows.sort((a, b) => b.datetime.localeCompare(a.datetime));
}

/** The patient's enrolments in the site's HIV programme, voided ones left out. */
async function readEnrolments(patientUuid: string, programUuid: string): Promise<EnrolmentRow[]> {
  const page = await callBackend<
    Page<{
      uuid: string;
      voided?: boolean;
      program?: { uuid: string; name?: string };
      dateEnrolled: string;
      dateCompleted?: string | null;
    }>
  >(`${REST}/programenrollment?patient=${enc(patientUuid)}&v=full`);
  return page.results
    .filter((e) => e.program?.uuid === programUuid && e.voided !== true)
    .map((e) => ({
      dateEnrolled: localDay(e.dateEnrolled),
      dateCompleted: e.dateCompleted ? localDay(e.dateCompleted) : null,
      programName: e.program?.name ?? '',
    }));
}

/** Everything the page shows, read fresh. */
export async function readTesting(patientUuid: string, settings: Settings): Promise<TestingData> {
  const [tests, enrolments] = await Promise.all([
    readTests(patientUuid, settings),
    readEnrolments(patientUuid, settings.programUuid),
  ]);
  return { tests, enrolments };
}

export interface Choice {
  uuid: string;
  name: string;
}

/** The concept names of the answers the site lists (testing points, reasons), in the site's order. */
export async function readChoices(ids: string[]): Promise<Choice[]> {
  return Promise.all(
    ids.map(async (id) => {
      const c = await callBackend<{ uuid: string; display: string }>(`${REST}/concept/${enc(id)}?v=custom:(uuid,display)`);
      return { uuid: c.uuid, name: c.display };
    }),
  );
}

/** The patient's birth date, `YYYY-MM-DD`; `null` when the backend has none. */
export async function readBirthDate(patientUuid: string): Promise<string | null> {
  const p = await callBackend<{ person?: { birthdate?: string | null } }>(
    `${REST}/patient/${enc(patientUuid)}?v=custom:(person:(birthdate))`,
  );
  return p.person?.birthdate ? day(p.person.birthdate) : null;
}

export interface TestToSave {
  patientUuid: string;
  /** The date of test, `YYYY-MM-DD`. */
  date: string;
  /** Today on the clinic's calendar: a test dated today is saved at the current time. */
  today: string;
  locationUuid: string;
  providerUuid: string | undefined;
  testingPoint: string;
  testedBefore: boolean;
  screening: 'reactive' | 'nonReactive';
  confirmatory: 'reactive' | 'nonReactive' | null;
  final: FinalResult;
  resultGiven: boolean;
  /** After a positive result only: `undefined` for "Not yet known". */
  linkage?: { linked: true; date: string } | { linked: false; reason: string | undefined };
}

/** Saves a test: one encounter with its observations, outside any visit. */
export async function saveTest(input: TestToSave, settings: Settings): Promise<void> {
  const c = settings.concepts;
  let when: Date;
  if (input.date === input.today) {
    when = new Date();
  } else {
    const [y, m, d] = input.date.split('-').map(Number) as [number, number, number];
    when = new Date(y, m - 1, d, 12, 0, 0, 0);
  }
  const at = withOffset(when);
  const o = (concept: string, value: string | boolean) => ({ concept, value, obsDatetime: at });
  const finalConcept = { positive: c.positive, negative: c.negative, inconclusive: c.inconclusive }[input.final];
  const result = (r: 'reactive' | 'nonReactive') => (r === 'reactive' ? c.reactive : c.nonReactive);
  const obs = [
    o(c.testingPoint, input.testingPoint),
    o(c.testedBefore, input.testedBefore),
    o(c.consent, true),
    o(c.screeningTest, result(input.screening)),
    ...(input.confirmatory === null ? [] : [o(c.confirmatoryTest, result(input.confirmatory))]),
    o(c.finalResult, finalConcept),
    o(c.resultGiven, input.resultGiven ? c.yes : c.no),
    ...(input.linkage === undefined
      ? []
      : input.linkage.linked
        ? [o(c.linkedToCare, c.yes), o(c.linkageDate, input.linkage.date)]
        : [o(c.linkedToCare, c.no), ...(input.linkage.reason ? [o(c.reasonNotLinked, input.linkage.reason)] : [])]),
  ];
  await callBackend(`${REST}/encounter`, {
    method: 'POST',
    body: {
      patient: input.patientUuid,
      encounterType: settings.encounterTypeUuid,
      encounterDatetime: at,
      location: input.locationUuid,
      ...(input.providerUuid
        ? { encounterProviders: [{ provider: input.providerUuid, encounterRole: settings.encounterRoleUuid }] }
        : {}),
      obs,
    },
  });
}

export interface LinkageToSave {
  patientUuid: string;
  /** The encounter of the positive test. */
  encounterUuid: string;
  linkage: { linked: true; date: string } | { linked: false; reason: string | undefined };
}

/** Adds the linkage answer to the encounter of a positive test, each observation timed at the saving. */
export async function saveLinkage(input: LinkageToSave, settings: Settings): Promise<void> {
  const c = settings.concepts;
  const at = withOffset(new Date());
  const add = (concept: string, value: string) =>
    callBackend(`${REST}/obs`, {
      method: 'POST',
      body: { person: input.patientUuid, encounter: input.encounterUuid, concept, value, obsDatetime: at },
    });
  // The answer itself last, so a half-finished save leaves no answer that is missing its date or reason.
  if (input.linkage.linked) {
    await add(c.linkageDate, input.linkage.date);
    await add(c.linkedToCare, c.yes);
  } else {
    if (input.linkage.reason) await add(c.reasonNotLinked, input.linkage.reason);
    await add(c.linkedToCare, c.no);
  }
}
