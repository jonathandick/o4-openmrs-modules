// Where the checks find the module's rules and its made-up list, and the shapes they give them.
//
// The module is the folder named by AUDIT_MODULE_DIR, or this module's own folder when it is not
// set. Only what "The interface a checks session needs" of the spec names is imported:
// events.ts, filters.ts and list.ts in src/clinical/, and events.ts in src/data/mock/, and the
// names they export there. src/data/audit.ts is not loaded: it calls the backend.
//
// The shapes below are the spec's (`src/clinical/types.ts` as the spec writes it), written out here
// in one place, so that if the builder's differ, the difference is in this file and is said in
// ../README.md.
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['AUDIT_MODULE_DIR'] ?? ownModuleDir);

// The module's files are bundled by the foundation's build, so they may import each other without
// the `.ts` ending. Node's own loader does not guess endings: this hook tries `.ts`, `.tsx` and
// `/index.ts` for a relative import that is not found as written. It changes nothing else.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (!specifier.startsWith('.')) throw error;
      for (const ending of ['.ts', '.tsx', '/index.ts']) {
        try {
          return next(specifier + ending, context);
        } catch {
          // try the next ending
        }
      }
      throw error;
    }
  },
});

async function loadFile(...path: string[]): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', ...path)).href)) as Record<string, unknown>;
}

// ---- The spec's shapes (src/clinical/types.ts) ----

export type UserRef = { id: string; name: string; username: string };
export type AuditInfo = {
  creator: UserRef | null;
  dateCreated: string | null;
  changedBy: UserRef | null;
  dateChanged: string | null;
  voidedBy: UserRef | null;
  dateVoided: string | null;
  voidReason: string | null;
};
export type PatientRef = { id: string; name: string; identifier: string | null };
export type PatientRecord = PatientRef & { audit: AuditInfo };
export type EncounterRecord = { id: string; type: string | null; datetime: string | null; audit: AuditInfo };
export type ObservationRecord = {
  id: string;
  encounterId: string;
  concept: string | null;
  value: string | null;
  previousVersionId: string | null;
  audit: AuditInfo;
};
export type OrderRecord = { id: string; encounterId: string | null; number: string | null; description: string | null; audit: AuditInfo };
export type Action = 'created' | 'changed' | 'voided' | 'loggedIn' | 'loginFailed';
export type RecordKind = 'patient' | 'encounter' | 'observation' | 'order';
export type AuditEvent = {
  id: string;
  at: string;
  user: UserRef | null;
  action: Action;
  record: { kind: RecordKind; id: string; label: string } | null;
  patient: PatientRef | null;
  from: string | null;
  to: string | null;
  reason: string | null;
  foldedObservations: number;
  foldedOrders: number;
  location: string | null;
  source: 'mocked' | 'backend';
};
export type Filters = { user: string | null; patient: string; action: Action | null; from: string | null; to: string | null };
export type Page = { events: AuditEvent[]; page: number; pages: number; first: number; last: number; total: number };
export type Records = { patient: PatientRecord; encounters: EncounterRecord[]; observations: ObservationRecord[]; orders: OrderRecord[] };

// ---- events.ts ----

const events = await loadFile('clinical', 'events.ts');
export const eventsFromRecords = events['eventsFromRecords'] as (r: Records) => AuditEvent[];
export const recordLabel = events['recordLabel'] as (
  kind: RecordKind,
  record: PatientRecord | EncounterRecord | ObservationRecord | OrderRecord,
) => string;

// ---- filters.ts ----

const filters = await loadFile('clinical', 'filters.ts');
export const filterEvents = filters['filterEvents'] as (events: AuditEvent[], f: Filters) => AuditEvent[];
export const dateRangeRefusal = filters['dateRangeRefusal'] as (r: { from: string | null; to: string | null }) => null | 'toBeforeFrom';
export const usersIn = filters['usersIn'] as (events: AuditEvent[]) => UserRef[];

// ---- list.ts ----

const list = await loadFile('clinical', 'list.ts');
export const sortEvents = list['sortEvents'] as (events: AuditEvent[]) => AuditEvent[];
export const pageOf = list['pageOf'] as (events: AuditEvent[], page: number, pageSize: unknown) => Page;

// ---- The made-up list (loaded only by its own tests, so a fault there does not stop the rest) ----

export async function seedEventsOf(): Promise<(load: string) => AuditEvent[]> {
  const mock = await loadFile('data', 'mock', 'events.ts');
  return mock['seedEvents'] as (load: string) => AuditEvent[];
}

// ---- Made-up values ----

/** Made-up users. Not in any backend. */
export const users = {
  registrar: { id: 'user-registrar', name: 'Registrar Test E', username: 'registrar.test.e' },
  admin: { id: 'user-admin', name: 'Super User', username: 'admin' },
  nurse: { id: 'user-nurse', name: 'nurse Test B', username: 'nurse.test.b' },
} satisfies Record<string, UserRef>;

