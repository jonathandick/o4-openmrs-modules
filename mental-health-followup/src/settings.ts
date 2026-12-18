// The module's settings. The encounter type, the closure reasons and every concept are a site's to set.
import { Type } from '@openmrs/esm-framework';

/** The single-concept settings, by the module's name for each. */
export const CONCEPT_SETTINGS = [
  'notAtAll',
  'severalDays',
  'moreThanHalfTheDays',
  'nearlyEveryDay',
  'phq9Total',
  'cgiSeverity',
  'cgiImprovement',
  'suicideRiskEvidence',
  'noSuicideRisk',
  'suicidalThoughts',
  'suicidalBehaviour',
  'plan',
  'nextSession',
  'closureReason',
  'closureNote',
] as const;

export type ConceptSetting = (typeof CONCEPT_SETTINGS)[number];

export interface Settings {
  encounterTypeUuid: string;
  encounterRoleUuid: string;
  closureReasons: string[];
  concepts: Record<ConceptSetting, string> & { phq9Items: string[] };
}

const notSet = (description: string) => ({
  _type: Type.String,
  _default: '',
  _description: `${description} No default: a site sets it to an entry of its own dictionary.`,
});

export const configSchema = {
  encounterTypeUuid: notSet('The encounter type of a session and a closure.'),
  encounterRoleUuid: {
    _type: Type.String,
    _default: 'a0b03050-c99b-11e0-9572-0800200c9a66',
    _description: 'The encounter role of the person recording; the role "Unknown" every OpenMRS ships with.',
  },
  closureReasons: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description: 'The concepts offered as the reason for closing an episode. At least one is required.',
  },
  concepts: {
    phq9Items: {
      _type: Type.Array,
      _elements: { _type: Type.String },
      _default: [] as string[],
      _description: 'The nine PHQ-9 item questions, in the questionnaire order. Exactly nine are required.',
    },
    ...Object.fromEntries(CONCEPT_SETTINGS.map((name) => [name, notSet(`The concept for "${name}".`)])),
  },
};

/** The settings a site has not set, by name. */
export function missingSettings(settings: Settings): string[] {
  const missing: string[] = [];
  if (!settings.encounterTypeUuid) missing.push('encounterTypeUuid');
  if (!settings.closureReasons || settings.closureReasons.length === 0) missing.push('closureReasons');
  if (!settings.concepts?.phq9Items || settings.concepts.phq9Items.length !== 9) missing.push('concepts.phq9Items');
  for (const name of CONCEPT_SETTINGS) {
    if (!settings.concepts?.[name]) missing.push(`concepts.${name}`);
  }
  return missing;
}
