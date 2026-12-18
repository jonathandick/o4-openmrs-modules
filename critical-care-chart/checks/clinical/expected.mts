// What the checks expect, written from the spec (`../../specs/critical-care-chart.md`), shared by the
// pure tests and the browser scenarios. Nothing here is read from the module.

/** The rows table's keys, in the spec's order (rows 1 to 21). */
export const KEYS = [
  'heartRate', 'systolicBp', 'diastolicBp', 'map', 'respiratoryRate', 'spo2', 'respiratorySupport',
  'fio2', 'oxygenFlow', 'peep', 'consciousness', 'temperature',
  'fluidInIntravenous', 'fluidInOther', 'urineOutput', 'fluidOutOther',
  'urinePerKg', 'inThisHour', 'outThisHour', 'balanceThisHour', 'runningBalance',
] as const;

/** Rows worked out, never entered (4, 17 to 21). */
export const WORKED_OUT = new Set<string>(['map', 'urinePerKg', 'inThisHour', 'outThisHour', 'balanceThisHour', 'runningBalance']);

/**
 * Scenario 18: the "Out of range" column as printed, row by row. The checks' reading of the rows
 * table: "X or under" is "≤X", "X and over" is "≥X", "under X" is "<X", "never" is "none" (the
 * spec's own words), a list of codes is printed as listed, and row 15's "see row 17" as written.
 */
export const PRINTED: Record<number, string> = {
  1: '≤50, ≥91',
  2: '≤110, ≥220',
  3: 'none',
  4: '<65',
  5: '≤11, ≥21',
  6: '≤95',
  7: 'none',
  8: 'none',
  9: 'none',
  10: 'none',
  11: 'V, P, U',
  12: '≤36.0, ≥38.1',
  13: 'none',
  14: 'none',
  15: 'see row 17',
  16: 'none',
  17: '<0.5',
  18: 'none',
  19: 'none',
  20: 'none',
  21: 'none',
};

/** Scenario 8 (and rows 4 and 17): values that are marked, and values that are not. */
export const EDGES: { key: string; marked: (number | string)[]; notMarked: (number | string)[] }[] = [
  { key: 'heartRate', marked: [50, 91, 0, 300], notMarked: [51, 90] },
  { key: 'systolicBp', marked: [110, 220], notMarked: [111, 219] },
  { key: 'map', marked: [64, 0], notMarked: [65, 100] },
  { key: 'respiratoryRate', marked: [11, 21], notMarked: [12, 20] },
  { key: 'spo2', marked: [95, 70], notMarked: [96, 100] },
  { key: 'consciousness', marked: ['V', 'P', 'U'], notMarked: ['A'] },
  { key: 'temperature', marked: [36.0, 38.1], notMarked: [36.1, 38.0] },
  { key: 'urinePerKg', marked: [0.4999, 0.37, 0], notMarked: [0.5, 0.51, 2] },
];

/** Scenario 8: rows never marked, with values across their limits. */
export const NEVER: { key: string; values: (number | string)[] }[] = [
  { key: 'diastolicBp', values: [0, 20, 52, 150, 300] },
  { key: 'respiratorySupport', values: ['Air', 'NC', 'Mask', 'NRB', 'HFNC', 'NIV', 'IMV'] },
  { key: 'fio2', values: [21, 60, 100] },
  { key: 'oxygenFlow', values: [0, 0.5, 15, 80] },
  { key: 'peep', values: [0, 5, 40] },
  { key: 'fluidInIntravenous', values: [0, 125, 5000] },
  { key: 'fluidInOther', values: [0, 50, 5000] },
  { key: 'urineOutput', values: [0, 5, 5000] },
  { key: 'fluidOutOther', values: [0, 50, 5000] },
  { key: 'inThisHour', values: [0, 10_000] },
  { key: 'outThisHour', values: [0, 10_000] },
  { key: 'balanceThisHour', values: [-10_000, 0, 10_000] },
  { key: 'runningBalance', values: [-50_000, 0, 50_000] },
];

/** The coded rows' codes and the settings of their answers (spec, the concept table). */
export const ANSWERS: Record<string, Record<string, string>> = {
  consciousness: {
    A: 'consciousnessAlert',
    V: 'consciousnessVoice',
    P: 'consciousnessPain',
    U: 'consciousnessUnresponsive',
  },
  respiratorySupport: {
    Air: 'supportRoomAir',
    NC: 'supportNasalCannula',
    Mask: 'supportSimpleMask',
    NRB: 'supportNonRebreather',
    HFNC: 'supportHighFlow',
    NIV: 'supportNonInvasive',
    IMV: 'supportInvasive',
  },
};