/** Audit fields: everything missing unless given. */
export function audit(a: Partial<AuditInfo> = {}): AuditInfo {
  return {
    creator: null,
    dateCreated: null,
    changedBy: null,
    dateChanged: null,
    voidedBy: null,
    dateVoided: null,
    voidReason: null,
    ...a,
  };
}

/** A made-up patient, created by the registrar at 09:00:00 on 19 Dec 2026, unless told. */
export function patient(a: Partial<AuditInfo> = {}, p: Partial<PatientRef> = {}): PatientRecord {
  return {
    id: p.id ?? 'pat-1',
    name: p.name ?? 'Madeup Testpatient',
    identifier: p.identifier === undefined ? 'TEST-1001' : p.identifier,
    audit: audit({ creator: users.registrar, dateCreated: '2026-12-19T09:00:00', ...a }),
  };
}

export function encounter(id: string, a: Partial<AuditInfo> = {}, e: Partial<EncounterRecord> = {}): EncounterRecord {
  return {
    id,
    type: e.type === undefined ? 'Vitals' : e.type,
    datetime: e.datetime === undefined ? '2026-12-19T09:05:00' : e.datetime,
    audit: audit({ creator: users.registrar, dateCreated: '2026-12-19T09:05:10', ...a }),
  };
}

export function observation(id: string, encounterId: string, a: Partial<AuditInfo> = {}, o: Partial<ObservationRecord> = {}): ObservationRecord {
  return {
    id,
    encounterId,
    concept: o.concept === undefined ? 'Weight (kg)' : o.concept,
    value: o.value === undefined ? '70' : o.value,
    previousVersionId: o.previousVersionId ?? null,
    audit: audit({ creator: users.registrar, dateCreated: '2026-12-19T09:05:10', ...a }),
  };
}

export function order(id: string, encounterId: string | null, a: Partial<AuditInfo> = {}, o: Partial<OrderRecord> = {}): OrderRecord {
  return {
    id,
    encounterId,
    number: o.number === undefined ? 'ORD-901' : o.number,
    description: o.description === undefined ? 'Made-up drug 10 mg' : o.description,
    audit: audit({ creator: users.registrar, dateCreated: '2026-12-19T09:05:10', ...a }),
  };
}

/** Records of one patient: none but the patient unless given. */
export function records(r: Partial<Records> = {}): Records {
  return { patient: r.patient ?? patient(), encounters: r.encounters ?? [], observations: r.observations ?? [], orders: r.orders ?? [] };
}

/** The events by id, sorted A to Z, for comparing sets. */
export const ids = (es: { id: string }[]): string[] => es.map((e) => e.id);
export const idSet = (es: { id: string }[]): string[] => ids(es).sort();
export const byId = (es: AuditEvent[], id: string): AuditEvent | undefined => es.find((e) => e.id === id);

/** A made-up event: at 10:00:00 on 19 Dec 2026, a record created by the nurse, unless told. */
let n = 0;
export function event(e: Partial<AuditEvent> = {}): AuditEvent {
  n += 1;
  return {
    id: e.id ?? `observation:obs-${String(n).padStart(3, '0')}:created`,
    at: e.at ?? '2026-12-19T10:00:00',
    user: e.user === undefined ? users.nurse : e.user,
    action: e.action ?? 'created',
    record: e.record === undefined ? { kind: 'observation', id: `obs-${String(n)}`, label: 'Weight (kg): 70' } : e.record,
    patient: e.patient === undefined ? { id: 'pat-1', name: 'Madeup Testpatient', identifier: 'TEST-1001' } : e.patient,
    from: e.from ?? null,
    to: e.to ?? null,
    reason: e.reason ?? null,
    foldedObservations: e.foldedObservations ?? 0,
    foldedOrders: e.foldedOrders ?? 0,
    location: e.location ?? null,
    source: e.source ?? 'mocked',
  };
}

/** No filter. */
export const noFilter: Filters = { user: null, patient: '', action: null, from: null, to: null };

// ---- Clinic-time arithmetic, to the second ----

const pad = (x: number): string => String(x).padStart(2, '0');
/** A clinic time `YYYY-MM-DDTHH:MM:SS` as seconds on the wall clock (no zone). */
export function secondsOf(t: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/.exec(t);
  if (!m) throw new Error(`not a YYYY-MM-DDTHH:MM:SS time: ${JSON.stringify(t)}`);
  return Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!, +m[6]!) / 1000;
}
export function timeOf(seconds: number): string {
  const d = new Date(seconds * 1000);
  return `${String(d.getUTCFullYear())}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}
/** A clinic time `minutes` before `t`. */
export const minus = (t: string, minutes: number): string => timeOf(secondsOf(t) - minutes * 60);
export const H = 60;
export const DAY = 24 * H;
