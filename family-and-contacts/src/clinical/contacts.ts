// The patient's contacts (spec rules K1 to K5, R1). Plain values in, plain values out.
export type Sex = 'M' | 'F' | 'O' | 'U';

export interface PersonIn {
  id: string;
  name: string;
  sex: Sex | null;
  birthdate: string | null;
  birthdateEstimated: boolean;
  dead: boolean;
  isPatient: boolean;
}

export interface RelationshipIn {
  id: string;
  typeId: string;
  aIsToB: string;
  bIsToA: string;
  personA: PersonIn;
  personB: PersonIn;
  startDate: string | null;
  endDate: string | null;
}

export interface Contact {
  relationshipId: string;
  person: PersonIn;
  typeId: string;
  side: 'A' | 'B';
  label: string;
  startDate: string | null;
  endDate: string | null;
}

export type Role = 'partner' | 'child' | 'parent' | 'sibling' | 'other';

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** K1 to K5. `others` holds the labels (K3) of the relationships whose type is not listed (K2). */
export function listContacts(input: {
  patientId: string;
  relationships: RelationshipIn[];
  relationshipTypes: string[];
  today: string;
}): { current: Contact[]; ended: Contact[]; others: string[] } {
  const current: Contact[] = [];
  const ended: Contact[] = [];
  const others: string[] = [];
  for (const r of input.relationships) {
    const patientIsA = r.personA.id === input.patientId;
    const patientIsB = r.personB.id === input.patientId;
    if (patientIsA === patientIsB) continue; // neither (a mistake) or both (a person to themselves)
    const side: 'A' | 'B' = patientIsA ? 'B' : 'A'; // the contact's side
    const person = patientIsA ? r.personB : r.personA;
    const label = side === 'A' ? r.aIsToB : r.bIsToA;
    if (!input.relationshipTypes.includes(r.typeId)) {
      others.push(label);
      continue;
    }
    const contact: Contact = {
      relationshipId: r.id,
      person,
      typeId: r.typeId,
      side,
      label,
      startDate: r.startDate,
      endDate: r.endDate,
    };
    if (r.endDate !== null && r.endDate <= input.today) ended.push(contact);
    else current.push(contact);
  }
  const name = (c: Contact) => c.person.name.toLowerCase();
  current.sort((a, b) => byText(name(a), name(b)) || byText(a.label, b.label));
  ended.sort((a, b) => byText(b.endDate ?? '', a.endDate ?? '') || byText(name(a), name(b)));
  return { current, ended, others };
}

/** R1: what the contact is, for index testing. */
export function contactRole(
  contact: Pick<Contact, 'typeId' | 'side'>,
  types: { partnerTypes: string[]; parentChildType: string; siblingType: string },
): Role {
  if (types.partnerTypes.includes(contact.typeId)) return 'partner';
  if (contact.typeId === types.parentChildType) return contact.side === 'B' ? 'child' : 'parent';
  if (contact.typeId === types.siblingType) return 'sibling';
  return 'other';
}
