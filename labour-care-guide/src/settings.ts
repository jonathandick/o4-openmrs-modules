// The module's settings. The encounter type and every concept are a site's to set: the module
// ships with no defaults for them (spec, "What is saved": Settings).
import { Type } from '@openmrs/esm-framework';

/** The concepts this version needs, by the module's name for each. */
export const CONCEPT_SETTINGS = [
  'activeLabourDiagnosed',
  'parity',
  'labourOnset',
  'labourOnsetSpontaneous',
  'labourOnsetInduced',
  'rupturedMembranes',
  'membranesNotRuptured',
  'membranesRuptured',
  'membranesUnknown',
  'rupturedMembranesAt',
  'riskFactors',
  'baselineFhr',
  'contractionsPer10Min',
  'cervicalDilatation',
] as const;

export type ConceptSetting = (typeof CONCEPT_SETTINGS)[number];

export interface Settings {
  encounterTypeUuid: string;
  encounterRoleUuid: string;
  concepts: Record<ConceptSetting, string>;
}

const notSet = (description: string) => ({
  _type: Type.String,
  _default: '',
  _description: `${description} No default: a site sets it to an entry of its own dictionary.`,
});

export const configSchema = {
  encounterTypeUuid: notSet('The encounter type of every save of the labour care record.'),
  encounterRoleUuid: {
    _type: Type.String,
    _default: 'a0b03050-c99b-11e0-9572-0800200c9a66',
    _description:
      'The role the person recording has in the encounter. The default is the role "Unknown" that every OpenMRS ships with.',
  },
  concepts: Object.fromEntries(
    CONCEPT_SETTINGS.map((name) => [name, notSet(`The concept for "${name}".`)]),
  ),
};

/** The settings a site has not set, by name: "encounterTypeUuid", "concepts.baselineFhr". */
export function missingSettings(settings: Settings): string[] {
  const missing: string[] = [];
  if (!settings.encounterTypeUuid) missing.push('encounterTypeUuid');
  for (const name of CONCEPT_SETTINGS) {
    if (!settings.concepts?.[name]) missing.push(`concepts.${name}`);
  }
  return missing;
}
