// The module's settings. The encounter types and every concept are a site's to set: the module
// ships with no defaults for them (spec, "What is read and what is saved": Settings).
import { Type } from '@openmrs/esm-framework';

/** The concepts this version needs, by the module's name for each. */
export const CONCEPT_SETTINGS = [
  'weight',
  'height',
  'muac',
  'oedema',
  'oedemaGrade',
  'oedemaPlus1',
  'oedemaPlus2',
  'oedemaPlus3',
  'appetiteTest',
  'complications',
  'rutfSachets',
  'yes',
  'no',
  'outcome',
  'cured',
  'defaulted',
  'transferred',
  'nonResponder',
  'died',
] as const;

export type ConceptSetting = (typeof CONCEPT_SETTINGS)[number];

export interface Settings {
  admissionEncounterTypeUuid: string;
  followUpEncounterTypeUuid: string;
  dischargeEncounterTypeUuid: string;
  encounterRoleUuid: string;
  visitIntervalDays: number;
  missedVisitDays: number;
  nonResponseWeeks: number;
  rutfKcalPerKgPerDay: number;
  rutfKcalPerSachet: number;
  concepts: Record<ConceptSetting, string>;
}

const notSet = (description: string) => ({
  _type: Type.String,
  _default: '',
  _description: `${description} No default: a site sets it to an entry of its own dictionary.`,
});

const number = (value: number, description: string) => ({ _type: Type.Number, _default: value, _description: description });

export const configSchema = {
  admissionEncounterTypeUuid: notSet('The encounter type of an admission, "Nutrition admission".'),
  followUpEncounterTypeUuid: notSet('The encounter type of a weekly visit, "Nutrition follow-up".'),
  dischargeEncounterTypeUuid: notSet('The encounter type of a discharge, "Nutrition discharge".'),
  encounterRoleUuid: {
    _type: Type.String,
    _default: 'a0b03050-c99b-11e0-9572-0800200c9a66',
    _description: 'The encounter role of the person recording; the role "Unknown" every OpenMRS ships with.',
  },
  visitIntervalDays: number(7, 'Days between weekly visits: the next visit is due this many days after the latest measurement, and the ration is for this many days.'),
  missedVisitDays: number(14, 'Days without a visit from which the missed-visit flag is raised.'),
  nonResponseWeeks: number(16, 'Weeks since admission without the cured criteria from which the slow-response flag is raised.'),
  rutfKcalPerKgPerDay: number(200, 'Kilocalories of therapeutic food per kilogram per day, for the suggested ration.'),
  rutfKcalPerSachet: number(500, 'Kilocalories in one sachet of therapeutic food.'),
  concepts: Object.fromEntries(CONCEPT_SETTINGS.map((name) => [name, notSet(`The concept for "${name}".`)])),
};

/** The settings a site has not set, by name: "admissionEncounterTypeUuid", "concepts.rutfSachets". */
export function missingSettings(settings: Settings): string[] {
  const missing: string[] = [];
  if (!settings.admissionEncounterTypeUuid) missing.push('admissionEncounterTypeUuid');
  if (!settings.followUpEncounterTypeUuid) missing.push('followUpEncounterTypeUuid');
  if (!settings.dischargeEncounterTypeUuid) missing.push('dischargeEncounterTypeUuid');
  for (const name of CONCEPT_SETTINGS) {
    if (!settings.concepts?.[name]) missing.push(`concepts.${name}`);
  }
  return missing;
}
