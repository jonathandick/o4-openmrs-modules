// The module's data folder: the only place that calls the backend, through the foundation's one
// function. It knows the backend's shapes (visits, encounters, observations) and hands the
// screens plain observations named by the module's own row names.
import { callBackend } from '@o4/backend';
import type { ConceptSetting, Settings } from '../settings.ts';

/** What the start form collects. Times are milliseconds since 1970. */
export interface StartOfRecord {
  activeLabourDiagnosedAt: number;
  dilatation: number;
  parity: number;
  onset: 'spontaneous' | 'induced';
  membranes: 'notRuptured' | 'ruptured' | 'unknown';
  membranesRupturedAt?: number;
  riskFactors: string;
}

export interface SavedObservation {
  id: string;
  key: 'baselineFhr' | 'contractionsPer10Min' | 'cervix';
  value: number;
  at: number;
}

export interface LabourRecord {
  start: StartOfRecord;
  observations: SavedObservation[];
}

export interface ActiveVisit {
  uuid: string;
  locationUuid?: string;
}

interface BackendObs {
  uuid: string;
  obsDatetime: string;
  concept: { uuid: string };
  value: unknown;
}

interface BackendEncounter {
  uuid: string;
  encounterDatetime: string;
  visit?: { uuid: string } | null;
  obs?: BackendObs[];
}

interface Page<T> {
  results: T[];
  links?: { rel: string }[];
}

/** A time as the backend's REST API reads it: `2026-12-12T06:00:00.000+0000`. */
function backendTime(time: number): string {
  return new Date(time).toISOString().replace('Z', '+0000');
}

const timeOf = (text: unknown) => new Date(String(text)).getTime();
const idOf = (value: unknown) => (value as { uuid?: string } | null)?.uuid;

/** The patient's active visit, or undefined when she has none. */
export async function activeVisit(patientUuid: string): Promise<ActiveVisit | undefined> {
  const found = (await callBackend(
    `/ws/rest/v1/visit?patient=${encodeURIComponent(patientUuid)}&includeInactive=false&v=custom:(uuid,startDatetime,location:(uuid))`,
  )) as Page<{ uuid: string; location?: { uuid: string } | null }>;
  const visit = found.results[0];
  if (visit === undefined) return undefined;
  return { uuid: visit.uuid, locationUuid: visit.location?.uuid };
}

/** Every "Labour care" encounter of the visit, with its observations, a page at a time. */
async function labourEncounters(
  patientUuid: string,
  visitUuid: string,
  settings: Settings,
): Promise<BackendEncounter[]> {
  const all: BackendEncounter[] = [];
  const pageSize = 50;
  for (let startIndex = 0; ; startIndex += pageSize) {
    const page = (await callBackend(
      `/ws/rest/v1/encounter?patient=${encodeURIComponent(patientUuid)}&encounterType=${encodeURIComponent(settings.encounterTypeUuid)}&v=custom:(uuid,encounterDatetime,visit:(uuid),obs:(uuid,obsDatetime,concept:(uuid),value))&limit=${String(pageSize)}&startIndex=${String(startIndex)}`,
    )) as Page<BackendEncounter>;
    all.push(...page.results);
    if (!page.links?.some((link) => link.rel === 'next')) break;
  }
  // The backend cannot be asked for one visit's encounters of one type; they are picked out here.
  return all.filter((encounter) => encounter.visit?.uuid === visitUuid);
}

