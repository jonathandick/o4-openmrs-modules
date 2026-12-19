// A2. Pure: "now" is handed in.
import { isDateTime, minutesBetween } from './time.ts';
import type { AdmissionCandidate, Body, Compartment, Refusal } from './types.ts';

export interface AdmissionContext {
  body: { id: string | null; deathAt: string | null };
  bodies: Body[];
  compartments: Compartment[];
  now: string;
}

const blank = (s: string | null | undefined) => typeof s !== 'string' || s.trim() === '';

/** A2: every refusal, at most one per field, in the order of the fields. */
export function admissionRefusals(candidate: AdmissionCandidate, context: AdmissionContext): Refusal[] {
  const out: Refusal[] = [];
  const { body, bodies, compartments, now } = context;

  const compartment = compartments.find((c) => c.id === candidate.compartmentId);
  if (!compartment) {
    out.push({ field: 'compartment', reason: 'required' });
  } else {
    const held = bodies.filter((b) => b.status === 'admitted' && b.compartmentId === compartment.id && b.id !== body.id).length;
    if (held >= compartment.capacity) out.push({ field: 'compartment', reason: 'full' });
  }

  if (!isDateTime(candidate.admittedAt)) out.push({ field: 'admittedAt', reason: 'required' });
  else if (body.deathAt && minutesBetween(body.deathAt, candidate.admittedAt) < 0) out.push({ field: 'admittedAt', reason: 'beforeDeath' });
  else if (minutesBetween(now, candidate.admittedAt) > 0) out.push({ field: 'admittedAt', reason: 'future' });

  const tag = (candidate.tagNumber ?? '').trim();
  if (tag === '') out.push({ field: 'tagNumber', reason: 'required' });
  else {
    const other = bodies
      .filter((b) => b.status === 'admitted' && b.id !== body.id && (b.tagNumber ?? '').toLowerCase() === tag.toLowerCase())
      .sort((a, b) => a.number - b.number)[0];
    if (other) out.push({ field: 'tagNumber', reason: 'duplicate', with: other.id });
  }

  if (!candidate.placeOfDeathId) out.push({ field: 'placeOfDeath', reason: 'required' });

  if (candidate.policeCase && blank(candidate.policeReference)) out.push({ field: 'policeReference', reason: 'required' });
  return out;
}
