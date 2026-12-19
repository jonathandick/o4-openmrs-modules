// The shapes the data folder hands the rules, and the rules hand the screens. Times are
// `YYYY-MM-DDTHH:MM:SS` and days `YYYY-MM-DD`, on the clinic's clock.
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
export type OrderRecord = {
  id: string;
  encounterId: string | null;
  number: string | null;
  description: string | null;
  audit: AuditInfo;
};
export type Action = 'created' | 'changed' | 'voided' | 'loggedIn' | 'loginFailed';
export type AuditEvent = {
  id: string;
  at: string;
  user: UserRef | null;
  action: Action;
  record: { kind: 'patient' | 'encounter' | 'observation' | 'order'; id: string; label: string } | null;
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
