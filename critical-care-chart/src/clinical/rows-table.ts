// The spec's rows table, as a table, so a clinician can lay the two side by side. Row numbers are
// the spec's. Nothing in this folder imports React, the framework or the data folder.
//
// "Out of range" is this module's word for a value that meets a row's "Out of range" column. It is
// never said of anything else, and never changes what is saved or shown (spec, "What the module
// never does"). The ranges are NOT VERIFIED by the project owner: each was written from the
// publication the spec names, which could not be opened when it was written.

export type RowKey =
  | 'heartRate'
  | 'systolicBp'
  | 'diastolicBp'
  | 'map'
  | 'respiratoryRate'
  | 'spo2'
  | 'respiratorySupport'
  | 'fio2'
  | 'oxygenFlow'
  | 'peep'
  | 'consciousness'
  | 'temperature'
  | 'fluidInIntravenous'
  | 'fluidInOther'
  | 'urineOutput'
  | 'fluidOutOther'
  | 'urinePerKg'
  | 'inThisHour'
  | 'outThisHour'
  | 'balanceThisHour'
  | 'runningBalance';

/** When a value is out of range. Numbers: `atMost` and `atLeast` are inclusive, `below` is not. */
export type OutOfRange =
  | { kind: 'never' }
  | { kind: 'numbers'; atMost?: number; atLeast?: number; below?: number }
  | { kind: 'codes'; codes: readonly string[] }
  | { kind: 'workedOut' };

export interface RowLine {
  row: number;
  key: RowKey;
  label: string;
  unit: string;
  /** How a value is entered, for the form: whole, one decimal, a code, or not entered. */
  entry: 'whole' | 'oneDecimal' | 'coded' | 'workedOut';
  /** The module's own limits of plausibility (inclusive), or undefined where nothing is entered. */
  moduleLimits: { min: number; max: number } | undefined;
  outOfRange: OutOfRange;
  /** The "Out of range" column as printed on screen. */
  printed: string;
  source: string;
}

/** The seven kinds of respiratory support (row 7), by the code saved and shown. */
export const SUPPORT_CODES = ['Air', 'NC', 'Mask', 'NRB', 'HFNC', 'NIV', 'IMV'] as const;
export const SUPPORT_NAMES: Record<string, string> = {
  Air: 'Room air',
  NC: 'Nasal cannula',
  Mask: 'Simple face mask',
  NRB: 'Non-rebreather mask',
  HFNC: 'High-flow nasal cannula',
  NIV: 'Non-invasive ventilation',
  IMV: 'Invasive mechanical ventilation',
};
/** Level of consciousness (row 11): AVPU. */
export const CONSCIOUSNESS_CODES = ['A', 'V', 'P', 'U'] as const;

const never: OutOfRange = { kind: 'never' };
const none = 'none';
const NEWS2 = 'NEWS2';

