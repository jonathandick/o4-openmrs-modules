// The module's data folder: the only place that calls the backend, through the foundation's one
// function. It knows the backend's shapes (programme enrolments, observations, orders,
// appointments) and hands the screens plain values under the module's own names. Observations and
// orders are read only; the only writes are an enrolment and its discontinuation.
import { callBackend } from '@o4/backend';
import type { Enrolment } from '../clinical/enrolment.ts';
import type { ActiveOrder } from '../clinical/regimen.ts';
import type { Settings } from '../settings.ts';

const REST = '/ws/rest/v1';
const enc = encodeURIComponent;

/** A value that was observed on a date (the day of the observation, `YYYY-MM-DD`). */
export interface Observed<T> {
  value: T;
  /** The day it was observed, `YYYY-MM-DD`. */
  date: string;
  units?: string;
}

/** A viral load result as the backend holds it, with how to show it. */
export interface RawViralLoad {
  /** `YYYY-MM-DDTHH:MM` */
  at: string;
  kind: 'numeric' | 'coded';
  /** A number, or the coded answer's concept id. */
  value: number | string;
  /** What is shown: a number with its units is made by the screen; a coded answer's name. */
  display: string;
  units?: string;
}

export interface Appointment {
  /** `YYYY-MM-DD` */
  date: string;
  /** `HH:MM`, when the booking has a time. */
  time?: string;
  service: string;
}

export interface PanelData {
  enrolments: Enrolment[];
  diagnosisDate?: Observed<string>;
  artStartDate?: Observed<string>;
  whoStage?: Observed<string>;
  cd4?: Observed<number>;
  viralLoads: RawViralLoad[];
  activeOrders: ActiveOrder[];
  arvConceptIds: string[];
  appointment?: Appointment;
  /** The earliest return visit date recorded on a form that is today or later. */
  returnVisitDate?: Observed<string>;
}

interface Page<T> {
  results: T[];
}
interface RawObs {
  uuid: string;
  obsDatetime: string;
  value: unknown;
  concept?: { uuid: string; units?: string | null };
}

const day = (s: string) => s.slice(0, 10);
const minute = (s: string) => s.slice(0, 16);

const OBS_REP = 'custom:(uuid,obsDatetime,value:(uuid,display),concept:(uuid,units))';

async function obs(patientUuid: string, concept: string, limit?: number): Promise<RawObs[]> {
  const page = await callBackend<Page<RawObs>>(
    `${REST}/obs?patient=${enc(patientUuid)}&concept=${enc(concept)}&v=${OBS_REP}${limit ? `&limit=${String(limit)}` : '&limit=100'}`,
  );
  // Newest first, whatever order the backend used.
  return [...page.results].sort((a, b) => b.obsDatetime.localeCompare(a.obsDatetime));
}

const isRef = (v: unknown): v is { uuid: string; display: string } =>
  typeof v === 'object' && v !== null && 'uuid' in v && 'display' in v;

async function conceptUnits(concept: string): Promise<string | undefined> {
  const c = await callBackend<{ units?: string | null }>(`${REST}/concept/${enc(concept)}?v=custom:(units)`);
  return c.units ?? undefined;
}

async function latestDate(patientUuid: string, concept: string): Promise<Observed<string> | undefined> {
  const [o] = await obs(patientUuid, concept, 1);
  if (o === undefined || typeof o.value !== 'string') return undefined;
  return { value: day(o.value), date: day(o.obsDatetime) };
}

async function readEnrolments(patientUuid: string, programUuid: string): Promise<Enrolment[]> {
  const page = await callBackend<
    Page<{
      uuid: string;
      program?: { uuid: string; name?: string; display?: string };
      dateEnrolled: string;
      dateCompleted?: string | null;
      outcome?: { uuid: string; display: string } | null;
    }>
  >(
    `${REST}/programenrollment?patient=${enc(patientUuid)}&v=custom:(uuid,program:(uuid,name),dateEnrolled,dateCompleted,outcome:(uuid,display))`,
  );
  return page.results
    .filter((e) => e.program?.uuid === programUuid)
    .map((e) => ({
      id: e.uuid,
      enrolled: day(e.dateEnrolled),
      completed: e.dateCompleted ? day(e.dateCompleted) : '',
      reasonId: e.outcome?.uuid ?? '',
      reasonName: e.outcome?.display ?? '',
      programName: e.program?.name ?? '',
    }))
    .sort((a, b) => b.enrolled.localeCompare(a.enrolled));
}

