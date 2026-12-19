// Prescriptions and a patient's orders (spec, "Prescriptions and orders").
import type { Order, Prescription } from '../clinical/types.ts';
import { enc, FHIR, localMoment, readAll, uuidOf } from './fhir.ts';
import type { Reference } from './fhir.ts';
import { joinOrders } from './orders.ts';
import type { FhirDispense, FhirRequest } from './orders.ts';

interface FhirEncounter {
  id: string;
  subject?: Reference;
  period?: { start?: string };
  location?: { location?: Reference }[];
}
type Resource = { resourceType: string } & (FhirEncounter | FhirRequest | FhirDispense);

/** "<name> (<identifier type>: <identifier>)" as a name and an identifier. */
export function splitSubject(display: string): { name: string; identifier: string } {
  const open = display.lastIndexOf(' (');
  if (open < 0 || !display.endsWith(')')) return { name: display, identifier: '' };
  const inside = display.slice(open + 2, -1);
  const colon = inside.indexOf(': ');
  return { name: display.slice(0, open), identifier: colon >= 0 ? inside.slice(colon + 2) : '' };
}

function group(resources: Resource[]) {
  const pick = <T,>(type: string) => resources.filter((r) => r.resourceType === type) as unknown as T[];
  return { encounters: pick<FhirEncounter>('Encounter'), requests: pick<FhirRequest>('MedicationRequest'), dispenses: pick<FhirDispense>('MedicationDispense') };
}

function toPrescription(encounter: FhirEncounter, orders: Order[]): Prescription {
  const subject = splitSubject(encounter.subject?.display ?? '');
  return {
    encounterUuid: encounter.id,
    prescribedAt: localMoment(encounter.period?.start ?? ''),
    patient: { uuid: uuidOf(encounter.subject, 'Patient'), name: subject.name, identifier: subject.identifier },
    location: encounter.location?.[0]?.location?.display ?? null,
    orders,
  };
}

export async function listPrescriptions(sinceDate: string): Promise<Prescription[]> {
  const resources = await readAll<Resource>(`${FHIR}/Encounter?_query=encountersWithMedicationRequests&date=ge${enc(sinceDate)}&_count=100`);
  const { encounters, requests, dispenses } = group(resources);
  const orders = joinOrders(requests, dispenses);
  return encounters.map((e) =>
    toPrescription(
      e,
      orders.filter((o) => o.encounterUuid === e.id),
    ),
  );
}

export async function getPrescription(encounterUuid: string): Promise<Prescription> {
  const resources = await readAll<Resource>(
    `${FHIR}/MedicationRequest?encounter=${enc(encounterUuid)}&_revinclude=MedicationDispense:prescription&_include=MedicationRequest:encounter&_count=100`,
  );
  const { encounters, requests, dispenses } = group(resources);
  const orders = joinOrders(requests, dispenses);
  const encounter = encounters.find((e) => e.id === encounterUuid);
  if (encounter) return toPrescription(encounter, orders);
  const first = requests[0];
  return toPrescription({ id: encounterUuid, subject: first?.subject, period: { start: first?.dispenseRequest?.validityPeriod?.start } }, orders);
}

export async function listPatientOrders(patientUuid: string): Promise<Order[]> {
  const [requests, dispenses] = await Promise.all([
    readAll<FhirRequest>(`${FHIR}/MedicationRequest?patient=${enc(patientUuid)}&_count=100`),
    readAll<FhirDispense>(`${FHIR}/MedicationDispense?patient=${enc(patientUuid)}&_count=100`),
  ]);
  return joinOrders(requests, dispenses);
}

