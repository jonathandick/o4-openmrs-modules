// R1. Pure: "now" is handed in.
import { isDateTime, minutesBetween } from './time.ts';
import type { Refusal, ReleaseCandidate } from './types.ts';

export interface ReleaseContext {
  body: { admittedAt: string; policeCase: boolean };
  otherRelationship: string;
  requireBurialPermit: boolean;
  now: string;
}

const blank = (s: string | null | undefined) => typeof s !== 'string' || s.trim() === '';

/** R1's phone rule: spaces removed, an optional "+" and 9 to 15 digits. */
export function isValidPhone(text: string): boolean {
  return /^\+?[0-9]{9,15}$/.test(text.replace(/ /g, ''));
}

/** R1: every refusal, at most one per field, in the order of the fields. */
export function releaseRefusals(candidate: ReleaseCandidate, context: ReleaseContext): Refusal[] {
  const out: Refusal[] = [];
  const { body, now } = context;

  if (!isDateTime(candidate.releasedAt)) out.push({ field: 'releasedAt', reason: 'required' });
  else if (minutesBetween(body.admittedAt, candidate.releasedAt) < 0) out.push({ field: 'releasedAt', reason: 'beforeAdmission' });
  else if (minutesBetween(now, candidate.releasedAt) > 0) out.push({ field: 'releasedAt', reason: 'future' });

  if (blank(candidate.collectorName)) out.push({ field: 'collectorName', reason: 'required' });
  if (!candidate.relationshipId) out.push({ field: 'relationship', reason: 'required' });
  if (candidate.relationshipId && candidate.relationshipId === context.otherRelationship && blank(candidate.relationshipOther)) {
    out.push({ field: 'relationshipOther', reason: 'required' });
  }
  if (blank(candidate.idNumber)) out.push({ field: 'idNumber', reason: 'required' });
  if (blank(candidate.phone)) out.push({ field: 'phone', reason: 'required' });
  else if (!isValidPhone(candidate.phone.trim())) out.push({ field: 'phone', reason: 'invalid' });
  if (context.requireBurialPermit && blank(candidate.permitNumber)) out.push({ field: 'permitNumber', reason: 'required' });
  if (body.policeCase && !candidate.policeCleared) out.push({ field: 'policeCleared', reason: 'required' });
  return out;
}
