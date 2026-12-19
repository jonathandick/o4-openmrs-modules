// The mortuary record, mocked. In this version it calls no backend: every body comes from a made-up list kept in
// the tab's `sessionStorage` (`./mock/`), and every change is kept there until the tab is closed or the list is
// reset. The functions have the shape of the calls that would replace the mock (spec, "What production would
// need"), so the screens do not change when it goes. Only this file reads the mock.
import { admissionRefusals } from '../clinical/admission.ts';
import { DEFAULT_SETTINGS, type MortuarySettings } from '../clinical/defaults.ts';
import { ageInYears } from '../clinical/identity.ts';
import { releaseRefusals } from '../clinical/release.ts';
import { nextStatus, ruleFor } from '../clinical/status.ts';
import { formatLocal } from '../clinical/time.ts';
import type { AdmissionCandidate, Body, Death, Patient, Refusal, ReleaseCandidate } from '../clinical/types.ts';
import { seedBodies } from './mock/bodies.ts';

export type { Body } from '../clinical/types.ts';

export const STORAGE_KEY = 'o4-morgue-mock';

export interface Options {
  by: string;
  now: string;
  settings?: Partial<MortuarySettings>;
}

function named(name: string, message: string, extra: object = {}): Error {
  return Object.assign(new Error(message), { name }, extra);
}

const refusedText = (refusals: Refusal[]) => refusals.map((r) => `${r.field} ${r.reason}`).join(', ');
const notFound = (id: string) => named('NotFound', `There is no body ${id}.`);
const transition = (message: string, rule: string | undefined) => named('TransitionRefused', message, { rule });

interface Stored {
  load: string;
  bodies: Body[];
}

let memory: Stored | undefined;

function storage(): Storage | undefined {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
}

function write(stored: Stored): Stored {
  const area = storage();
  if (area) {
    try {
      area.setItem(STORAGE_KEY, JSON.stringify(stored));
      memory = undefined;
      return stored;
    } catch {
      // Keep it in memory when the tab refuses storage.
    }
  }
  memory = stored;
  return stored;
}

function read(): Stored {
  const area = storage();
  if (area) {
    try {
      const text = area.getItem(STORAGE_KEY);
      if (text) return JSON.parse(text) as Stored;
    } catch {
      // Fall through to a fresh list.
    }
  }
  if (memory) return memory;
  const load = formatLocal(new Date());
  return write({ load, bodies: seedBodies(load) });
}

const settingsOf = (options: { settings?: Partial<MortuarySettings> }): MortuarySettings => ({ ...DEFAULT_SETTINGS, ...options.settings });
const text = (s: string | null | undefined) => (s ?? '').trim();
const orNull = (s: string | null | undefined) => (text(s) === '' ? null : text(s));
const byNumber = (bodies: Body[]) => [...bodies].sort((a, b) => a.number - b.number);

function replace(stored: Stored, next: Body): Body {
  write({ ...stored, bodies: stored.bodies.map((b) => (b.id === next.id ? next : b)) });
  return next;
}

function admitted(body: Body, candidate: AdmissionCandidate): Body {
  return {
    ...body,
    compartmentId: candidate.compartmentId,
    admittedAt: candidate.admittedAt,
    tagNumber: text(candidate.tagNumber),
    placeOfDeathId: candidate.placeOfDeathId,
    policeCase: candidate.policeCase,
    policeReference: candidate.policeCase ? orNull(candidate.policeReference) : null,
    admissionNote: orNull(candidate.note),
  };
}

/** Every body, in number order. */
export async function listBodies(): Promise<Body[]> {
  return byNumber(read().bodies);
}

/** The body whose deceased has this uuid, or null. */
export async function bodyOfPatient(patientUuid: string): Promise<Body | null> {
  return read().bodies.find((b) => b.deceased.uuid === patientUuid) ?? null;
}

