// Reading a MedicationRequest as an Order and a MedicationDispense as a DispenseEvent (spec, "What is read and what is saved").
import { toHundredths } from '../clinical/quantity.ts';
import type { Dosage, DispenseEvent, Named, Order } from '../clinical/types.ts';
import { conceptCode, localMoment, uuidOf } from './fhir.ts';
import type { Concept, Reference } from './fhir.ts';

export const FULFILLER_URL = 'http://fhir.openmrs.org/ext/medicationrequest/fulfillerstatus';
const RECORDED_URL = 'http://fhir.openmrs.org/ext/medicationdispense/recorded';

interface Quantity {
  value?: number;
  unit?: string;
  code?: string;
}

export interface FhirRequest {
  id: string;
  identifier?: { value?: string }[];
  status?: string;
  extension?: { url: string; valueCode?: string }[];
  medicationReference?: Reference;
  medicationCodeableConcept?: Concept;
  subject?: Reference;
  encounter?: Reference;
  requester?: Reference;
  dosageInstruction?: {
    text?: string;
    timing?: { repeat?: { duration?: number; durationUnit?: string }; code?: { text?: string } };
    asNeededBoolean?: boolean;
    route?: { text?: string };
    doseAndRate?: { doseQuantity?: Quantity }[];
  }[];
  dispenseRequest?: { validityPeriod?: { start?: string }; numberOfRepeatsAllowed?: number; quantity?: Quantity };
}

export interface FhirDispense {
  id: string;
  status?: string;
  extension?: { url: string; valueDateTime?: string }[];
  medicationReference?: Reference;
  medicationCodeableConcept?: Concept;
  statusReasonCodeableConcept?: Concept;
  authorizingPrescription?: Reference[];
  quantity?: Quantity;
  whenHandedOver?: string;
  performer?: { actor?: Reference }[];
  location?: Reference;
  substitution?: { wasSubstituted?: boolean; type?: Concept; reason?: Concept[] };
}

function readDosage(request: FhirRequest): Dosage {
  const d = request.dosageInstruction?.[0];
  if (!d) return { kind: 'freeText', text: '' };
  if (d.text && !d.doseAndRate) return { kind: 'freeText', text: d.text };
  const dose = d.doseAndRate?.[0]?.doseQuantity;
  return {
    kind: 'simple',
    dose: dose?.value ?? null,
    doseUnit: dose?.unit ?? null,
    route: d.route?.text ?? null,
    frequency: d.timing?.code?.text ?? null,
    duration: d.timing?.repeat?.duration ?? null,
    durationUnit: d.timing?.repeat?.durationUnit ?? null,
    asNeeded: d.asNeededBoolean ?? false,
  };
}

export function toOrder(request: FhirRequest, events: DispenseEvent[]): Order {
  const drug: Named | null = request.medicationReference
    ? { uuid: uuidOf(request.medicationReference, 'Medication'), name: request.medicationReference.display ?? '' }
    : null;
  const conceptUuid = drug ? null : conceptCode(request.medicationCodeableConcept);
  const quantity = request.dispenseRequest?.quantity;
  return {
    uuid: request.id,
    orderNumber: request.identifier?.[0]?.value ?? '',
    encounterUuid: uuidOf(request.encounter, 'Encounter'),
    patientUuid: uuidOf(request.subject, 'Patient'),
    prescribedAt: localMoment(request.dispenseRequest?.validityPeriod?.start ?? ''),
    prescriber: request.requester?.display ?? '',
    backendStatus: request.status ?? '',
    fulfillerStatus: request.extension?.find((e) => e.url === FULFILLER_URL)?.valueCode ?? null,
    drug,
    concept: conceptUuid ? { uuid: conceptUuid, name: request.medicationCodeableConcept?.text ?? '' } : null,
    dosage: readDosage(request),
    quantity: quantity?.value === undefined ? 0 : toHundredths(quantity.value),
    quantityUnit: { code: quantity?.code ?? '', name: quantity?.unit ?? '' },
    refills: request.dispenseRequest?.numberOfRepeatsAllowed ?? 0,
    events,
  };
}

const KINDS: Record<string, DispenseEvent['kind']> = { completed: 'dispensed', 'on-hold': 'paused', declined: 'declined' };

/** A dispense as an event; null for one that names no order or has a status the module does not know. */
export function toEvent(dispense: FhirDispense): DispenseEvent | null {
  const orderUuid = uuidOf(dispense.authorizingPrescription?.[0], 'MedicationRequest');
  const kind = KINDS[dispense.status ?? ''];
  if (!orderUuid || !kind) return null;
  const at = localMoment(dispense.whenHandedOver ?? '');
  const recorded = dispense.extension?.find((e) => e.url === RECORDED_URL)?.valueDateTime;
  const drug: Named | null = dispense.medicationReference
    ? { uuid: uuidOf(dispense.medicationReference, 'Medication'), name: dispense.medicationReference.display ?? '' }
    : conceptCode(dispense.medicationCodeableConcept)
      ? { uuid: conceptCode(dispense.medicationCodeableConcept) as string, name: dispense.medicationCodeableConcept?.text ?? '' }
      : null;
  const reasonUuid = conceptCode(dispense.statusReasonCodeableConcept);
  const substitution = dispense.substitution?.wasSubstituted
    ? { typeName: dispense.substitution.type?.text ?? null, reasonName: dispense.substitution.reason?.[0]?.text ?? null }
    : null;
  return {
    uuid: dispense.id,
    orderUuid,
    kind,
    at,
    recordedAt: recorded ? localMoment(recorded) : at,
    drug,
    quantity: dispense.quantity?.value === undefined ? null : toHundredths(dispense.quantity.value),
    unitCode: dispense.quantity?.code ?? null,
    unitName: dispense.quantity?.unit ?? null,
    substitution,
    reason: reasonUuid ? { uuid: reasonUuid, name: dispense.statusReasonCodeableConcept?.text ?? '' } : null,
    by: dispense.performer?.[0]?.actor?.display ?? null,
    location: dispense.location?.display ?? null,
  };
}

/** Each request with the events that name it. */
export function joinOrders(requests: FhirRequest[], dispenses: FhirDispense[]): Order[] {
  const events = dispenses.map(toEvent).filter((e): e is DispenseEvent => e !== null);
  return requests.map((r) =>
    toOrder(
      r,
      events.filter((e) => e.orderUuid === r.id),
    ),
  );
}
