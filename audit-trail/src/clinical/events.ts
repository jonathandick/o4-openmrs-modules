// Events from the backend's records (rules E1 to E8). Pure: no clock, no backend.
import type {
  Action,
  AuditEvent,
  AuditInfo,
  EncounterRecord,
  ObservationRecord,
  OrderRecord,
  PatientRecord,
  UserRef,
} from './types.ts';

type Kind = 'patient' | 'encounter' | 'observation' | 'order';

const sec = (t: string | null): string | null => (t === null ? null : t.slice(0, 19));
const blank = (s: string | null | undefined): string | null => (s === undefined || s === null || s === '' ? null : s);

/** E7: the record's label. A missing part is left out with its separator; all missing: the record's id. */
export function recordLabel(
  kind: Kind,
  record:
    | PatientRecord
    | EncounterRecord
    | ObservationRecord
    | OrderRecord
    | { id: string; [key: string]: unknown },
): string {
  const r = record as Record<string, unknown>;
  const part = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
  let text: string;
  if (kind === 'patient') {
    text = part(r.name) ?? '';
  } else if (kind === 'encounter') {
    const datetime = part(r.datetime);
    text = [part(r.type), datetime === null ? null : datetime.slice(0, 16)].filter((x) => x !== null).join(', ');
  } else if (kind === 'observation') {
    text = [part(r.concept), part(r.value)].filter((x) => x !== null).join(': ');
  } else {
    text = [part(r.number), part(r.description)].filter((x) => x !== null).join(' ');
  }
  return text === '' ? String(r.id) : text;
}

type Records = {
  patient: PatientRecord;
  encounters: EncounterRecord[];
  observations: ObservationRecord[];
  orders: OrderRecord[];
};

/** E1 to E8: every record's events, in no set order. */
export function eventsFromRecords({ patient, encounters, observations, orders }: Records): AuditEvent[] {
  const events: AuditEvent[] = [];
  const patientRef = { id: patient.id, name: patient.name, identifier: patient.identifier };
  const byId = new Map(observations.map((o) => [o.id, o]));
  const replaced = new Set(observations.flatMap((o) => (o.previousVersionId === null ? [] : [o.previousVersionId])));
  const encounterById = new Map(encounters.map((e) => [e.id, e]));

  const make = (
    kind: Kind,
    id: string,
    label: string,
    action: Action,
    at: string,
    user: UserRef | null,
    more: Partial<AuditEvent> = {},
  ): AuditEvent => ({
    id: `${kind}:${id}:${action}`,
    at: at.slice(0, 19),
    user,
    action,
    record: { kind, id, label },
    patient: patientRef,
    from: null,
    to: null,
    reason: null,
    foldedObservations: 0,
    foldedOrders: 0,
    location: null,
    source: 'backend',
    ...more,
  });

  /** E1 to E3 for one record; `edit` turns the created event into a change, `folded` skips the void. */
  const ofRecord = (
    kind: Kind,
    id: string,
    label: string,
    a: AuditInfo,
    options: { created?: Partial<AuditEvent> & { action?: Action }; skipChanged?: boolean; skipVoided?: boolean; voidMore?: Partial<AuditEvent> } = {},
  ) => {
    if (a.dateCreated !== null) {
      const { action, ...rest } = options.created ?? {};
      events.push(make(kind, id, label, action ?? 'created', a.dateCreated, a.creator, rest));
    }
    if (a.dateChanged !== null && !options.skipChanged) {
      const isVoidItself = a.dateVoided !== null && sec(a.dateChanged) === sec(a.dateVoided);
      if (!isVoidItself) events.push(make(kind, id, label, 'changed', a.dateChanged, a.changedBy));
    }
    if (a.dateVoided !== null && !options.skipVoided) {
      events.push(make(kind, id, label, 'voided', a.dateVoided, a.voidedBy, { reason: blank(a.voidReason), ...options.voidMore }));
    }
  };

  ofRecord('patient', patient.id, recordLabel('patient', patient), patient.audit);

  // E5: does this record's void belong to its voided encounter's?
  const foldedInto = (encounterId: string | null, a: AuditInfo): boolean => {
    if (encounterId === null || a.dateVoided === null) return false;
    const e = encounterById.get(encounterId);
    if (e === undefined || e.audit.dateVoided === null) return false;
    return (
      sec(a.dateVoided) === sec(e.audit.dateVoided) &&
      (a.voidedBy?.id ?? null) === (e.audit.voidedBy?.id ?? null) &&
      blank(a.voidReason) === blank(e.audit.voidReason)
    );
  };
  const foldedObs = new Map<string, number>();
  const foldedOrd = new Map<string, number>();

  for (const o of observations) {
    if (!replaced.has(o.id) && foldedInto(o.encounterId, o.audit)) {
      foldedObs.set(o.encounterId, (foldedObs.get(o.encounterId) ?? 0) + 1);
    }
  }
  for (const o of orders) {
    if (foldedInto(o.encounterId, o.audit) && o.encounterId !== null) {
      foldedOrd.set(o.encounterId, (foldedOrd.get(o.encounterId) ?? 0) + 1);
    }
  }

  for (const e of encounters) {
    ofRecord('encounter', e.id, recordLabel('encounter', e), e.audit, {
      voidMore: { foldedObservations: foldedObs.get(e.id) ?? 0, foldedOrders: foldedOrd.get(e.id) ?? 0 },
    });
  }

  for (const o of observations) {
    const label = recordLabel('observation', o);
    const previous = o.previousVersionId === null ? undefined : byId.get(o.previousVersionId);
    const isEdit = o.previousVersionId !== null;
    ofRecord('observation', o.id, label, o.audit, {
      created: isEdit ? { action: 'changed', from: previous === undefined ? null : previous.value, to: o.value } : {},
      skipChanged: isEdit,
      skipVoided: replaced.has(o.id) || foldedInto(o.encounterId, o.audit),
    });
  }

  for (const o of orders) {
    ofRecord('order', o.id, recordLabel('order', o), o.audit, { skipVoided: foldedInto(o.encounterId, o.audit) });
  }
  return events;
}
