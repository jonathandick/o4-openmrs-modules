// The dictionary: set members (reasons, substitution types), the formulations of a drug's concept.
import { callBackend } from '@o4/backend';
import type { Named } from '../clinical/types.ts';
import { enc, FHIR, readAll, REST } from './fhir.ts';
import type { Concept, Coding } from './fhir.ts';

export interface SetMember {
  uuid: string;
  name: string;
  retired: boolean;
}

export interface Medication {
  uuid: string;
  name: string;
  strength: string | null;
  active: boolean;
}

export async function listSetMembers(setUuid: string): Promise<SetMember[]> {
  const rep = 'custom:(setMembers:(uuid,display,retired))';
  const answer = await callBackend<{ setMembers?: { uuid: string; display: string; retired?: boolean }[] }>(`${REST}/concept/${enc(setUuid)}?v=${enc(rep)}`);
  return (answer.setMembers ?? []).map((m) => ({ uuid: m.uuid, name: m.display, retired: Boolean(m.retired) }));
}

interface FhirMedication {
  id: string;
  status?: string;
  code?: Concept;
  extension?: { url: string; extension?: { url: string; valueString?: string }[] }[];
}

const MEDICINE = 'http://fhir.openmrs.org/ext/medicine';

function toMedication(m: FhirMedication): Medication {
  const parts = m.extension?.find((e) => e.url === MEDICINE)?.extension ?? [];
  const part = (name: string) => parts.find((p) => p.url === `${MEDICINE}#${name}`)?.valueString ?? null;
  return { uuid: m.id, name: part('drugName') ?? m.code?.text ?? '', strength: part('strength'), active: m.status === 'active' };
}

export async function listMedications(conceptUuid: string): Promise<Medication[]> {
  const all = await readAll<FhirMedication>(`${FHIR}/Medication?code=${enc(conceptUuid)}&_count=100`);
  return all.map(toMedication);
}

export async function conceptOfDrug(drugUuid: string): Promise<Named> {
  const drug = await callBackend<{ code?: { coding?: Coding[]; text?: string } }>(`${FHIR}/Medication/${enc(drugUuid)}`);
  const coding = drug.code?.coding?.find((c) => !c.system);
  return { uuid: coding?.code ?? '', name: drug.code?.text ?? coding?.display ?? '' };
}
