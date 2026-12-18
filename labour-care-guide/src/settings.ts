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
  // The other rows of the Guide, each by the row's key in the alert table. Pulse, the two blood
  // pressures and temperature are the concepts O3's "Vitals & Biometrics" reads.
  'companion',
  'painRelief',
  'oralFluid',
  'posture',
  'fhrDeceleration',
  'amnioticFluid',
  'fetalPosition',
  'caput',
  'moulding',
  'pulse',
  'systolicBp',
  'diastolicBp',
  'temperature',
  'urineProtein',
  'urineAcetone',
  'contractionDuration',
  'descent',
  // Assessment and plan; pushing began; how a record ends (amendment 1).
  'assessment',
  'plan',
  'pushingBegan',
  'labourRecordEnded',
  'recordEndedSpontaneousVaginalBirth',
  'recordEndedAssistedVaginalBirth',
  'recordEndedCaesareanBirth',
  'recordEndedTransferred',
  'birthRecorded',
  'transferredAt',
  'transferredTo',
  // Each observation marked entered in error is listed under this, by its id, so that it can be
  // found again: the backend does not list voided observations.
  'voidedObservation',
  // Amendment 3: the concept of each answer of a coded row (`clinical/answers.ts` says which row
  // uses which), and the question a transfer is saved under. A site that has not set one is told,
  // and is not offered the record.
  'answerYes',
  'answerNo',
  'answerDeclined',
  'postureSupine',
  'postureMobile',
  'decelerationNone',
  'decelerationEarly',
  'decelerationLate',
  'decelerationVariable',
  'amnioticFluidIntact',
  'amnioticFluidClear',
  'amnioticFluidMeconium1',
  'amnioticFluidMeconium2',
  'amnioticFluidMeconium3',
  'amnioticFluidBloodStained',
  'fetalPositionAnterior',
  'fetalPositionPosterior',
  'fetalPositionTransverse',
  'gradeNone',
  'gradeOnePlus',
  'gradeTwoPlus',
  'gradeThreePlus',
  'gradeFourPlus',
  'urineNegative',
  'urineTrace',
  'disposition',
] as const;

export type ConceptSetting = (typeof CONCEPT_SETTINGS)[number];

export interface Settings {
  encounterTypeUuid: string;
  correctionsEncounterTypeUuid: string;
  encounterRoleUuid: string;
  concepts: Record<ConceptSetting, string>;
  /** Recorded sexes for which the chart's "Labour care" entry is left out (amendment 2, G4). */
  hideChartEntryFor: string[];
}

const notSet = (description: string) => ({
  _type: Type.String,
  _default: '',
  _description: `${description} No default: a site sets it to an entry of its own dictionary.`,
});

export const configSchema = {
  encounterTypeUuid: notSet('The encounter type of every save of the labour care record.'),
  correctionsEncounterTypeUuid: notSet(
    'The encounter type of the list of observations marked entered in error.',
  ),
  encounterRoleUuid: {
    _type: Type.String,
    _default: 'a0b03050-c99b-11e0-9572-0800200c9a66',
    _description:
      'The role the person recording has in the encounter. The default is the role "Unknown" that every OpenMRS ships with.',
  },
  hideChartEntryFor: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: ['male'],
    _description:
      'The recorded sexes for which "Labour care" is left out of the patient chart\'s menu: any of "male", "other", "unknown". An empty list shows it for everyone. It is never left out for a patient recorded as female.',
  },
  concepts: Object.fromEntries(
    CONCEPT_SETTINGS.map((name) => [name, notSet(`The concept for "${name}".`)]),
  ),
};

/** The settings a site has not set, by name: "encounterTypeUuid", "concepts.baselineFhr". */
export function missingSettings(settings: Settings): string[] {
  const missing: string[] = [];
  if (!settings.encounterTypeUuid) missing.push('encounterTypeUuid');
  if (!settings.correctionsEncounterTypeUuid) missing.push('correctionsEncounterTypeUuid');
  for (const name of CONCEPT_SETTINGS) {
    if (!settings.concepts?.[name]) missing.push(`concepts.${name}`);
  }
  return missing;
}
