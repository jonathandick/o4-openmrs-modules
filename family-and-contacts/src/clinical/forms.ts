// The forms' rules (spec rules F1, F2). Dates are in dates.ts.
import type { Contact } from './contacts.ts';

export interface RelationshipOption {
  value: string;
  label: string;
  typeId: string;
  side: 'A' | 'B';
}

/** F1: each type's two labels in turn (the contact as person A, then as person B); one label once when both are the same. */
export function relationshipOptions(types: Array<{ id: string; aIsToB: string; bIsToA: string }>): RelationshipOption[] {
  const options: RelationshipOption[] = [];
  for (const type of types) {
    options.push({ value: `${type.id}:A`, label: type.aIsToB, typeId: type.id, side: 'A' });
    if (type.bIsToA !== type.aIsToB) options.push({ value: `${type.id}:B`, label: type.bIsToA, typeId: type.id, side: 'B' });
  }
  return options;
}

/** F2: the patient already has a current relationship with this person, of this type, the contact on the same side. */
export function alreadyListed(
  current: Array<Pick<Contact, 'typeId' | 'side'> & { person: { id: string } }>,
  candidate: { personId: string; typeId: string; side: 'A' | 'B' },
): boolean {
  return current.some((c) => c.person.id === candidate.personId && c.typeId === candidate.typeId && c.side === candidate.side);
}
