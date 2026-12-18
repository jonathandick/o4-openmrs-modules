// The module's data folder: the only place that calls the backend, through the foundation's one
// function. It knows the backend's shapes (visits, encounters, observations, concepts) and hands
// the screens plain values under the module's own row names.
//
// Reading the chart is one call: the active visit with its encounters and their observations
// (spec B8). Saving is one encounter for each "Start chart" and each "Save".
import { callBackend } from '@o4/backend';
import { admissionOf, type Admission } from '../clinical/admission.ts';
import { answerSettingOf, codeOfAnswer, CODED_ROWS } from '../clinical/answers.ts';
import type { DictionaryLimits } from '../clinical/entry.ts';
import { ROWS_TABLE } from '../clinical/rows-table.ts';
import type { ConceptSetting, Settings } from '../settings.ts';

export interface ActiveVisit {
  uuid: string;
  locationUuid?: string;
}

/** One observation of one of the chart's entered rows, as the backend holds it. */
export interface ChartObs {
  uuid: string;
  /** The row's key (`heartRate`, ..., `fluidOutOther`). */
  key: string;
  /** A number, or for a coded row the code (`V`, `NC`), or for rule D2 the dictionary's own name. */
  value: number | string;
  /** Rule D2: the answer is none of the row's; `value` is then the dictionary's name for it. */
  notARowValue: boolean;
  /** The time of observation. */
  time: number;
  recorder: string;
  /** When the entry was saved. */
  savedAt: number;
}

export interface ChartData {
  visitUuid: string;
  visitStartedAt: number;
  visitStoppedAt: number | undefined;
  admission: Admission;
  /** The chart's start, when the visit has a chart. */
  startAt: number | undefined;
  observations: ChartObs[];
  /** The latest entry (not the start): when it was saved and by whom. */
  lastEntry: { savedAt: number; recorder: string } | undefined;
}

export interface Weight {
  kg: number;
  time: number;
}

interface RawPerson {
  display?: string;
  person?: { display?: string } | null;
}
interface RawObs {
  uuid: string;
  voided?: boolean;
  obsDatetime: string;
  concept: { uuid: string };
  value: unknown;
}
interface RawEncounter {
  uuid: string;
  voided?: boolean;
  encounterDatetime: string;
  encounterType?: { uuid: string } | null;
  encounterProviders?: { provider?: RawPerson | null }[];
  auditInfo?: { creator?: RawPerson | null } | null;
  obs?: RawObs[];
}
interface RawVisit {
  uuid: string;
  startDatetime: string;
  stopDatetime?: string | null;
  encounters?: RawEncounter[];
}

/** A time as the backend's REST API reads it: `2026-12-12T06:00:00.000+0000`. */
function backendTime(time: number): string {
  return new Date(time).toISOString().replace('Z', '+0000');
}

const timeOf = (text: unknown) => new Date(String(text)).getTime();

/** The patient's active visit, or undefined when there is none. */
export async function activeVisit(patientUuid: string): Promise<ActiveVisit | undefined> {
  const found = (await callBackend(
    `/ws/rest/v1/visit?patient=${encodeURIComponent(patientUuid)}&includeInactive=false&v=custom:(uuid,startDatetime,location:(uuid))`,
  )) as { results: { uuid: string; location?: { uuid: string } | null }[] };
  const visit = found.results[0];
  if (visit === undefined) return undefined;
  return { uuid: visit.uuid, locationUuid: visit.location?.uuid };
}

const VISIT_REP =
  'custom:(uuid,startDatetime,stopDatetime,encounters:(uuid,encounterDatetime,voided,encounterType:(uuid),encounterProviders:(provider:(person:(display))),auditInfo:(creator:(display,person:(display))),obs:(uuid,voided,obsDatetime,concept:(uuid),value)))';

const recorderOf = (e: RawEncounter): string =>
  e.encounterProviders?.[0]?.provider?.person?.display ??
  e.auditInfo?.creator?.person?.display ??
  e.auditInfo?.creator?.display ??
  '';

/** The row key each concept setting stands for, for the rows that are entered and shown. */
function rowKeyOf(settings: Settings): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of ROWS_TABLE) {
    if (line.entry === 'workedOut') continue;
    const concept = settings.concepts[line.key as ConceptSetting];
    if (concept) map.set(concept, line.key);
  }
  return map;
}

