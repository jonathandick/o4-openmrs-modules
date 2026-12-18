// The module's settings. The encounter type, programme and every concept are a site's to set: the
// module ships with no defaults for them (spec, "What is read and what is saved": Settings).
import { Type } from '@openmrs/esm-framework';

/** The concepts this version needs, by the module's name for each. */
export const CONCEPT_SETTINGS = [
  'testingPoint',
  'testedBefore',
  'consent',
  'screeningTest',
  'confirmatoryTest',
  'reactive',
  'nonReactive',
  'finalResult',
  'positive',
  'negative',
  'inconclusive',
  'resultGiven',
  'linkedToCare',
  'linkageDate',
  'reasonNotLinked',
  'yes',
  'no',
] as const;

export type ConceptSetting = (typeof CONCEPT_SETTINGS)[number];

export interface Settings {
  encounterTypeUuid: string;
  encounterRoleUuid: string;
  programUuid: string;
  hivCarePagePath: string;
  retestIntervalMonths: number;
  inconclusiveRetestDays: number;
  testingPoints: string[];
  notLinkedReasons: string[];
  concepts: Record<ConceptSetting, string>;
}

const notSet = (description: string) => ({
  _type: Type.String,
  _default: '',
  _description: `${description} No default: a site sets it to an entry of its own dictionary.`,
});

export const configSchema = {
  encounterTypeUuid: notSet('The encounter type of an HIV test, "HIV testing".'),
  encounterRoleUuid: {
    _type: Type.String,
    _default: 'a0b03050-c99b-11e0-9572-0800200c9a66',
    _description: 'The encounter role of the person recording a test; the role "Unknown" every OpenMRS ships with.',
  },
  programUuid: notSet("The site's HIV programme."),
  hivCarePagePath: {
    _type: Type.String,
    _default: '',
    _description: 'The patient chart path of the HIV care page, for example "hiv-care". Empty: no link to it.',
  },
  retestIntervalMonths: {
    _type: Type.Number,
    _default: 12,
    _description: 'Months after a negative test from which a retest is suggested if the client remains at risk.',
  },
  inconclusiveRetestDays: {
    _type: Type.Number,
    _default: 14,
    _description: 'Days after an inconclusive test from which a retest is due.',
  },
  testingPoints: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description: 'The concepts offered as the testing point. At least one is required.',
  },
  notLinkedReasons: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description: 'The concepts offered as the reason for not linking a client to HIV care. Empty: the form has no reason field.',
  },
  concepts: Object.fromEntries(
    CONCEPT_SETTINGS.map((name) => [name, notSet(`The concept for "${name}".`)]),
  ),
};

/** The settings a site has not set, by name: "encounterTypeUuid", "concepts.finalResult", "testingPoints". */
export function missingSettings(settings: Settings): string[] {
  const missing: string[] = [];
  if (!settings.encounterTypeUuid) missing.push('encounterTypeUuid');
  if (!settings.programUuid) missing.push('programUuid');
  for (const name of CONCEPT_SETTINGS) {
    if (!settings.concepts?.[name]) missing.push(`concepts.${name}`);
  }
  if (!settings.testingPoints || settings.testingPoints.length === 0) missing.push('testingPoints');
  return missing;
}