async function readViralLoads(patientUuid: string, settings: Settings): Promise<RawViralLoad[]> {
  const [numeric, coded, units] = await Promise.all([
    obs(patientUuid, settings.concepts.viralLoad),
    obs(patientUuid, settings.concepts.viralLoadQualitative),
    conceptUnits(settings.concepts.viralLoad),
  ]);
  const out: RawViralLoad[] = [];
  for (const o of numeric) {
    if (typeof o.value !== 'number') continue;
    out.push({ at: minute(o.obsDatetime), kind: 'numeric', value: o.value, display: String(o.value), units });
  }
  for (const o of coded) {
    if (!isRef(o.value)) continue;
    out.push({ at: minute(o.obsDatetime), kind: 'coded', value: o.value.uuid, display: o.value.display });
  }
  return out;
}

async function readOrders(patientUuid: string): Promise<ActiveOrder[]> {
  const page = await callBackend<
    Page<{ concept?: { uuid: string; display: string }; dateActivated: string; action?: string }>
  >(
    `${REST}/order?patient=${enc(patientUuid)}&t=drugorder&status=ACTIVE&v=custom:(uuid,concept:(uuid,display),dateActivated,action)&limit=100`,
  );
  return page.results
    .filter((o) => o.concept !== undefined && o.action !== 'DISCONTINUE')
    .map((o) => ({
      conceptId: o.concept?.uuid ?? '',
      conceptName: o.concept?.display ?? '',
      dateActivated: day(o.dateActivated),
    }));
}

async function readArvSet(concept: string): Promise<string[]> {
  const c = await callBackend<{ setMembers?: { uuid: string }[] }>(
    `${REST}/concept/${enc(concept)}?v=custom:(setMembers:(uuid))`,
  );
  return (c.setMembers ?? []).map((m) => m.uuid);
}

/** The earliest booked appointment from today on; cancelled and missed ones left out. */
async function readAppointment(patientUuid: string, today: string, services: string[]): Promise<Appointment | undefined> {
  let found: {
    startDateTime: number | string;
    status?: string;
    service?: { name?: string; uuid?: string; appointmentServiceId?: number };
  }[];
  try {
    found = await callBackend(`/ws/rest/v1/appointments/search`, {
      method: 'POST',
      body: { patientUuid, startDate: `${today}T00:00:00.000+0000` },
    });
  } catch (error) {
    // A site without the appointments module has no such address: no appointments, not a failure.
    if ((error as { response?: { status?: number } }).response?.status === 404) return undefined;
    throw error;
  }
  const dates = found
    .filter((a) => a.status !== 'Cancelled' && a.status !== 'Missed')
    .filter((a) => services.length === 0 || services.includes(a.service?.uuid ?? '') || services.includes(String(a.service?.appointmentServiceId ?? '')))
    .map((a) => ({ date: isoDay(a.startDateTime), service: a.service?.name ?? '', at: Number(new Date(a.startDateTime).getTime()) }))
    .filter((a) => a.date >= today)
    .sort((a, b) => a.at - b.at);
  const first = dates[0];
  if (first === undefined) return undefined;
  const d = new Date(first.at);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: first.date, time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, service: first.service };
}

function isoDay(value: number | string): string {
  return typeof value === 'string' ? day(value) : new Date(value).toISOString().slice(0, 10);
}

