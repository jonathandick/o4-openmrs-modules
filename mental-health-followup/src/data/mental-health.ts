// The module's data folder: the only place that calls the backend. It reads every session and
// closure of the patient as plain values and saves a session or a closure as one encounter. An
// observation is never changed or voided.
import { callBackend } from '@o4/backend';
import type { MhEncounter } from '../clinical/episodes.ts';
import type { Evidence } from '../clinical/risk.ts';
import type { ItemScore } from '../clinical/phq9.ts';
import type { Settings } from '../settings.ts';

const REST = '/ws/rest/v1';
const enc = encodeURIComponent;
const pad = (n: number) => String(n).padStart(2, '0');

const localDay = (s: string) => {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s.slice(0, 10) : `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const minute = (s: string) => {
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s.slice(0, 16) : `${localDay(s)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
function withOffset(d: Date): string {
  const offset = -d.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const abs = Math.abs(offset);
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${ms}${sign}${pad(Math.floor(abs / 60))}${pad(abs % 60)}`;
}

interface Ref {
  uuid: string;
  display: string;
}
const isRef = (v: unknown): v is Ref => typeof v === 'object' && v !== null && 'uuid' in v;
interface RawObs {
  uuid: string;
  concept: { uuid: string };
  value: unknown;
  obsDatetime: string;
}

/** A session or closure with the words the page shows beside the plain values. */
export interface MhRow extends MhEncounter {
  closureReasonName: string;
  closureNote: string | null;
}

/** Every session and closure of the patient, as plain values (E1 sorts them; the order here is the backend's). */
export async function readEncounters(patientUuid: string, settings: Settings): Promise<MhRow[]> {
  const c = settings.concepts;
  type Raw = { uuid: string; encounterDatetime: string; obs: RawObs[] };
  // The backend answers at most 100 at a time (its absolute limit): read page after page.
  const results: Raw[] = [];
  for (let start = 0; ; start += 100) {
    const page = await callBackend<{ results: Raw[] }>(
      `${REST}/encounter?patient=${enc(patientUuid)}&encounterType=${enc(settings.encounterTypeUuid)}&v=custom:(uuid,encounterDatetime,obs:(uuid,concept:(uuid),value,obsDatetime))&limit=100&startIndex=${String(start)}`,
    );
    results.push(...page.results);
    if (page.results.length < 100) break;
  }
  const answers: Record<string, 0 | 1 | 2 | 3> = {
    [c.notAtAll]: 0,
    [c.severalDays]: 1,
    [c.moreThanHalfTheDays]: 2,
    [c.nearlyEveryDay]: 3,
  };
  return results.map((e) => {
    // The latest observation of a concept, when a concept was answered more than once.
    const of = (concept: string): RawObs | undefined =>
      e.obs.filter((o) => o.concept.uuid === concept).sort((a, b) => a.obsDatetime.localeCompare(b.obsDatetime)).at(-1);
    const num = (concept: string): number | null => {
      const v = of(concept)?.value;
      return typeof v === 'number' ? v : null;
    };
    const text = (concept: string): string | null => {
      const v = of(concept)?.value;
      return typeof v === 'string' && v !== '' ? v : null;
    };
    const ref = (concept: string): Ref | null => {
      const v = of(concept)?.value;
      return isRef(v) ? v : null;
    };
    // An answer that is not one of the four is treated as unanswered.
    const items: ItemScore[] = c.phq9Items.map((item) => {
      const r = ref(item);
      return r !== null && r.uuid in answers ? (answers[r.uuid] ?? null) : null;
    });
    const ev = ref(c.suicideRiskEvidence)?.uuid;
    const evidence: Evidence =
      ev === c.noSuicideRisk ? 'none' : ev === c.suicidalThoughts ? 'thoughts' : ev === c.suicidalBehaviour ? 'behaviour' : null;
    const next = text(c.nextSession);
    const closure = ref(c.closureReason);
    return {
      id: e.uuid,
      datetime: minute(e.encounterDatetime),
      items,
      savedTotal: num(c.phq9Total),
      evidence,
      cgiS: num(c.cgiSeverity),
      cgiI: num(c.cgiImprovement),
      plan: text(c.plan),
      nextSession: next === null ? null : next.slice(0, 10),
      closureReason: closure?.uuid ?? null,
      closureReasonName: closure?.display ?? '',
      closureNote: text(c.closureNote),
    };
  });
}

export interface Choice {
  uuid: string;
  name: string;
}

/** The concept names of the answers the site lists, in the site's order. */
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
  return p.person?.birthdate ? p.person.birthdate.slice(0, 10) : null;
}

interface Common {
  patientUuid: string;
  /** The date, `YYYY-MM-DD`. */
  date: string;
  /** Today on the clinic's calendar: a date of today is saved at the current time, any other at 12:00. */
  today: string;
  locationUuid: string;
  providerUuid: string | undefined;
}

export interface SessionToSave extends Common {
  items: Array<0 | 1 | 2 | 3>;
  total: number;
  evidence: 'none' | 'thoughts' | 'behaviour';
  cgiS: number | null;
  cgiI: number | null;
  plan: string;
  nextSession: string;
}

export interface ClosureToSave extends Common {
  reason: string;
  note: string;
}

async function saveEncounter(
  input: Common,
  settings: Settings,
  build: (o: (concept: string, value: string | number) => { concept: string; value: string | number; obsDatetime: string }) => unknown[],
): Promise<void> {
  let when: Date;
  if (input.date === input.today) {
    when = new Date();
  } else {
    const [y, m, d] = input.date.split('-').map(Number) as [number, number, number];
    when = new Date(y, m - 1, d, 12, 0, 0, 0);
  }
  const at = withOffset(when);
  const obs = build((concept, value) => ({ concept, value, obsDatetime: at }));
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

/** Saves a baseline or a follow-up session: one encounter, outside any visit. */
export async function saveSession(input: SessionToSave, settings: Settings): Promise<void> {
  const c = settings.concepts;
  const answer = [c.notAtAll, c.severalDays, c.moreThanHalfTheDays, c.nearlyEveryDay];
  const evidence = { none: c.noSuicideRisk, thoughts: c.suicidalThoughts, behaviour: c.suicidalBehaviour }[input.evidence];
  await saveEncounter(input, settings, (o) => [
    ...input.items.map((score, i) => o(c.phq9Items[i] ?? '', answer[score] ?? '')),
    o(c.phq9Total, input.total),
    o(c.suicideRiskEvidence, evidence),
    ...(input.cgiS === null ? [] : [o(c.cgiSeverity, input.cgiS)]),
    ...(input.cgiI === null ? [] : [o(c.cgiImprovement, input.cgiI)]),
    ...(input.plan.trim() === '' ? [] : [o(c.plan, input.plan.trim())]),
    ...(input.nextSession === '' ? [] : [o(c.nextSession, input.nextSession)]),
  ]);
}

/** Saves the closure of an episode: one encounter with the reason and, when given, a note. */
export async function saveClosure(input: ClosureToSave, settings: Settings): Promise<void> {
  const c = settings.concepts;
  await saveEncounter(input, settings, (o) => [
    o(c.closureReason, input.reason),
    ...(input.note.trim() === '' ? [] : [o(c.closureNote, input.note.trim())]),
  ]);
}
