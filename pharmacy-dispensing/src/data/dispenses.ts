// Saving an event (a dispense, a pause or a decline) and the order's fulfiller status (spec, "Dispensing").
import { callBackend } from '@o4/backend';
import { openmrsFetch } from '@openmrs/esm-framework';
import { FHIR, nowWithOffset } from './fhir.ts';
import { FULFILLER_URL } from './orders.ts';

export interface EventToSave {
  kind: 'dispensed' | 'paused' | 'declined';
  orderUuid: string;
  patientUuid: string;
  drugUuid?: string | null;
  conceptUuid?: string | null;
  quantity?: number;
  unitCode?: string;
  dosageText?: string;
  substitution?: { typeUuid: string; reasonUuid: string } | null;
  reasonUuid?: string;
}

export interface SaveSession {
  providerUuid: string;
  locationUuid?: string | null;
}

const STATUS = { dispensed: 'completed', paused: 'on-hold', declined: 'declined' } as const;
const coded = (code: string) => ({ coding: [{ code }] });

/** Sends the event; resolves with the saved event's uuid (empty when the backend does not say). */
export async function saveEvent(save: EventToSave, session: SaveSession): Promise<string> {
  const now = nowWithOffset();
  const body: Record<string, unknown> = {
    resourceType: 'MedicationDispense',
    status: STATUS[save.kind],
    authorizingPrescription: [{ reference: `MedicationRequest/${save.orderUuid}` }],
    subject: { reference: `Patient/${save.patientUuid}` },
    performer: [{ actor: { reference: `Practitioner/${session.providerUuid}` } }],
    whenHandedOver: now,
    whenPrepared: now,
  };
  if (session.locationUuid) body.location = { reference: `Location/${session.locationUuid}` };
  if (save.drugUuid) body.medicationReference = { reference: `Medication/${save.drugUuid}` };
  else if (save.conceptUuid) body.medicationCodeableConcept = coded(save.conceptUuid);
  if (save.kind === 'dispensed') {
    body.quantity = { value: (save.quantity ?? 0) / 100, code: save.unitCode };
    body.dosageInstruction = [{ text: save.dosageText ?? '' }];
    if (save.substitution) {
      body.substitution = { wasSubstituted: true, type: coded(save.substitution.typeUuid), reason: [coded(save.substitution.reasonUuid)] };
    }
  } else {
    body.statusReasonCodeableConcept = coded(save.reasonUuid ?? '');
  }
  const answer = await callBackend<{ id?: string } | undefined>(`${FHIR}/MedicationDispense`, { method: 'POST', body });
  return answer?.id ?? '';
}

/**
 * Sets the order's fulfiller status, or clears it with null. The backend takes this only as a merge patch
 * (`PATCH` with `application/merge-patch+json`), which `callBackend` cannot send (it sends GET, POST, PUT and DELETE,
 * always as `application/json`), so this one call goes through the framework's own function. See docs/backend-friction.md.
 */
export async function setFulfillerStatus(orderUuid: string, code: 'COMPLETED' | 'ON_HOLD' | 'DECLINED' | null): Promise<void> {
  try {
    await openmrsFetch(`${FHIR}/MedicationRequest/${orderUuid}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/merge-patch+json' },
      body: { extension: [{ url: FULFILLER_URL, valueCode: code }] },
    });
  } catch {
    const error = new Error("The order's status in the backend was not updated.");
    error.name = 'StatusNotUpdated';
    throw error;
  }
}