/** The visit's labour record as the backend holds it, or undefined when none was started. */
export async function readRecord(
  patientUuid: string,
  visitUuid: string,
  settings: Settings,
): Promise<LabourRecord | undefined> {
  const c = settings.concepts;
  const obs = (await labourEncounters(patientUuid, visitUuid, settings)).flatMap(
    (encounter) => encounter.obs ?? [],
  );
  const one = (setting: ConceptSetting) => obs.find((o) => o.concept.uuid === c[setting]);

  const diagnosed = one('activeLabourDiagnosed');
  if (diagnosed === undefined) return undefined;

  const rowOf: [SavedObservation['key'], ConceptSetting][] = [
    ['baselineFhr', 'baselineFhr'],
    ['contractionsPer10Min', 'contractionsPer10Min'],
    ['cervix', 'cervicalDilatation'],
  ];
  const observations: SavedObservation[] = [];
  for (const o of obs) {
    const row = rowOf.find(([, setting]) => c[setting] === o.concept.uuid);
    if (row === undefined || typeof o.value !== 'number') continue;
    observations.push({ id: o.uuid, key: row[0], value: o.value, at: timeOf(o.obsDatetime) });
  }
  observations.sort((a, b) => a.at - b.at);

  const activeLabourDiagnosedAt = timeOf(diagnosed.value);
  const onset = idOf(one('labourOnset')?.value);
  const membranes = idOf(one('rupturedMembranes')?.value);
  const rupturedAt = one('rupturedMembranesAt')?.value;
  const firstCervix = observations.find((o) => o.key === 'cervix');
  return {
    start: {
      activeLabourDiagnosedAt,
      dilatation: firstCervix?.value ?? Number.NaN,
      parity: Number(one('parity')?.value),
      onset: onset === c.labourOnsetInduced ? 'induced' : 'spontaneous',
      membranes:
        membranes === c.membranesRuptured
          ? 'ruptured'
          : membranes === c.membranesNotRuptured
            ? 'notRuptured'
            : 'unknown',
      ...(rupturedAt === undefined ? {} : { membranesRupturedAt: timeOf(rupturedAt) }),
      riskFactors: String(one('riskFactors')?.value ?? ''),
    },
    observations,
  };
}

interface NewObs {
  concept: string;
  value: number | string;
  at: number;
}

/** One save is one "Labour care" encounter in the visit, with one observation for each value. */
async function saveEncounter(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  observations: NewObs[],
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

/** Starting the record: the first encounter, holding the header and the first cervix value. */
export async function saveStart(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  start: StartOfRecord,
): Promise<void> {
  const c = settings.concepts;
  const at = start.activeLabourDiagnosedAt;
  const observations: NewObs[] = [
    { concept: c.activeLabourDiagnosed, value: backendTime(at), at },
    { concept: c.cervicalDilatation, value: start.dilatation, at },
    { concept: c.parity, value: start.parity, at },
    {
      concept: c.labourOnset,
      value: start.onset === 'induced' ? c.labourOnsetInduced : c.labourOnsetSpontaneous,
      at,
    },
    {
      concept: c.rupturedMembranes,
      value:
        start.membranes === 'ruptured'
          ? c.membranesRuptured
          : start.membranes === 'notRuptured'
            ? c.membranesNotRuptured
            : c.membranesUnknown,
      at,
    },
  ];
  if (start.membranes === 'ruptured' && start.membranesRupturedAt !== undefined) {
    observations.push({
      concept: c.rupturedMembranesAt,
      value: backendTime(start.membranesRupturedAt),
      at,
    });
  }
  if (start.riskFactors.trim() !== '') {
    observations.push({ concept: c.riskFactors, value: start.riskFactors.trim(), at });
  }
  await saveEncounter(patientUuid, visit, settings, observations);
}

/** One save of the entry panel. Only the values given are saved; a row left out saves nothing. */
export async function saveObservations(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  observedAt: number,
  values: { baselineFhr?: number; contractionsPer10Min?: number },
): Promise<void> {
  const c = settings.concepts;
  const observations: NewObs[] = [];
  if (values.baselineFhr !== undefined) {
    observations.push({ concept: c.baselineFhr, value: values.baselineFhr, at: observedAt });
  }
  if (values.contractionsPer10Min !== undefined) {
    observations.push({
      concept: c.contractionsPer10Min,
      value: values.contractionsPer10Min,
      at: observedAt,
    });
  }
  if (observations.length === 0) return;
  await saveEncounter(patientUuid, visit, settings, observations);
}
