// The module's data folder: the only place that calls the backend. It reads the patient's enrolment in the
// oncology programme, the module's own encounters (diagnosis, plan and cycle records), the performance
// status, the last contact and whether the person is dead, as plain values; and it saves a record as one
// encounter, or a change of status as a new state of the enrolment. An observation is never changed or
// voided, and the person is never changed.
import { callBackend } from '@o4/backend';
import type { CycleRecord, DiagnosisRecord, EcogRecord, Enrolment, PlanRecord, ProgrammeState, Status } from '../clinical/types.ts';
import { STATE_SETTINGS, type Settings } from '../settings.ts';

const REST = '/ws/rest/v1';
const enc = encodeURIComponent;
const pad = (n: number) => String(n).padStart(2, '0');

/** A moment the backend sent, on the clinic's clock (the browser's), to the minute: `YYYY-MM-DDTHH:MM`. */
function minute(s: string): string {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s.slice(0, 16);
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A clinic-clock minute as the backend wants it, with the offset. */
function withOffset(time: string): string {
  const [y, mo, d, h, mi] = time.split(/[-T:]/).map(Number) as [number, number, number, number, number];
  const date = new Date(y, mo - 1, d, h, mi, 0, 0);
  const offset = -date.getTimezoneOffset();
  const abs = Math.abs(offset);
  return `${time}:00.000${offset < 0 ? '-' : '+'}${pad(Math.floor(abs / 60))}${pad(abs % 60)}`;
}

/** A date the backend keeps as a day (a programme date, a date observation): its calendar day as sent. */
const dayOnly = (s: string): string => s.slice(0, 10);

interface Ref {
  uuid: string;
  display?: string;
}
const isRef = (v: unknown): v is Ref => typeof v === 'object' && v !== null && 'uuid' in v;

async function allPages<T>(path: string): Promise<T[]> {
  // The backend answers at most 100 at a time (its absolute limit): read page after page.
  const results: T[] = [];
  for (let start = 0; ; start += 100) {
    const page = await callBackend<{ results: T[] }>(`${path}&limit=100&startIndex=${String(start)}`);
    results.push(...page.results);
    if (page.results.length < 100) break;
  }
  return results;
}

interface RawState {
  voided?: boolean;
  startDate: string;
  endDate?: string | null;
  state?: { uuid: string } | null;
}
interface RawEnrolment {
  uuid: string;
  program?: { uuid: string } | null;
  dateEnrolled: string;
  dateCompleted?: string | null;
  voided?: boolean;
  states?: RawState[];
}

/** R1: the patient's enrolments in the oncology programme, not voided, their states turned into statuses (S1). */
export async function readEnrolments(patientUuid: string, settings: Settings): Promise<Enrolment[]> {
  const answer = await callBackend<{ results: RawEnrolment[] }>(
    `${REST}/programenrollment?patient=${enc(patientUuid)}&v=custom:(uuid,program:(uuid),dateEnrolled,dateCompleted,voided,states:(uuid,startDate,endDate,voided,state:(uuid,concept:(uuid))))`,
  );
  const statusOf = (id: string | undefined): Status | null => STATE_SETTINGS.find((name) => settings.states[name] === id) ?? null;
  return answer.results
    .filter((e) => e.program?.uuid === settings.programUuid && e.voided !== true)
    .map(
      (e): Enrolment => ({
        id: e.uuid,
        enrolled: dayOnly(e.dateEnrolled),
        completed: e.dateCompleted ? dayOnly(e.dateCompleted) : null,
        states: (e.states ?? [])
          .filter((s) => s.voided !== true)
          .map((s): ProgrammeState => ({ status: statusOf(s.state?.uuid), start: dayOnly(s.startDate), end: s.endDate ? dayOnly(s.endDate) : null })),
      }),
    );
}

interface RawObs {
  concept: { uuid: string };
  value: unknown;
}
interface RawEncounter {
  uuid: string;
  encounterDatetime: string;
  encounterProviders?: Array<{ provider?: { person?: { personName?: { display?: string } | null } | null } }>;
  obs: RawObs[];
}

export interface Records {
  diagnoses: DiagnosisRecord[];
  plans: PlanRecord[];
  cycles: CycleRecord[];
}

/** R2: every encounter of the module's type, turned into diagnosis, plan and cycle records by the observations it holds (D1, T1, T2). */
export async function readRecords(patientUuid: string, settings: Settings): Promise<Records> {
  const c = settings.concepts;
  const raw = await allPages<RawEncounter>(
    `${REST}/encounter?patient=${enc(patientUuid)}&encounterType=${enc(settings.encounterTypeUuid)}&v=custom:(uuid,encounterDatetime,encounterProviders:(provider:(person:(personName:(display)))),obs:(uuid,concept:(uuid),value,voided))`,
  );
  const out: Records = { diagnoses: [], plans: [], cycles: [] };
  for (const e of raw) {
    const of = (concept: string): RawObs | undefined => e.obs.find((o) => o.concept.uuid === concept);
    const ref = (concept: string): Ref | null => {
      const v = of(concept)?.value;
      return isRef(v) ? v : null;
    };
    const text = (concept: string): string | null => {
      const v = of(concept)?.value;
      return typeof v === 'string' && v !== '' ? v : null;
    };
    const num = (concept: string): number | null => {
      const v = of(concept)?.value;
      return typeof v === 'number' ? v : null;
    };
    const day = (concept: string): string | null => {
      const v = text(concept);
      return v === null ? null : dayOnly(v);
    };
    const at = minute(e.encounterDatetime);
    const by = e.encounterProviders?.[0]?.provider?.person?.personName?.display ?? null;

    const diagnosis = ref(c.diagnosis);
    if (diagnosis !== null) {
      const stageId = ref(c.stage)?.uuid;
      out.diagnoses.push({
        id: e.uuid,
        at,
        diagnosisId: diagnosis.uuid,
        diagnosisName: diagnosis.display ?? '',
        diagnosed: day(c.diagnosisDate),
        stage: stageId === c.stageI ? 'I' : stageId === c.stageII ? 'II' : stageId === c.stageIII ? 'III' : stageId === c.stageIV ? 'IV' : null,
        note: text(c.note),
        by,
      });
    }
    const name = text(c.planName);
    if (name !== null) {
      const intent = ref(c.intent)?.uuid;
      out.plans.push({
        id: e.uuid,
        at,
        name,
        intent: intent === c.curative ? 'curative' : intent === c.palliative ? 'palliative' : null,
        cycles: num(c.plannedCycles),
        lengthDays: num(c.cycleLength),
        by,
      });
    }
    const given = ref(c.cycleGiven)?.uuid;
    if (given !== undefined && (given === c.yes || given === c.no)) {
      const reason = ref(c.deferralReason);
      out.cycles.push({
        id: e.uuid,
        at,
        outcome: given === c.yes ? 'given' : 'deferred',
        reasonId: reason?.uuid ?? null,
        reasonName: reason?.display ?? null,
        newDate: day(c.newDate),
        ecog: num(c.ecog),
        note: text(c.note),
        by,
      });
    }
  }
  return out;
}

/** R3: every performance status observation, from any encounter. */
export async function readEcog(patientUuid: string, settings: Settings): Promise<EcogRecord[]> {
  const raw = await allPages<{ obsDatetime: string; value: unknown }>(
    `${REST}/obs?patient=${enc(patientUuid)}&concept=${enc(settings.concepts.ecog)}&v=custom:(uuid,obsDatetime,value)`,
  );
  return raw.flatMap((o) => (typeof o.value === 'number' ? [{ at: minute(o.obsDatetime), value: o.value }] : []));
}

/** R4: the day of the patient's latest encounter of any type (L2), or null. */
export async function readLastContact(patientUuid: string): Promise<string | null> {
  const answer = await callBackend<{ results: Array<{ encounterDatetime: string }> }>(
    `${REST}/encounter?patient=${enc(patientUuid)}&order=desc&limit=1&v=custom:(uuid,encounterDatetime)`,
  );
  const first = answer.results[0];
  return first === undefined ? null : minute(first.encounterDatetime).slice(0, 10);
}

/** R5: whether the person is marked dead in the record, and the day. */
export async function readPerson(patientUuid: string): Promise<{ dead: boolean; deathDate: string | null }> {
  const answer = await callBackend<{ person?: { dead?: boolean; deathDate?: string | null } }>(
    `${REST}/patient/${enc(patientUuid)}?v=custom:(uuid,person:(dead,deathDate))`,
  );
  return { dead: answer.person?.dead === true, deathDate: answer.person?.deathDate ? dayOnly(answer.person.deathDate) : null };
}

export interface Choice {
  uuid: string;
  name: string;
}

/** R6: the concept names of the answers the site lists, in the site's order. */
export async function readChoices(ids: string[]): Promise<Choice[]> {
  return Promise.all(
    ids.map(async (id) => {
      const c = await callBackend<{ uuid: string; display: string }>(`${REST}/concept/${enc(id)}?v=custom:(uuid,display)`);
      return { uuid: c.uuid, name: c.display };
    }),
  );
}

export interface Everything {
  enrolments: Enrolment[];
  records: Records;
  ecog: EcogRecord[];
  lastContact: string | null;
  person: { dead: boolean; deathDate: string | null };
  diagnoses: Choice[];
  deferralReasons: Choice[];
}

/** Everything the page needs, read together. */
export async function readEverything(patientUuid: string, settings: Settings): Promise<Everything> {
  const [enrolments, records, ecog, lastContact, person, diagnoses, deferralReasons] = await Promise.all([
    readEnrolments(patientUuid, settings),
    readRecords(patientUuid, settings),
    readEcog(patientUuid, settings),
    readLastContact(patientUuid),
    readPerson(patientUuid),
    readChoices(settings.diagnoses),
    readChoices(settings.deferralReasons),
  ]);
  return { enrolments, records, ecog, lastContact, person, diagnoses, deferralReasons };
}

interface Who {
  patientUuid: string;
  /** The record's time, `YYYY-MM-DDTHH:MM` (F2). */
  at: string;
  locationUuid: string;
  providerUuid: string | undefined;
}

type ObsToSave = { concept: string; value: string | number };

async function saveEncounter(who: Who, obs: ObsToSave[], settings: Settings): Promise<void> {
  const at = withOffset(who.at);
  await callBackend(`${REST}/encounter`, {
    method: 'POST',
    body: {
      patient: who.patientUuid,
      encounterType: settings.encounterTypeUuid,
      encounterDatetime: at,
      location: who.locationUuid,
      ...(who.providerUuid ? { encounterProviders: [{ provider: who.providerUuid, encounterRole: settings.encounterRoleUuid }] } : {}),
      obs: obs.map((o) => ({ ...o, obsDatetime: at })),
    },
  });
}

/** W1: a new diagnosis record. */
export async function saveDiagnosis(
  who: Who,
  input: { diagnosis: string; diagnosed: string; stage: string; note: string },
  settings: Settings,
): Promise<void> {
  const c = settings.concepts;
  const stage = { I: c.stageI, II: c.stageII, III: c.stageIII, IV: c.stageIV }[input.stage];
  await saveEncounter(
    who,
    [
      { concept: c.diagnosis, value: input.diagnosis },
      { concept: c.diagnosisDate, value: input.diagnosed },
      ...(stage === undefined ? [] : [{ concept: c.stage, value: stage }]),
      ...(input.note.trim() === '' ? [] : [{ concept: c.note, value: input.note.trim() }]),
    ],
    settings,
  );
}

/** W1: a new plan record. */
export async function savePlan(
  who: Who,
  input: { name: string; intent: 'curative' | 'palliative'; cycles: number; length: number },
  settings: Settings,
): Promise<void> {
  const c = settings.concepts;
  await saveEncounter(
    who,
    [
      { concept: c.planName, value: input.name.trim() },
      { concept: c.intent, value: input.intent === 'curative' ? c.curative : c.palliative },
      { concept: c.plannedCycles, value: input.cycles },
      { concept: c.cycleLength, value: input.length },
    ],
    settings,
  );
}

/** W1: a new cycle record, given or deferred. */
export async function saveCycle(
  who: Who,
  input: { outcome: 'given' | 'deferred'; reason: string; newDate: string; ecog: string; note: string },
  settings: Settings,
): Promise<void> {
  const c = settings.concepts;
  await saveEncounter(
    who,
    [
      { concept: c.cycleGiven, value: input.outcome === 'given' ? c.yes : c.no },
      ...(input.outcome === 'deferred' ? [{ concept: c.deferralReason, value: input.reason }, { concept: c.newDate, value: input.newDate }] : []),
      ...(input.ecog === '' ? [] : [{ concept: c.ecog, value: Number(input.ecog) }]),
      ...(input.note.trim() === '' ? [] : [{ concept: c.note, value: input.note.trim() }]),
    ],
    settings,
  );
}

/** W2: a new state of the enrolment, from a day. The backend ends the previous state, and completes the enrolment for a terminal one. */
export async function changeStatus(enrolmentId: string, status: Status, day: string, settings: Settings): Promise<void> {
  await callBackend(`${REST}/programenrollment/${enc(enrolmentId)}`, {
    method: 'POST',
    body: { states: [{ state: settings.states[status], startDate: day }] },
  });
}