export const ROWS_TABLE: readonly RowLine[] = [
  { row: 1, key: 'heartRate', label: 'Heart rate', unit: '/min', entry: 'whole', moduleLimits: { min: 0, max: 300 }, outOfRange: { kind: 'numbers', atMost: 50, atLeast: 91 }, printed: '≤50, ≥91', source: NEWS2 },
  { row: 2, key: 'systolicBp', label: 'Systolic BP', unit: 'mmHg', entry: 'whole', moduleLimits: { min: 0, max: 300 }, outOfRange: { kind: 'numbers', atMost: 110, atLeast: 220 }, printed: '≤110, ≥220', source: NEWS2 },
  { row: 3, key: 'diastolicBp', label: 'Diastolic BP', unit: 'mmHg', entry: 'whole', moduleLimits: { min: 0, max: 300 }, outOfRange: never, printed: none, source: 'NEWS2 scores no diastolic' },
  { row: 4, key: 'map', label: 'MAP, worked out', unit: 'mmHg', entry: 'workedOut', moduleLimits: undefined, outOfRange: { kind: 'numbers', below: 65 }, printed: '<65', source: 'SSC 2021' },
  { row: 5, key: 'respiratoryRate', label: 'Respiratory rate', unit: '/min', entry: 'whole', moduleLimits: { min: 0, max: 100 }, outOfRange: { kind: 'numbers', atMost: 11, atLeast: 21 }, printed: '≤11, ≥21', source: NEWS2 },
  { row: 6, key: 'spo2', label: 'SpO2', unit: '%', entry: 'whole', moduleLimits: { min: 0, max: 100 }, outOfRange: { kind: 'numbers', atMost: 95 }, printed: '≤95', source: 'NEWS2, SpO2 scale 1' },
  { row: 7, key: 'respiratorySupport', label: 'Respiratory support', unit: '', entry: 'coded', moduleLimits: undefined, outOfRange: never, printed: none, source: '' },
  { row: 8, key: 'fio2', label: 'FiO2', unit: '%', entry: 'whole', moduleLimits: { min: 21, max: 100 }, outOfRange: never, printed: none, source: '' },
  { row: 9, key: 'oxygenFlow', label: 'Oxygen flow', unit: 'L/min', entry: 'oneDecimal', moduleLimits: { min: 0, max: 80 }, outOfRange: never, printed: none, source: '' },
  { row: 10, key: 'peep', label: 'PEEP', unit: 'cmH2O', entry: 'whole', moduleLimits: { min: 0, max: 40 }, outOfRange: never, printed: none, source: '' },
  { row: 11, key: 'consciousness', label: 'Level of consciousness', unit: 'AVPU', entry: 'coded', moduleLimits: undefined, outOfRange: { kind: 'codes', codes: ['V', 'P', 'U'] }, printed: 'V, P, U', source: NEWS2 },
  { row: 12, key: 'temperature', label: 'Temperature', unit: '°C', entry: 'oneDecimal', moduleLimits: { min: 25.0, max: 45.0 }, outOfRange: { kind: 'numbers', atMost: 36.0, atLeast: 38.1 }, printed: '≤36.0, ≥38.1', source: NEWS2 },
  { row: 13, key: 'fluidInIntravenous', label: 'Fluid in, intravenous', unit: 'mL', entry: 'whole', moduleLimits: { min: 0, max: 5000 }, outOfRange: never, printed: none, source: '' },
  { row: 14, key: 'fluidInOther', label: 'Fluid in, by mouth or tube', unit: 'mL', entry: 'whole', moduleLimits: { min: 0, max: 5000 }, outOfRange: never, printed: none, source: '' },
  { row: 15, key: 'urineOutput', label: 'Urine output', unit: 'mL', entry: 'whole', moduleLimits: { min: 0, max: 5000 }, outOfRange: { kind: 'workedOut' }, printed: 'see below', source: 'see row 17' },
  { row: 16, key: 'fluidOutOther', label: 'Other output', unit: 'mL', entry: 'whole', moduleLimits: { min: 0, max: 5000 }, outOfRange: never, printed: none, source: '' },
  { row: 17, key: 'urinePerKg', label: 'Urine, mL/kg/h, worked out', unit: 'mL/kg/h', entry: 'workedOut', moduleLimits: undefined, outOfRange: { kind: 'numbers', below: 0.5 }, printed: '<0.5', source: 'KDIGO 2012' },
  { row: 18, key: 'inThisHour', label: 'In this hour', unit: 'mL', entry: 'workedOut', moduleLimits: undefined, outOfRange: never, printed: none, source: '' },
  { row: 19, key: 'outThisHour', label: 'Out this hour', unit: 'mL', entry: 'workedOut', moduleLimits: undefined, outOfRange: never, printed: none, source: '' },
  { row: 20, key: 'balanceThisHour', label: 'Balance this hour', unit: 'mL', entry: 'workedOut', moduleLimits: undefined, outOfRange: never, printed: none, source: '' },
  { row: 21, key: 'runningBalance', label: 'Running balance', unit: 'mL', entry: 'workedOut', moduleLimits: undefined, outOfRange: never, printed: none, source: '' },
];

export const lineOf = (key: string): RowLine | undefined => ROWS_TABLE.find((line) => line.key === key);

/**
 * Whether a value of the row is out of range. A number is compared as it is (MAP: the rounded
 * value; urine per kg: before rounding down, so pass the unrounded one). Anything that is not a
 * number for a number row, a code that is not one of the row's, and a row that is never out of
 * range, are not out of range.
 */
export function outOfRange(key: string, value: number | string): boolean {
  const rule = lineOf(key)?.outOfRange;
  if (rule === undefined) return false;
  if (rule.kind === 'codes') return typeof value === 'string' && rule.codes.includes(value);
  if (rule.kind !== 'numbers') return false;
  if (typeof value !== 'number' || Number.isNaN(value)) return false;
  return (
    (rule.atMost !== undefined && value <= rule.atMost) ||
    (rule.atLeast !== undefined && value >= rule.atLeast) ||
    (rule.below !== undefined && value < rule.below)
  );
}
