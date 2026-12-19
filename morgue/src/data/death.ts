// The module's one call to the backend: the patient's death, as the person's own record gives it (spec, "What is
// read and what is saved"). Nothing is saved to the backend.
import { callBackend } from '@o4/backend';
import { formatLocal } from '../clinical/time.ts';
import type { Death } from '../clinical/types.ts';

interface PersonDeath {
  dead?: boolean;
  deathDate?: string | null;
  causeOfDeath?: { display?: string } | null;
  causeOfDeathNonCoded?: string | null;
}

/** `GET /ws/rest/v1/person/<uuid>?v=custom:(dead,deathDate,causeOfDeath:(display),causeOfDeathNonCoded)`. A failed call rejects. */
export async function readDeath(patientUuid: string): Promise<Death> {
  const person = await callBackend<PersonDeath>(
    `/ws/rest/v1/person/${encodeURIComponent(patientUuid)}?v=custom:(dead,deathDate,causeOfDeath:(display),causeOfDeathNonCoded)`,
  );
  const date = person.deathDate ? new Date(person.deathDate) : null;
  return {
    dead: person.dead === true,
    deathAt: date && !Number.isNaN(date.getTime()) ? formatLocal(date) : null,
    cause: person.causeOfDeath?.display?.trim() || person.causeOfDeathNonCoded?.trim() || null,
  };
}
