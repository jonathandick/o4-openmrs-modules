// The made-up list of the "All activity" tab (spec, "The mocked list"). Nothing here is read from
// the backend; every user and patient is made up. Times are the load time minus an offset.
import { recordLabel } from '../../clinical/events.ts';
import { shiftSeconds } from '../../clinical/time.ts';
import type { Action, AuditEvent, PatientRef, UserRef } from '../../clinical/types.ts';

const user = (id: string, name: string, username: string): UserRef => ({ id, name, username });
const A = user('mock-user-a', 'Clerk Mock A', 'clerk.mock.a');
const B = user('mock-user-b', 'Nurse Mock B', 'nurse.mock.b');
const C = user('mock-user-c', 'Clinician Mock C', 'clinician.mock.c');
const D = user('mock-user-d', 'Admin Mock D', 'admin.mock.d');

const patient = (identifier: string, name: string): PatientRef => ({ id: identifier, name, identifier });
const IMARA = patient('MOCK-2001', 'Imara Mockpatient');
const TUMAINI = patient('MOCK-2002', 'Tumaini Mockpatient');
const ZURI = patient('MOCK-2003', 'Zuri Mockpatient');
const KITO = patient('MOCK-2004', 'Kito Mockpatient');

const MIN = 60;
const HOUR = 3600;
const DAY = 86400;

type Kind = 'patient' | 'encounter' | 'observation' | 'order';
type Row = {
  n: number;
  offset: number;
  user: UserRef;
  action: Action;
  record?: { kind: Kind; label: string };
  patient?: PatientRef;
  from?: string;
  to?: string;
  reason?: string;
  foldedObservations?: number;
  location?: string;
};

/** The 18 events built from a load time (`YYYY-MM-DDTHH:MM:SS`), in the spec's table order. */
export function seedEvents(load: string): AuditEvent[] {
  const day = load.slice(0, 10);
  const rows: Row[] = [
    { n: 1, offset: 5 * MIN, user: B, action: 'loggedIn', location: 'Inpatient Ward' },
    { n: 2, offset: 12 * MIN, user: B, action: 'created', record: { kind: 'observation', label: recordLabel('observation', { id: 'x', concept: 'Weight (kg)', value: '61' }) }, patient: IMARA },
    { n: 3, offset: 12 * MIN, user: B, action: 'created', record: { kind: 'encounter', label: 'Vitals' }, patient: IMARA },
    { n: 4, offset: 40 * MIN, user: C, action: 'changed', record: { kind: 'observation', label: 'Temperature (°C): 37.9' }, patient: TUMAINI, from: '38.9', to: '37.9' },
    { n: 5, offset: 58 * MIN, user: A, action: 'loginFailed', location: 'Outpatient Clinic' },
    { n: 6, offset: HOUR + 5 * MIN, user: C, action: 'created', record: { kind: 'observation', label: 'Temperature (°C): 38.9' }, patient: TUMAINI },
    { n: 7, offset: HOUR + 30 * MIN, user: A, action: 'loggedIn', location: 'Outpatient Clinic' },
    { n: 8, offset: HOUR + 32 * MIN, user: A, action: 'created', record: { kind: 'patient', label: 'Zuri Mockpatient' }, patient: ZURI },
    { n: 9, offset: 2 * HOUR, user: C, action: 'created', record: { kind: 'order', label: 'ORD-MOCK-11 Amoxicillin 500 mg' }, patient: TUMAINI },
    { n: 10, offset: 2 * HOUR + 10 * MIN, user: C, action: 'voided', record: { kind: 'encounter', label: `Consultation, ${day}T08:05` }, patient: TUMAINI, reason: 'Entered for the wrong patient', foldedObservations: 3 },
    { n: 11, offset: 3 * HOUR, user: A, action: 'changed', record: { kind: 'patient', label: 'Imara Mockpatient' }, patient: IMARA },
    { n: 12, offset: 5 * HOUR, user: D, action: 'voided', record: { kind: 'patient', label: 'Kito Mockpatient' }, patient: KITO, reason: 'Duplicate record' },
    { n: 13, offset: DAY + HOUR, user: D, action: 'loggedIn', location: 'Outpatient Clinic' },
    { n: 14, offset: DAY + 2 * HOUR, user: B, action: 'voided', record: { kind: 'observation', label: 'Pulse: 88' }, patient: ZURI, reason: 'Recorded in error' },
    { n: 15, offset: DAY + 3 * HOUR, user: C, action: 'created', record: { kind: 'encounter', label: 'Consultation' }, patient: ZURI },
    { n: 16, offset: 2 * DAY, user: C, action: 'loggedIn', location: 'Outpatient Clinic' },
    { n: 17, offset: 3 * DAY, user: A, action: 'created', record: { kind: 'patient', label: 'Imara Mockpatient' }, patient: IMARA },
    { n: 18, offset: 8 * DAY, user: B, action: 'loggedIn', location: 'Inpatient Ward' },
  ];
  return rows.map((r) => {
    const id = `MOCK-E${String(r.n).padStart(2, '0')}`;
    return {
      id,
      at: shiftSeconds(load, -r.offset),
      user: r.user,
      action: r.action,
      record: r.record === undefined ? null : { kind: r.record.kind, id: `${id}-record`, label: r.record.label },
      patient: r.patient ?? null,
      from: r.from ?? null,
      to: r.to ?? null,
      reason: r.reason ?? null,
      foldedObservations: r.foldedObservations ?? 0,
      foldedOrders: 0,
      location: r.location ?? null,
      source: 'mocked',
    };
  });
}