/** M1; rejects `NotFound`, `TransitionRefused` (M4, M5) or `AdmissionRefused` (A2). */
export async function admit(id: string, candidate: AdmissionCandidate, options: Options): Promise<Body> {
  const stored = read();
  const body = stored.bodies.find((b) => b.id === id);
  if (!body) throw notFound(id);
  if (nextStatus(body.status, 'admit') === null) {
    throw transition(`The body ${id} is ${body.status}; it cannot be admitted.`, ruleFor(body.status, 'admit'));
  }
  const refusals = admissionRefusals(candidate, { body: { id, deathAt: body.deathAt }, bodies: stored.bodies, compartments: settingsOf(options).compartments, now: options.now });
  if (refusals.length > 0) throw named('AdmissionRefused', `The admission is refused: ${refusedText(refusals)}.`, { refusals });
  return replace(stored, { ...admitted(body, candidate), status: 'admitted', admittedBy: options.by });
}

/** C4, K11: a new body, admitted at once; rejects `TransitionRefused` (D1, D2) or `AdmissionRefused`. */
export async function admitFromChart(patient: Patient, death: Death, candidate: AdmissionCandidate, options: Options): Promise<Body> {
  const stored = read();
  if (!death.dead) throw transition('The patient is not recorded as deceased.', 'D1');
  if (stored.bodies.some((b) => b.deceased.uuid === patient.uuid)) throw transition('The patient already has a mortuary record.', 'D2');
  const refusals = admissionRefusals(candidate, { body: { id: null, deathAt: death.deathAt }, bodies: stored.bodies, compartments: settingsOf(options).compartments, now: options.now });
  if (refusals.length > 0) throw named('AdmissionRefused', `The admission is refused: ${refusedText(refusals)}.`, { refusals });
  const number = stored.bodies.reduce((max, b) => Math.max(max, b.number), 0) + 1;
  const blank: Body = {
    id: `MB-${String(number).padStart(2, '0')}`,
    number,
    deceased: {
      key: patient.uuid,
      uuid: patient.uuid,
      name: patient.name,
      identifier: patient.identifier,
      sex: patient.sex,
      age: ageInYears(patient.birthDate, (death.deathAt ?? options.now).slice(0, 10)),
    },
    deathAt: death.deathAt,
    cause: death.cause,
    placeOfDeathId: null,
    notifiedAt: candidate.admittedAt as string,
    notifiedBy: options.by,
    status: 'admitted',
    admittedAt: null,
    admittedBy: options.by,
    compartmentId: null,
    tagNumber: null,
    policeCase: false,
    policeReference: null,
    admissionNote: null,
    releasedAt: null,
    releasedBy: null,
    collector: null,
    permitNumber: null,
    policeCleared: null,
    releaseNote: null,
  };
  const body = admitted(blank, candidate);
  write({ ...stored, bodies: [...stored.bodies, body] });
  return body;
}

/** M2; rejects `NotFound`, `TransitionRefused` (M3, M5) or `ReleaseRefused` (R1). */
export async function release(id: string, candidate: ReleaseCandidate, options: Options): Promise<Body> {
  const stored = read();
  const body = stored.bodies.find((b) => b.id === id);
  if (!body) throw notFound(id);
  if (nextStatus(body.status, 'release') === null) {
    throw transition(`The body ${id} is ${body.status}; it cannot be released.`, ruleFor(body.status, 'release'));
  }
  const settings = settingsOf(options);
  const refusals = releaseRefusals(candidate, {
    body: { admittedAt: body.admittedAt as string, policeCase: body.policeCase },
    otherRelationship: settings.otherRelationship,
    requireBurialPermit: settings.requireBurialPermit,
    now: options.now,
  });
  if (refusals.length > 0) throw named('ReleaseRefused', `The release is refused: ${refusedText(refusals)}.`, { refusals });
  return replace(stored, {
    ...body,
    status: 'released',
    releasedAt: candidate.releasedAt,
    releasedBy: options.by,
    collector: {
      name: text(candidate.collectorName),
      relationshipId: candidate.relationshipId as string,
      relationshipOther: orNull(candidate.relationshipOther),
      idNumber: text(candidate.idNumber),
      phone: text(candidate.phone),
    },
    permitNumber: orNull(candidate.permitNumber),
    policeCleared: body.policeCase ? candidate.policeCleared : null,
    releaseNote: orNull(candidate.note),
  });
}

/** The starting list again, dated from `load` (default: the clock's now). */
export async function resetMock(load?: string): Promise<void> {
  const at = load ?? formatLocal(new Date());
  write({ load: at, bodies: seedBodies(at) });
}
