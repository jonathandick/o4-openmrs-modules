// The patient's allergies (spec, "The dictionary and allergies").
import { enc, FHIR, readAll } from './fhir.ts';
import type { Concept } from './fhir.ts';

export interface Allergy {
  allergen: string;
  severity: string | null;
  reactions: string[];
}

interface FhirAllergy {
  clinicalStatus?: { coding?: { code?: string }[] };
  code?: Concept;
  reaction?: { severity?: string; manifestation?: Concept[] }[];
}

const SEVERITY: Record<string, string> = { mild: 'Mild', moderate: 'Moderate', severe: 'Severe' };

export async function listAllergies(patientUuid: string): Promise<Allergy[]> {
  const all = await readAll<FhirAllergy>(`${FHIR}/AllergyIntolerance?patient=${enc(patientUuid)}`);
  return all
    .filter((a) => a.clinicalStatus?.coding?.some((c) => c.code === 'active'))
    .map((a) => {
      const reaction = a.reaction?.[0];
      return {
        allergen: a.code?.text ?? '',
        severity: reaction?.severity ? (SEVERITY[reaction.severity] ?? null) : null,
        reactions: (reaction?.manifestation ?? []).map((m) => m.text ?? '').filter((t) => t !== ''),
      };
    });
}