/** Everything the page shows, read fresh. `today` is the clinic's calendar day, `YYYY-MM-DD`. */
export async function readPanel(patientUuid: string, settings: Settings, today: string): Promise<PanelData> {
  const c = settings.concepts;
  const [enrolments, diagnosisDate, artStartDate, who, cd4, viralLoads, activeOrders, arvConceptIds, appointment, returns] =
    await Promise.all([
      readEnrolments(patientUuid, settings.programUuid),
      latestDate(patientUuid, c.hivDiagnosisDate),
      latestDate(patientUuid, c.artStartDate),
      obs(patientUuid, c.whoStage, 1),
      obs(patientUuid, c.cd4Count, 1),
      readViralLoads(patientUuid, settings),
      readOrders(patientUuid),
      readArvSet(c.antiretroviralDrugs),
      readAppointment(patientUuid, today, settings.appointmentServices),
      obs(patientUuid, c.returnVisitDate),
    ]);
  const w = who[0];
  const cd = cd4[0];
  const upcoming = returns
    .filter((o) => typeof o.value === 'string' && day(o.value) >= today)
    .sort((a, b) => String(a.value).localeCompare(String(b.value)))[0];
  return {
    enrolments,
    diagnosisDate,
    artStartDate,
    whoStage: w !== undefined && isRef(w.value) ? { value: w.value.display, date: day(w.obsDatetime) } : undefined,
    cd4:
      cd !== undefined && typeof cd.value === 'number'
        ? { value: cd.value, date: day(cd.obsDatetime), units: cd.concept?.units ?? undefined }
        : undefined,
    viralLoads,
    activeOrders,
    arvConceptIds,
    appointment,
    returnVisitDate:
      upcoming === undefined ? undefined : { value: day(String(upcoming.value)), date: day(upcoming.obsDatetime) },
  };
}

export interface Location {
  uuid: string;
  name: string;
}

export async function readLocations(): Promise<Location[]> {
  const page = await callBackend<Page<{ uuid: string; display: string }>>(
    `${REST}/location?v=custom:(uuid,display)&limit=100`,
  );
  return page.results.map((l) => ({ uuid: l.uuid, name: l.display }));
}

/** The concept names of the discontinuation reasons the site lists, in the site's order. */
export async function readReasons(ids: string[]): Promise<{ uuid: string; name: string }[]> {
  return Promise.all(
    ids.map(async (id) => {
      const c = await callBackend<{ uuid: string; display: string }>(`${REST}/concept/${enc(id)}?v=custom:(uuid,display)`);
      return { uuid: c.uuid, name: c.display };
    }),
  );
}

export async function programName(programUuid: string): Promise<string> {
  const p = await callBackend<{ name?: string; display?: string }>(`${REST}/program/${enc(programUuid)}?v=custom:(name)`);
  return p.name ?? '';
}

/** The patient's birth date, `YYYY-MM-DD`, when the chart did not hand it over. */
export async function readBirthDate(patientUuid: string): Promise<string | undefined> {
  const p = await callBackend<{ person?: { birthdate?: string | null } }>(
    `${REST}/patient/${enc(patientUuid)}?v=custom:(person:(birthdate))`,
  );
  return p.person?.birthdate ? day(p.person.birthdate) : undefined;
}

/** Enrols the patient. The date is sent at the start of the clinic's day. */
export async function enrol(input: { patientUuid: string; programUuid: string; date: string; locationUuid: string }) {
  await callBackend(`${REST}/programenrollment`, {
    method: 'POST',
    body: {
      patient: input.patientUuid,
      program: input.programUuid,
      dateEnrolled: `${input.date}T00:00:00.000+0000`,
      location: input.locationUuid,
    },
  });
}

/** Discontinues an enrolment: sets its end date and, if one was chosen, its outcome. */
export async function discontinue(input: { enrolmentId: string; date: string; reasonId?: string }) {
  await callBackend(`${REST}/programenrollment/${enc(input.enrolmentId)}`, {
    method: 'POST',
    body: {
      dateCompleted: `${input.date}T00:00:00.000+0000`,
      ...(input.reasonId ? { outcome: input.reasonId } : {}),
    },
  });
}
