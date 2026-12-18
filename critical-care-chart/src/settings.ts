// The module's settings. The encounter types and every concept are a site's to set: the module
// ships with no defaults for them (spec, "Settings").
import { Type } from '@openmrs/esm-framework';

/** Every concept the module needs, by the module's name for it (spec, "The concept for every setting"). */
export const CONCEPT_SETTINGS = [
  'heartRate',
  'systolicBp',
  'diastolicBp',
  'respiratoryRate',
  'spo2',
  'temperature',
  'weight',
  'consciousness',
  'consciousnessAlert',
  'consciousnessVoice',
  'consciousnessPain',
  'consciousnessUnresponsive',
  'respiratorySupport',
  'supportRoomAir',
  'supportNasalCannula',
  'supportSimpleMask',
  'supportNonRebreather',
  'supportHighFlow',
  'supportNonInvasive',
  'supportInvasive',
  'fio2',
  'oxygenFlow',
  'peep',
  'fluidInIntravenous',
  'fluidInOther',
  'urineOutput',
  'fluidOutOther',
] as const;

export type ConceptSetting = (typeof CONCEPT_SETTINGS)[number];

export interface Settings {
  encounterTypeUuid: string;
  admissionEncounterTypeUuid: string;
  dischargeEncounterTypeUuid: string;
  encounterRoleUuid: string;
  fluidDayStartsAt: string;
  concepts: Record<ConceptSetting, string>;
}

const notSet = (description: string) => ({
  _type: Type.String,
  _default: '',
  _description: `${description} No default: a site sets it to an entry of its own dictionary.`,
});

export const configSchema = {
  encounterTypeUuid: notSet('The encounter type of the critical care chart ("Critical care chart").'),
  admissionEncounterTypeUuid: notSet("The site's admission encounter type."),
  dischargeEncounterTypeUuid: notSet("The site's discharge encounter type."),
  encounterRoleUuid: {
    _type: Type.String,
    _default: 'a0b03050-c99b-11e0-9572-0800200c9a66',
    _description:
      'The role the person recording has in the encounter. The default is the role "Unknown" that every OpenMRS ships with.',
  },
  fluidDayStartsAt: {
    _type: Type.String,
    _default: '07:00',
    _description:
      'When a fluid day starts, as HH:MM in local time. The module chose 07:00; AMPATH uses 08:00, KenyaEMR midnight.',
  },
  concepts: Object.fromEntries(
    CONCEPT_SETTINGS.map((name) => [name, notSet(`The concept for "${name}".`)]),
  ),
};

/** The settings a site has not set, by name: "encounterTypeUuid", "concepts.peep". */
export function missingSettings(settings: Settings): string[] {
  const missing: string[] = [];
  if (!settings.encounterTypeUuid) missing.push('encounterTypeUuid');
  if (!settings.admissionEncounterTypeUuid) missing.push('admissionEncounterTypeUuid');
  if (!settings.dischargeEncounterTypeUuid) missing.push('dischargeEncounterTypeUuid');
  for (const name of CONCEPT_SETTINGS) {
    if (!settings.concepts?.[name]) missing.push(`concepts.${name}`);
  }
  return missing;
}
