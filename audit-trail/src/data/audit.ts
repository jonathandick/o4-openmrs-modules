// The module's data folder: the only place that calls the backend, and only with GET. It reads one
// patient's record (patient, encounters, observations, orders, each with its audit fields) as plain
// values. The made-up list of "All activity" comes from ./mock/events.ts, here and nowhere else.
import { callBackend } from '@o4/backend';
import type {
  AuditEvent,
  AuditInfo,
  EncounterRecord,
  ObservationRecord,
  OrderRecord,
  PatientRecord,
  PatientRef,
  UserRef,
} from '../clinical/types.ts';
import { seedEvents } from './mock/events.ts';

const REST = '/ws/rest/v1';
const enc = encodeURIComponent;
const pad = (n: number) => String(n).padStart(2, '0');

/** A moment the backend sent, on the clinic's clock (the browser's), to the second. */
function second(s: string | null | undefined): string | null {
  if (s === undefined || s === null || s === '') return null;
  // The backend writes the offset as `+0000`; Date wants `+00:00`.
  const d = new Date(s.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  if (Number.isNaN(d.getTime())) return s.slice(0, 19);
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** The module's load time on the clinic's clock. */
function loadTime(): string {
  return second(new Date().toISOString().replace('Z', '+0000')) ?? '';
}

let seeded: AuditEvent[] | undefined;
/** The made-up list of "All activity", seeded once from the module's load time. */
export function mockedEvents(): AuditEvent[] {
  seeded ??= seedEvents(loadTime());
  return seeded;
}

interface RawRef {
  uuid: string;
  display?: string;
}
interface RawAudit {
  creator?: RawRef | null;
  dateCreated?: string | null;
  changedBy?: RawRef | null;
  dateChanged?: string | null;
  voidedBy?: RawRef | null;
  dateVoided?: string | null;
  voidReason?: string | null;
}

async function allPages<T>(path: string): Promise<T[]> {
  const results: T[] = [];
  for (let start = 0; ; start += 100) {
    const page = await callBackend<{ results: T[] }>(`${path}&limit=100&startIndex=${String(start)}`);
    results.push(...page.results);
    if (page.results.length < 100) break;
  }
  return results;
}

const idOf = (p: { identifiers?: Array<{ identifier: string; preferred?: boolean }> }): string | null => {
  const ids = p.identifiers ?? [];
  return (ids.find((i) => i.preferred === true) ?? ids[0])?.identifier ?? null;
};

interface RawPatient {
  uuid: string;
  person?: { display?: string };
  identifiers?: Array<{ identifier: string; preferred?: boolean }>;
  auditInfo?: RawAudit;
}
const PATIENT_V = 'v=custom:(uuid,person:(display),identifiers:(identifier,preferred)';

export async function searchPatients(text: string): Promise<{ patients: PatientRef[]; more: boolean }> {
  const answer = await callBackend<{ results: RawPatient[]; links?: Array<{ rel: string }> }>(
    `${REST}/patient?q=${enc(text)}&limit=10&${PATIENT_V})`,
  );
  return {
    patients: answer.results.map((p) => ({ id: p.uuid, name: p.person?.display ?? '', identifier: idOf(p) })),
    more: (answer.links ?? []).some((l) => l.rel === 'next'),
  };
}

/** Collects the users the audit fields name, then reads each once. */
class Users {
  private raw = new Map<string, string>();
  private resolved = new Map<string, UserRef>();
  note(ref: RawRef | null | undefined): void {
    if (ref !== null && ref !== undefined) this.raw.set(ref.uuid, ref.display ?? ref.uuid);
  }
  async load(): Promise<void> {
    await Promise.all(
      [...this.raw].map(async ([id, display]) => {
        let user: UserRef = { id, name: display, username: display };
        try {
          const u = await callBackend<{ display?: string; person?: { display?: string } }>(
            `${REST}/user/${enc(id)}?v=custom:(uuid,display,person:(display))`,
          );
          user = { id, name: u.person?.display ?? u.display ?? display, username: u.display ?? display };
        } catch {
          // A user that cannot be read keeps the display the audit field gave, as both.
        }
        this.resolved.set(id, user);
      }),
    );
  }
  ref(ref: RawRef | null | undefined): UserRef | null {
    return ref === null || ref === undefined ? null : (this.resolved.get(ref.uuid) ?? null);
  }
}

function auditOf(a: RawAudit | undefined, users: Users): AuditInfo {
  const raw = a ?? {};
  return {
    creator: users.ref(raw.creator),
    dateCreated: second(raw.dateCreated),
    changedBy: users.ref(raw.changedBy),
    dateChanged: second(raw.dateChanged),
    voidedBy: users.ref(raw.voidedBy),
    dateVoided: second(raw.dateVoided),
    voidReason: raw.voidReason === undefined || raw.voidReason === '' ? null : raw.voidReason,
  };
}
const noteAll = (a: RawAudit | undefined, users: Users) => {
  users.note(a?.creator);
  users.note(a?.changedBy);
  users.note(a?.voidedBy);
};

interface RawEncounter {
  uuid: string;
  encounterDatetime?: string | null;
  encounterType?: { display?: string } | null;
  patient?: { uuid: string };
  auditInfo?: RawAudit;
}
interface RawObs {
  uuid: string;
  concept?: { display?: string } | null;
  value?: unknown;
  previousVersion?: { uuid: string } | null;
  auditInfo?: RawAudit;
}
interface RawOrder {
  uuid: string;
  orderNumber?: string | null;
  display?: string | null;
  encounter?: { uuid: string } | null;
  auditInfo?: RawAudit;
}

function valueText(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'object') {
    const o = v as { display?: string; name?: { display?: string } };
    return o.display ?? o.name?.display ?? null;
  }
  return String(v as string | number | boolean);
}

/** Everything the backend holds of one patient's record. Rejects when any read fails. */
export async function readPatientRecord(patientId: string): Promise<{
  patient: PatientRecord;
  encounters: EncounterRecord[];
  observations: ObservationRecord[];
  orders: OrderRecord[];
  noIdentifier: boolean;
}> {
  const users = new Users();
  const rawPatient = await callBackend<RawPatient>(`${REST}/patient/${enc(patientId)}?${PATIENT_V},auditInfo)`);
  const identifier = idOf(rawPatient);

  let rawEncounters: RawEncounter[] = [];
  if (identifier !== null) {
    const found = await allPages<RawEncounter>(
      `${REST}/encounter?q=${enc(identifier)}&includeAll=true&v=custom:(uuid,encounterDatetime,encounterType:(display),patient:(uuid),voided,auditInfo)`,
    );
    const seen = new Set<string>();
    rawEncounters = found.filter((e) => {
      if (e.patient?.uuid !== rawPatient.uuid || seen.has(e.uuid)) return false;
      seen.add(e.uuid);
      return true;
    });
  }

  const obsPerEncounter = await Promise.all(
    rawEncounters.map(async (e) => ({
      encounter: e.uuid,
      obs: await allPages<RawObs>(
        `${REST}/obs?encounter=${enc(e.uuid)}&includeAll=true&v=custom:(uuid,concept:(display),value,obsDatetime,voided,previousVersion:(uuid),auditInfo)`,
      ),
    })),
  );

  const settings = await callBackend<{ results: Array<{ uuid: string }> }>(`${REST}/caresetting?v=custom:(uuid)`);
  const rawOrders = (
    await Promise.all(
      settings.results.map((s) =>
        allPages<RawOrder>(
          `${REST}/order?patient=${enc(patientId)}&careSetting=${enc(s.uuid)}&status=any&includeAll=true&v=custom:(uuid,orderNumber,display,encounter:(uuid),voided,auditInfo)`,
        ),
      ),
    )
  ).flat();

  noteAll(rawPatient.auditInfo, users);
  for (const e of rawEncounters) noteAll(e.auditInfo, users);
  for (const group of obsPerEncounter) for (const o of group.obs) noteAll(o.auditInfo, users);
  for (const o of rawOrders) noteAll(o.auditInfo, users);
  await users.load();

  return {
    patient: {
      id: rawPatient.uuid,
      name: rawPatient.person?.display ?? '',
      identifier,
      audit: auditOf(rawPatient.auditInfo, users),
    },
    encounters: rawEncounters.map((e) => ({
      id: e.uuid,
      type: e.encounterType?.display ?? null,
      datetime: second(e.encounterDatetime),
      audit: auditOf(e.auditInfo, users),
    })),
    observations: obsPerEncounter.flatMap((g) =>
      g.obs.map((o) => ({
        id: o.uuid,
        encounterId: g.encounter,
        concept: o.concept?.display ?? null,
        value: valueText(o.value),
        previousVersionId: o.previousVersion?.uuid ?? null,
        audit: auditOf(o.auditInfo, users),
      })),
    ),
    orders: rawOrders.map((o) => ({
      id: o.uuid,
      encounterId: o.encounter?.uuid ?? null,
      number: o.orderNumber ?? null,
      description: o.display ?? null,
      audit: auditOf(o.auditInfo, users),
    })),
    noIdentifier: identifier === null,
  };
}
