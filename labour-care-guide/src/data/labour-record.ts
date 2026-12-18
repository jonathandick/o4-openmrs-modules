// The module's data folder: the only place that calls the backend, through the foundation's one
// function. It knows the backend's shapes (visits, encounters, observations) and hands the
// screens plain observations named by the module's own row names.
//
// The backend does not list voided observations or voided encounters: a search never returns
// them. A thing marked entered in error is therefore written down first, by its id, in an
// encounter of the corrections type; reading finds those ids and asks the backend for each
// observation by its id, which it will give even once voided (docs/backend-friction.md).
import { callBackend } from '@o4/backend';
import { isBirth, type EndReason } from '../clinical/ending.ts';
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

/** One observation of one of the Guide's rows, as the backend holds it. */
export interface RecordedObs {
  uuid: string;
  /** The row's key in the alert table (`baselineFhr`, `cervix`, ...). */
  key: string;
  value: number | string;
  /** The time of observation. */
  time: number;
  voided: boolean;
  encounterUuid: string;
  /** Who recorded it: a person's name, as the backend has it. */
  recorder: string;
  /** When it was saved, for putting equal times in the order they were saved. */
  savedAt: number;
}

export interface PlanEntry {
  encounterUuid: string;
  time: number;
  assessment: string;
  plan: string;
}

export type EndedHow = Exclude<EndReason, 'startedInError'>;

/** How a record was ended: a birth or a transfer. */
export interface Ending {
  encounterUuid: string;
  reason: EndedHow;
  /** The time of birth, or the time she left. */
  time: number;
  to?: string;
  /** Every observation the ending is made of, for marking it entered in error. */
  obsUuids: string[];
  /** Marked entered in error. */
  voided: boolean;
  recorder: string;
  savedAt: number;
}

export interface LabourRecord {
  start: StartOfRecord;
  observations: RecordedObs[];
  plans: PlanEntry[];
  pushingBeganAt?: number;
  endings: Ending[];
  /** Every observation and encounter of the record still in force, for "started in error". */
  liveObsUuids: string[];
  encounterUuids: string[];
}

export interface EarlierRecord {
  record: LabourRecord;
  markedBy: string;
  markedAt: number;
  reason: string;
}

export interface ActiveVisit {
  uuid: string;
  locationUuid?: string;
}

export interface VisitState {
  record?: LabourRecord;
  /** The latest record of this visit that was marked started in error. */
  earlier?: EarlierRecord;
}

