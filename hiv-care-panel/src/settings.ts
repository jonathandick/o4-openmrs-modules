// The module's settings. The programme and every concept are a site's to set: the module ships
// with no defaults for them (spec, "What is read and what is saved": Settings).
import { Type } from '@openmrs/esm-framework';

/** The concepts this version needs, by the module's name for each. */
export const CONCEPT_SETTINGS = [
  'hivDiagnosisDate',
  'artStartDate',
  'whoStage',
  'cd4Count',
  'viralLoad',
  'viralLoadQualitative',
  'viralLoadNotDetected',
  'viralLoadBeyondDetectableLimit',
  'antiretroviralDrugs',
  'returnVisitDate',
] as const;

export type ConceptSetting = (typeof CONCEPT_SETTINGS)[number];

export interface Settings {
  programUuid: string;
  concepts: Record<ConceptSetting, string>;
  /** Concept ids a clinician may give as the reason for discontinuing. Empty: no reason field. */
  discontinuationReasons: string[];
  /** Appointment service ids that count. Empty: every service counts. */
  appointmentServices: string[];
}

const notSet = (description: string) => ({
  _type: Type.String,
  _default: '',
  _description: `${description} No default: a site sets it to an entry of its own dictionary.`,
});

export const configSchema = {
  programUuid: notSet("The site's HIV programme."),
  concepts: Object.fromEntries(
    CONCEPT_SETTINGS.map((name) => [name, notSet(`The concept for "${name}".`)]),
  ),
  discontinuationReasons: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description:
      'The concepts a clinician may choose as the reason for discontinuing an enrolment. Empty: the form has no reason field.',
  },
  appointmentServices: {
    _type: Type.Array,
    _elements: { _type: Type.String },
    _default: [] as string[],
    _description: 'The appointment services whose bookings count as the next appointment. Empty: every service counts.',
  },
};

/** The settings a site has not set, by name: "programUuid", "concepts.whoStage". */
export function missingSettings(settings: Settings): string[] {
  const missing: string[] = [];
  if (!settings.programUuid) missing.push('programUuid');
  for (const name of CONCEPT_SETTINGS) {
    if (!settings.concepts?.[name]) missing.push(`concepts.${name}`);
  }
  return missing;
}
