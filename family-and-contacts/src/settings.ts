// The module's settings. The relationship types, the programme and every concept are a site's to set.
import { Type } from '@openmrs/esm-framework';

export const CONCEPT_SETTINGS = ['hivTestResult', 'positive', 'negative', 'inconclusive'] as const;
export type ConceptSetting = (typeof CONCEPT_SETTINGS)[number];

export interface Settings {
  relationshipTypes: string[];
  partnerRelationshipTypes: string[];
  parentChildRelationshipType: string;
  siblingRelationshipType: string;
  programUuid: string;
  retestIntervalMonths: number;
  concepts: Record<ConceptSetting, string>;
}

const notSet = (description: string) => ({
  _type: Type.String,
  _default: '',
  _description: `${description} No default: a site sets it to an entry of its own dictionary.`,
});

export const configSchema = {
  relationshipTypes: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description: 'The relationship types listed and offered, as ids, in the order offered. At least one is required.',
  },
  partnerRelationshipTypes: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description: 'The relationship types whose contact is a sexual partner, as ids. At least one is required.',
  },
  parentChildRelationshipType: {
    _type: Type.String,
    _default: '8d91a210-c2cc-11de-8d13-0010c6dffd0f',
    _description: 'The type whose person A is the parent of person B: "Parent/Child", which every OpenMRS ships with.',
  },
  siblingRelationshipType: {
    _type: Type.String,
    _default: '8d91a01c-c2cc-11de-8d13-0010c6dffd0f',
    _description: 'The sibling type: "Sibling", which every OpenMRS ships with.',
  },
  programUuid: notSet("The site's HIV programme."),
  retestIntervalMonths: {
    _type: Type.Number,
    _default: 12,
    _description: 'Months after a negative result when the next test is due.',
  },
  concepts: Object.fromEntries(CONCEPT_SETTINGS.map((name) => [name, notSet(`The concept for "${name}".`)])),
};

/** The settings a site has not set, by name. */
export function missingSettings(settings: Settings): string[] {
  const missing: string[] = [];
  const list = (v: unknown) => !Array.isArray(v) || v.length === 0;
  if (list(settings.relationshipTypes)) missing.push('relationshipTypes');
  if (list(settings.partnerRelationshipTypes)) missing.push('partnerRelationshipTypes');
  if (!settings.parentChildRelationshipType) missing.push('parentChildRelationshipType');
  if (!settings.siblingRelationshipType) missing.push('siblingRelationshipType');
  if (!settings.programUuid) missing.push('programUuid');
  for (const name of CONCEPT_SETTINGS) {
    if (!settings.concepts?.[name]) missing.push(`concepts.${name}`);
  }
  return missing;
}