interface RawPerson {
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
  visit?: { uuid: string } | null;
  encounterProviders?: { provider?: RawPerson | null }[];
  auditInfo?: { creator?: RawPerson | null } | null;
  obs?: RawObs[];
}
interface RawVoidedObs extends RawObs {
  encounter?: RawEncounter | null;
  voidReason?: string;
  dateVoided?: string;
  voidedBy?: RawPerson | null;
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
/** A coded answer is an object with an id; anything else is the value itself. */
const plain = (value: unknown): number | string =>
  typeof value === 'object' && value !== null ? (idOf(value) ?? '') : (value as number | string);

/** The concept of each of the Guide's rows, by the row's key. */
const rowConcept = (key: string): ConceptSetting =>
  key === 'cervix' ? 'cervicalDilatation' : (key as ConceptSetting);

/** The rows of the Guide, by key. */
const ROW_KEYS = [
  'companion',
  'painRelief',
  'oralFluid',
  'posture',
  'baselineFhr',
  'fhrDeceleration',
  'amnioticFluid',
  'fetalPosition',
  'caput',
  'moulding',
  'pulse',
  'systolicBp',
  'diastolicBp',
  'temperature',
  'urineProtein',
  'urineAcetone',
  'contractionsPer10Min',
  'contractionDuration',
  'cervix',
  'descent',
] as const;

/** The patient's active visit, or undefined when she has none. */
export async function activeVisit(patientUuid: string): Promise<ActiveVisit | undefined> {
  const found = (await callBackend(
    `/ws/rest/v1/visit?patient=${encodeURIComponent(patientUuid)}&includeInactive=false&v=custom:(uuid,startDatetime,location:(uuid))`,
  )) as Page<{ uuid: string; location?: { uuid: string } | null }>;
  const visit = found.results[0];
  if (visit === undefined) return undefined;
  return { uuid: visit.uuid, locationUuid: visit.location?.uuid };
}

const ENCOUNTER_REP =
  'custom:(uuid,voided,encounterDatetime,visit:(uuid),encounterProviders:(provider:(person:(display))),auditInfo:(creator:(person:(display))),obs:(uuid,voided,obsDatetime,concept:(uuid),value))';

/** Every encounter of a type for the patient, in the visit, with its observations. */
async function visitEncounters(
  patientUuid: string,
  visitUuid: string,
  typeUuid: string,
): Promise<RawEncounter[]> {
  const all: RawEncounter[] = [];
  const pageSize = 50;
  for (let startIndex = 0; ; startIndex += pageSize) {
    const page = (await callBackend(
      `/ws/rest/v1/encounter?patient=${encodeURIComponent(patientUuid)}&encounterType=${encodeURIComponent(typeUuid)}&v=${ENCOUNTER_REP}&limit=${String(pageSize)}&startIndex=${String(startIndex)}`,
    )) as Page<RawEncounter>;
    all.push(...page.results);
    if (!page.links?.some((link) => link.rel === 'next')) break;
  }
  // The backend cannot be asked for one visit's encounters of one type; they are picked out here.
  return all.filter((encounter) => encounter.visit?.uuid === visitUuid);
}

const recorderOf = (e: RawEncounter): string =>
  e.encounterProviders?.[0]?.provider?.person?.display ??
  e.auditInfo?.creator?.person?.display ??
  '';

/** An observation already marked entered in error, found again from the corrections list. */
async function voidedObservation(uuid: string): Promise<RawVoidedObs | undefined> {
  try {
    return (await callBackend(
      `/ws/rest/v1/obs/${encodeURIComponent(uuid)}?v=custom:(uuid,voided,obsDatetime,concept:(uuid),value,encounter:(uuid,voided,encounterDatetime,encounterProviders:(provider:(person:(display))),auditInfo:(creator:(person:(display)))),voidReason,dateVoided,voidedBy:(person:(display)))`,
    )) as RawVoidedObs;
  } catch {
    return undefined;
  }
}

interface Flat {
  obs: RawObs;
  setting: ConceptSetting | undefined;
  voided: boolean;
  encounterUuid: string;
  recorder: string;
  savedAt: number;
}

const ENDING_SETTINGS: readonly ConceptSetting[] = [
  'labourRecordEnded',
  'birthRecorded',
  'transferredAt',
  'transferredTo',
];

/** Builds one record from the observations that belong to it. */
function assemble(flat: Flat[], settings: Settings, allowVoidedStart: boolean): LabourRecord | undefined {
  const c = settings.concepts;
  const of = (setting: ConceptSetting) => flat.filter((f) => f.setting === setting);
  const starts = of('activeLabourDiagnosed').filter((f) => allowVoidedStart || !f.voided);
  const startObs = starts[starts.length - 1];
  if (startObs === undefined) return undefined;
  const inStart = (setting: ConceptSetting) =>
    flat.find((f) => f.setting === setting && f.encounterUuid === startObs.encounterUuid);
  const onset = idOf(inStart('labourOnset')?.obs.value);
  const membranes = idOf(inStart('rupturedMembranes')?.obs.value);
  const rupturedAt = inStart('rupturedMembranesAt')?.obs.value;

  const observations: RecordedObs[] = [];
  for (const key of ROW_KEYS) {
    for (const f of of(rowConcept(key))) {
      const value = plain(f.obs.value);
      if (value === '') continue;
      observations.push({
        uuid: f.obs.uuid,
        key,
        value,
        time: timeOf(f.obs.obsDatetime),
        voided: f.voided,
        encounterUuid: f.encounterUuid,
        recorder: f.recorder,
        savedAt: f.savedAt,
      });
    }
  }
  observations.sort((a, b) => a.savedAt - b.savedAt);

  const dilatation = observations.find(
    (o) => o.key === 'cervix' && o.encounterUuid === startObs.encounterUuid,
  );

  const textIn = (setting: ConceptSetting, encounterUuid: string) =>
    String(
      plain(flat.find((g) => g.setting === setting && g.encounterUuid === encounterUuid)?.obs.value ?? ''),
    );
  const plans: PlanEntry[] = [];
  for (const f of flat) {
    if (f.voided || (f.setting !== 'assessment' && f.setting !== 'plan')) continue;
    if (plans.some((p) => p.encounterUuid === f.encounterUuid)) continue;
    plans.push({
      encounterUuid: f.encounterUuid,
      time: timeOf(f.obs.obsDatetime),
      assessment: textIn('assessment', f.encounterUuid),
      plan: textIn('plan', f.encounterUuid),
    });
  }

  const pushing = of('pushingBegan').find((f) => !f.voided);

  const answers: [string, EndedHow][] = [
    [c.recordEndedSpontaneousVaginalBirth, 'spontaneousVaginalBirth'],
    [c.recordEndedAssistedVaginalBirth, 'assistedVaginalBirth'],
    [c.recordEndedCaesareanBirth, 'caesareanBirth'],
    [c.recordEndedTransferred, 'transferred'],
  ];
  const endings: Ending[] = [];
  for (const f of of('labourRecordEnded')) {
    const reason = answers.find(([uuid]) => uuid === idOf(f.obs.value))?.[1];
    if (reason === undefined) continue;
    const same = flat.filter((g) => g.encounterUuid === f.encounterUuid);
    const pick = (setting: ConceptSetting) => same.find((g) => g.setting === setting);
    const timeObs = pick(isBirth(reason) ? 'birthRecorded' : 'transferredAt');
    const to = pick('transferredTo');
    endings.push({
      encounterUuid: f.encounterUuid,
      reason,
      time: timeOf(timeObs?.obs.value ?? f.obs.obsDatetime),
      ...(to === undefined ? {} : { to: String(plain(to.obs.value)) }),
      obsUuids: same
        .filter((g) => g.setting !== undefined && ENDING_SETTINGS.includes(g.setting))
        .map((g) => g.obs.uuid),
      voided: f.voided,
      recorder: f.recorder,
      savedAt: f.savedAt,
    });
  }
  endings.sort((a, b) => a.savedAt - b.savedAt);

  return {
    start: {
      activeLabourDiagnosedAt: timeOf(startObs.obs.value),
      dilatation: typeof dilatation?.value === 'number' ? dilatation.value : Number.NaN,
      parity: Number(plain(inStart('parity')?.obs.value ?? Number.NaN)),
      onset: onset === c.labourOnsetInduced ? 'induced' : 'spontaneous',
      membranes:
        membranes === c.membranesRuptured
          ? 'ruptured'
          : membranes === c.membranesNotRuptured
            ? 'notRuptured'
            : 'unknown',
      ...(rupturedAt === undefined ? {} : { membranesRupturedAt: timeOf(rupturedAt) }),
      riskFactors: String(plain(inStart('riskFactors')?.obs.value ?? '')),
    },
    observations,
    plans,
    ...(pushing === undefined ? {} : { pushingBeganAt: timeOf(pushing.obs.value) }),
    endings,
    liveObsUuids: flat.filter((f) => !f.voided).map((f) => f.obs.uuid),
    encounterUuids: [...new Set(flat.filter((f) => !f.voided).map((f) => f.encounterUuid))],
  };
}

/** The visit's labour record, and the latest earlier one marked started in error. */
export async function readState(
  patientUuid: string,
  visitUuid: string,
  settings: Settings,
): Promise<VisitState> {
  const settingOf = new Map<string, ConceptSetting>(
    (Object.entries(settings.concepts) as [ConceptSetting, string][]).map(([name, uuid]) => [uuid, name]),
  );
  const flatten = (e: RawEncounter, o: RawObs, voided: boolean): Flat => ({
    obs: o,
    setting: settingOf.get(o.concept.uuid),
    voided,
    encounterUuid: e.uuid,
    recorder: recorderOf(e),
    savedAt: timeOf(e.encounterDatetime),
  });

  const [encounters, corrections] = await Promise.all([
    visitEncounters(patientUuid, visitUuid, settings.encounterTypeUuid),
    visitEncounters(patientUuid, visitUuid, settings.correctionsEncounterTypeUuid),
  ]);
  const live: Flat[] = encounters.flatMap((e) =>
    (e.obs ?? []).map((o) => flatten(e, o, o.voided === true)),
  );
  const liveEncounters = new Set(encounters.map((e) => e.uuid));
  const liveObsIds = new Set(live.map((f) => f.obs.uuid));

  // The ids written down as entered in error, found again one by one.
  const listed = corrections
    .flatMap((e) => e.obs ?? [])
    .filter((o) => o.concept.uuid === settings.concepts.voidedObservation)
    .map((o) => String(o.value))
    .filter((id, index, ids) => ids.indexOf(id) === index && !liveObsIds.has(id));
  const found: RawVoidedObs[] = [];
  for (let i = 0; i < listed.length; i += 10) {
    const chunk = await Promise.all(listed.slice(i, i + 10).map((id) => voidedObservation(id)));
    for (const obs of chunk) if (obs?.voided === true && obs.encounter) found.push(obs);
  }

  const voidedFlat = (obs: RawVoidedObs): Flat => flatten(obs.encounter as RawEncounter, obs, true);
  const inLive = found.filter((o) => liveEncounters.has(o.encounter?.uuid ?? ''));
  const inVoided = found.filter((o) => o.encounter?.voided === true);

  const record = assemble([...live, ...inLive.map(voidedFlat)], settings, false);

  // Earlier records: observations of voided encounters, cut into records at each start.
  const items = inVoided.map((raw) => ({ raw, flat: voidedFlat(raw) }));
  items.sort((a, b) => a.flat.savedAt - b.flat.savedAt);
  const segments: (typeof items)[] = [];
  for (const item of items) {
    const last = segments[segments.length - 1];
    const startsHere = item.flat.setting === 'activeLabourDiagnosed';
    const lastHasStart = last?.some(
      (x) => x.flat.setting === 'activeLabourDiagnosed' && x.flat.encounterUuid !== item.flat.encounterUuid,
    );
    if (last === undefined || (startsHere && lastHasStart === true)) segments.push([item]);
    else last.push(item);
  }
  let earlier: EarlierRecord | undefined;
  const lastSegment = segments[segments.length - 1];
  if (lastSegment !== undefined) {
    const assembled = assemble(
      lastSegment.map((x) => x.flat),
      settings,
      true,
    );
    if (assembled !== undefined) {
      const marked = lastSegment
        .map((x) => x.raw)
        .sort((a, b) => timeOf(b.dateVoided) - timeOf(a.dateVoided))[0];
      earlier = {
        record: assembled,
        markedBy: marked?.voidedBy?.person?.display ?? '',
        markedAt: timeOf(marked?.dateVoided),
        reason: marked?.voidReason ?? '',
      };
    }
  }
  return { ...(record === undefined ? {} : { record }), ...(earlier === undefined ? {} : { earlier }) };
}

interface NewObs {
  concept: string;
  value: number | string;
  at: number;
}

/** One save is one encounter of a type in the visit, with one observation for each value. */
async function saveEncounter(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  encounterType: string,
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
      encounterType,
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

const saveLabour = (
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  observations: NewObs[],
) => saveEncounter(patientUuid, visit, settings, settings.encounterTypeUuid, observations);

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
  await saveLabour(patientUuid, visit, settings, observations);
}

/** One save of the entry panel. Only the values given are saved; a row left out saves nothing. */
export async function saveObservations(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  observedAt: number,
  values: Readonly<Record<string, number | string>>,
): Promise<void> {
  const observations: NewObs[] = Object.entries(values).map(([key, value]) => ({
    concept: settings.concepts[rowConcept(key)],
    value,
    at: observedAt,
  }));
  if (observations.length === 0) return;
  await saveLabour(patientUuid, visit, settings, observations);
}

/** An assessment and plan: two text observations in one encounter. */
export async function savePlan(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  at: number,
  assessment: string,
  plan: string,
): Promise<void> {
  const c = settings.concepts;
  const observations: NewObs[] = [];
  if (assessment.trim() !== '') {
    observations.push({ concept: c.assessment, value: assessment.trim(), at });
  }
  if (plan.trim() !== '') observations.push({ concept: c.plan, value: plan.trim(), at });
  if (observations.length === 0) return;
  await saveLabour(patientUuid, visit, settings, observations);
}

/** "Pushing began": an observation holding a date and time. */
export async function savePushing(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  at: number,
): Promise<void> {
  await saveLabour(patientUuid, visit, settings, [
    { concept: settings.concepts.pushingBegan, value: backendTime(at), at },
  ]);
}

/**
 * Ending the record with a birth or a transfer: one encounter holding how it ended and, for a
 * birth, the time of birth; for a transfer, the time she left and where to, if typed.
 */
export async function saveEnding(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  reason: EndedHow,
  endedAt: number,
  to: string,
): Promise<void> {
  const c = settings.concepts;
  const answer = {
    spontaneousVaginalBirth: c.recordEndedSpontaneousVaginalBirth,
    assistedVaginalBirth: c.recordEndedAssistedVaginalBirth,
    caesareanBirth: c.recordEndedCaesareanBirth,
    transferred: c.recordEndedTransferred,
  }[reason];
  const observations: NewObs[] = [{ concept: c.labourRecordEnded, value: answer, at: endedAt }];
  if (isBirth(reason)) {
    observations.push({ concept: c.birthRecorded, value: backendTime(endedAt), at: endedAt });
  } else {
    observations.push({ concept: c.transferredAt, value: backendTime(endedAt), at: endedAt });
    if (to.trim() !== '') {
      observations.push({ concept: c.transferredTo, value: to.trim(), at: endedAt });
    }
  }
  await saveLabour(patientUuid, visit, settings, observations);
}

/** Lists what is about to be voided, so that it can be found again. */
async function writeDown(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  uuids: readonly string[],
): Promise<void> {
  if (uuids.length === 0) return;
  const at = Date.now();
  await saveEncounter(
    patientUuid,
    visit,
    settings,
    settings.correctionsEncounterTypeUuid,
    uuids.map((uuid) => ({ concept: settings.concepts.voidedObservation, value: uuid, at })),
  );
}

async function inChunks<T>(items: readonly T[], each: (item: T) => Promise<unknown>): Promise<void> {
  for (let i = 0; i < items.length; i += 10) {
    await Promise.all(items.slice(i, i + 10).map(each));
  }
}

/** "Entered in error": voids these observations with the reason, after writing them down. */
export async function voidObservations(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  uuids: readonly string[],
  reason: string,
): Promise<void> {
  await writeDown(patientUuid, visit, settings, uuids);
  await inChunks(uuids, (uuid) =>
    callBackend(`/ws/rest/v1/obs/${encodeURIComponent(uuid)}?reason=${encodeURIComponent(reason)}`, {
      method: 'DELETE',
    }),
  );
}

/** "Started in error": every observation and encounter of the record is voided with the reason. */
export async function voidRecord(
  patientUuid: string,
  visit: ActiveVisit,
  settings: Settings,
  record: LabourRecord,
  reason: string,
): Promise<void> {
  await voidObservations(patientUuid, visit, settings, record.liveObsUuids, reason);
  await inChunks(record.encounterUuids, (uuid) =>
    callBackend(
      `/ws/rest/v1/encounter/${encodeURIComponent(uuid)}?reason=${encodeURIComponent(reason)}`,
      { method: 'DELETE' },
    ),
  );
}
