// The module's settings. The care setting, the encounter type, the reasons and every concept are a site's to set.
import { Type } from '@openmrs/esm-framework';

/** The single-concept settings, by the module's name for each. */
export const CONCEPT_SETTINGS = [
  'administrationStatus',
  'given',
  'notGiven',
  'held',
  'scheduledTime',
  'reason',
  'otherReason',
  'note',
] as const;

export type ConceptSetting = (typeof CONCEPT_SETTINGS)[number];

export interface Settings {
  careSettingUuid: string;
  encounterTypeUuid: string;
  encounterRoleUuid: string;
  notGivenReasons: string[];
  heldReasons: string[];
  concepts: Record<ConceptSetting, string>;
}

const notSet = (description: string) => ({
  _type: Type.String,
  _default: '',
  _description: `${description} No default: a site sets it to an entry of its own dictionary.`,
});

export const configSchema = {
  careSettingUuid: notSet('The care setting whose drug orders are shown.'),
  encounterTypeUuid: notSet('The encounter type of a dose record.'),
  encounterRoleUuid: {
    _type: Type.String,
    _default: 'a0b03050-c99b-11e0-9572-0800200c9a66',
    _description: 'The encounter role of the person recording; the role "Unknown" every OpenMRS ships with.',
  },
  notGivenReasons: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description: 'The concepts offered as the reason a dose was not given. At least one is required.',
  },
  heldReasons: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description: 'The concepts offered as the reason a dose was held. At least one is required.',
  },
  concepts: Object.fromEntries(CONCEPT_SETTINGS.map((name) => [name, notSet(`The concept for "${name}".`)])),
};

/** The settings a site has not set, by name. */
export function missingSettings(settings: Settings): string[] {
  const missing: string[] = [];
  if (!settings.careSettingUuid) missing.push('careSettingUuid');
  if (!settings.encounterTypeUuid) missing.push('encounterTypeUuid');
  if (!settings.notGivenReasons || settings.notGivenReasons.length === 0) missing.push('notGivenReasons');
  if (!settings.heldReasons || settings.heldReasons.length === 0) missing.push('heldReasons');
  for (const name of CONCEPT_SETTINGS) {
    if (!settings.concepts?.[name]) missing.push(`concepts.${name}`);
  }
  return missing;
}
