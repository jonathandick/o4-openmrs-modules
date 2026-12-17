// The rows this version shows, in the Guide's order, and what each is called on the screen.
// The row numbers and the "Alert" column come from the alert table, never from here.
import type { Section } from '../clinical/alert-table.ts';

export const SHOWN_ROWS = ['baselineFhr', 'contractionsPer10Min', 'cervix'] as const;

/** The translation key and the English for each row's name. */
export const ROW_NAMES: Readonly<Record<string, [string, string]>> = {
  baselineFhr: ['rowBaselineFhr', 'Baseline FHR'],
  contractionsPer10Min: ['rowContractions', 'Contractions per 10 min'],
  cervix: ['rowCervix', 'Cervix (cm)'],
};

export const SECTION_NAMES: Readonly<Record<Section, [string, string]>> = {
  supportiveCare: ['sectionSupportiveCare', 'Supportive care'],
  baby: ['sectionBaby', 'Baby'],
  woman: ['sectionWoman', 'Woman'],
  labourProgress: ['sectionLabourProgress', 'Labour progress'],
};
