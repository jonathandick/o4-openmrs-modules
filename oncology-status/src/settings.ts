// The module's settings. The programme, its states, the encounter type, the lists and every concept are a site's to set.
import { Type } from '@openmrs/esm-framework';

export const STATE_SETTINGS = ['onTreatment', 'followUp', 'palliativeCare', 'lostToFollowUp', 'died'] as const;
export const CONCEPT_SETTINGS = [
  'diagnosis',
  'diagnosisDate',
  'stage',
  'stageI',
  'stageII',
  'stageIII',
  'stageIV',
  'planName',
  'intent',
  'curative',
  'palliative',
  'plannedCycles',
  'cycleLength',
  'cycleGiven',
  'yes',
  'no',
  'deferralReason',
  'newDate',
  'otherReason',
  'note',
  'ecog',
] as const;

export type StateSetting = (typeof STATE_SETTINGS)[number];
export type ConceptSetting = (typeof CONCEPT_SETTINGS)[number];

export interface Settings {
  programUuid: string;
  states: Record<StateSetting, string>;
  encounterTypeUuid: string;
  encounterRoleUuid: string;
  diagnoses: string[];
  deferralReasons: string[];
  concepts: Record<ConceptSetting, string>;
}

const notSet = (description: string) => ({
  _type: Type.String,
  _default: '',
  _description: `${description} No default: a site sets it to an entry of its own dictionary.`,
});

export const configSchema = {
  programUuid: notSet('The oncology programme.'),
  states: Object.fromEntries(STATE_SETTINGS.map((name) => [name, notSet(`The id of the programme workflow state for "${name}".`)])),
  encounterTypeUuid: notSet('The encounter type of a diagnosis, plan or cycle record.'),
  encounterRoleUuid: {
    _type: Type.String,
    _default: 'a0b03050-c99b-11e0-9572-0800200c9a66',
    _description: 'The encounter role of the person recording; the role "Unknown" every OpenMRS ships with.',
  },
  diagnoses: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description: 'The concepts offered as diagnoses. At least one is required.',
  },
  deferralReasons: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description: 'The concepts offered as reasons for deferring a cycle. At least one is required.',
  },
  concepts: Object.fromEntries(CONCEPT_SETTINGS.map((name) => [name, notSet(`The concept for "${name}".`)])),
};

/** The settings a site has not set, by name. */
export function missingSettings(settings: Settings): string[] {
  const missing: string[] = [];
  if (!settings.programUuid) missing.push('programUuid');
  for (const name of STATE_SETTINGS) if (!settings.states?.[name]) missing.push(`states.${name}`);
  if (!settings.encounterTypeUuid) missing.push('encounterTypeUuid');
  if (!settings.diagnoses || settings.diagnoses.length === 0) missing.push('diagnoses');
  if (!settings.deferralReasons || settings.deferralReasons.length === 0) missing.push('deferralReasons');
  for (const name of CONCEPT_SETTINGS) if (!settings.concepts?.[name]) missing.push(`concepts.${name}`);
  return missing;
}
