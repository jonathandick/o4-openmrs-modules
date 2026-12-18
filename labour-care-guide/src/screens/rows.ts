// The rows shown, in the Guide's order, and what each is called on the screen. The row numbers
// and the "Alert" column come from the alert table, never from here.
import { ALERT_TABLE, type Section } from '../clinical/alert-table.ts';

export const SHOWN_ROWS: readonly string[] = ALERT_TABLE.map((line) => line.key);

/** The translation key and the English for each row's name. */
export const ROW_NAMES: Readonly<Record<string, [string, string]>> = {
  companion: ['rowCompanion', 'Companion'],
  painRelief: ['rowPainRelief', 'Pain relief'],
  oralFluid: ['rowOralFluid', 'Oral fluid'],
  posture: ['rowPosture', 'Posture'],
  baselineFhr: ['rowBaselineFhr', 'Baseline FHR'],
  fhrDeceleration: ['rowFhrDeceleration', 'FHR deceleration'],
  amnioticFluid: ['rowAmnioticFluid', 'Amniotic fluid'],
  fetalPosition: ['rowFetalPosition', 'Fetal position'],
  caput: ['rowCaput', 'Caput'],
  moulding: ['rowMoulding', 'Moulding'],
  pulse: ['rowPulse', 'Pulse'],
  systolicBp: ['rowSystolicBp', 'Systolic BP'],
  diastolicBp: ['rowDiastolicBp', 'Diastolic BP'],
  temperature: ['rowTemperature', 'Temperature'],
  urineProtein: ['rowUrineProtein', 'Urine protein'],
  urineAcetone: ['rowUrineAcetone', 'Urine acetone'],
  contractionsPer10Min: ['rowContractions', 'Contractions per 10 min'],
  contractionDuration: ['rowContractionDuration', 'Duration of contractions'],
  cervix: ['rowCervix', 'Cervix (cm)'],
  descent: ['rowDescent', 'Descent (fifths)'],
};

/** Units written beside a number field. */
export const UNITS: Readonly<Record<string, string>> = {
  baselineFhr: 'bpm',
  pulse: 'bpm',
  systolicBp: 'mmHg',
  diastolicBp: 'mmHg',
  temperature: '°C',
  contractionDuration: 'seconds',
  cervix: 'cm',
};

export const SECTION_NAMES: Readonly<Record<Section, [string, string]>> = {
  supportiveCare: ['sectionSupportiveCare', 'Supportive care'],
  baby: ['sectionBaby', 'Baby'],
  woman: ['sectionWoman', 'Woman'],
  labourProgress: ['sectionLabourProgress', 'Labour progress'],
};