/** The whole chart of a visit, as the backend confirms it. */
export async function readChart(visitUuid: string, settings: Settings): Promise<ChartData> {
  const visit = (await callBackend(
    `/ws/rest/v1/visit/${encodeURIComponent(visitUuid)}?v=${VISIT_REP}`,
  )) as RawVisit;
  const encounters = (visit.encounters ?? []).filter((e) => e.voided !== true);
  const typeOf = (e: RawEncounter) => e.encounterType?.uuid ?? '';
  const admission = admissionOf(
    encounters.map((e) => ({ type: typeOf(e), time: timeOf(e.encounterDatetime), voided: false })),
    { admission: settings.admissionEncounterTypeUuid, discharge: settings.dischargeEncounterTypeUuid },
  );
  const chartEncounters = encounters
    .filter((e) => typeOf(e) === settings.encounterTypeUuid)
    .sort((a, b) => timeOf(a.encounterDatetime) - timeOf(b.encounterDatetime));
  const keyOf = rowKeyOf(settings);
  const observations: ChartObs[] = [];
  for (const e of chartEncounters) {
    for (const o of e.obs ?? []) {
      if (o.voided === true) continue;
      const key = keyOf.get(o.concept.uuid);
      if (key === undefined) continue;
      const isCoded = CODED_ROWS.some((row) => row.key === key);
      const common = {
        uuid: o.uuid,
        key,
        time: timeOf(o.obsDatetime),
        recorder: recorderOf(e),
        savedAt: timeOf(e.encounterDatetime),
      };
      if (isCoded) {
        const answer = (typeof o.value === 'object' ? o.value : null) as { uuid?: string; display?: string } | null;
        const code = codeOfAnswer(key, answer?.uuid ?? '', settings.concepts);
        observations.push(
          code !== undefined
            ? { ...common, value: code, notARowValue: false }
            : { ...common, value: answer?.display ?? String(o.value), notARowValue: true },
        );
      } else if (typeof o.value === 'number') {
        observations.push({ ...common, value: o.value, notARowValue: false });
      }
    }
  }
  // "Last entry": the latest encounter of the chart's type that holds a row observation.
  const withRows = chartEncounters.filter((e) =>
    (e.obs ?? []).some((o) => o.voided !== true && keyOf.has(o.concept.uuid)),
  );
  const last = withRows[withRows.length - 1];
  return {
    visitUuid: visit.uuid,
    visitStartedAt: timeOf(visit.startDatetime),
    visitStoppedAt: visit.stopDatetime ? timeOf(visit.stopDatetime) : undefined,
    admission,
    startAt: chartEncounters[0] === undefined ? undefined : timeOf(chartEncounters[0].encounterDatetime),
    observations,
    lastEntry: last === undefined ? undefined : { savedAt: timeOf(last.encounterDatetime), recorder: recorderOf(last) },
  };
}

/** The latest weight on record, from any encounter (spec B14), or undefined. */
export async function latestWeight(patientUuid: string, settings: Settings): Promise<Weight | undefined> {
  const found = (await callBackend(
    `/ws/rest/v1/obs?patient=${encodeURIComponent(patientUuid)}&concept=${encodeURIComponent(settings.concepts.weight)}&limit=1&v=custom:(uuid,value,obsDatetime)`,
  )) as { results: { value: unknown; obsDatetime: string }[] };
  const obs = found.results[0];
  if (obs === undefined || typeof obs.value !== 'number') return undefined;
  return { kg: obs.value, time: timeOf(obs.obsDatetime) };
}

/**
 * The limits the site's dictionary gives each number row (rule D3), read when a form opens.
 * A row whose concept cannot be read has no dictionary limits here; the module's own still apply.
 */
export async function dictionaryLimits(settings: Settings): Promise<Record<string, DictionaryLimits>> {
  const keys = [...ROWS_TABLE.filter((line) => line.entry === 'whole' || line.entry === 'oneDecimal').map((l) => l.key), 'weight'];
  const entries = await Promise.all(
    keys.map(async (key) => {
      try {
        const concept = (await callBackend(
          `/ws/rest/v1/concept/${encodeURIComponent(settings.concepts[key as ConceptSetting])}?v=custom:(uuid,lowAbsolute,hiAbsolute,allowDecimal)`,
        )) as DictionaryLimits;
        return [key, { lowAbsolute: concept.lowAbsolute, hiAbsolute: concept.hiAbsolute, allowDecimal: concept.allowDecimal }] as const;
      } catch {
        return [key, {}] as const;
      }
    }),
  );
  return Object.fromEntries(entries);
}

interface NewObs {
  concept: string;
  value: number | string;
  at: number;
}

async function saveEncounter(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  observations: NewObs[],
  encounterAt?: number,
): Promise<void> {
  const session = (await callBackend('/ws/rest/v1/session')) as {
    currentProvider?: { uuid: string } | null;
    sessionLocation?: { uuid: string } | null;
  };
  const location = session.sessionLocation?.uuid ?? visit.locationUuid;
  const provider = session.currentProvider?.uuid;
  await callBackend('/ws/rest/v1/encounter', {
    method: 'POST',
    body: {
      patient: patientUuid,
      encounterType: settings.encounterTypeUuid,
      visit: visit.uuid,
      ...(encounterAt === undefined ? {} : { encounterDatetime: backendTime(encounterAt) }),
      ...(location === undefined ? {} : { location }),
      ...(provider === undefined
        ? {}
        : { encounterProviders: [{ provider, encounterRole: settings.encounterRoleUuid }] }),
      obs: observations.map((o) => ({
        person: patientUuid,
        concept: o.concept,
        obsDatetime: backendTime(o.at),
        value: o.value,
      })),
    },
  });
}

/** Starting the chart: one encounter dated the start time, holding the weight if one was typed. */
export async function saveStart(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  startAt: number,
  weightKg: number | undefined,
): Promise<void> {
  await saveEncounter(
    patientUuid,
    visit,
    settings,
    weightKg === undefined ? [] : [{ concept: settings.concepts.weight, value: weightKg, at: startAt }],
    startAt,
  );
}

/** One save of the side panel. Only the values given are saved; coded rows by their code. */
export async function saveEntry(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  observedAt: number,
  values: Readonly<Record<string, number | string>>,
): Promise<void> {
  const observations: NewObs[] = [];
  for (const [key, value] of Object.entries(values)) {
    if (CODED_ROWS.some((row) => row.key === key)) {
      const setting = answerSettingOf(key, String(value));
      if (setting === undefined) continue;
      observations.push({
        concept: settings.concepts[key as ConceptSetting],
        value: settings.concepts[setting as ConceptSetting],
        at: observedAt,
      });
    } else {
      observations.push({ concept: settings.concepts[key as ConceptSetting], value, at: observedAt });
    }
  }
  if (observations.length === 0) return;
  await saveEncounter(patientUuid, visit, settings, observations);
}
