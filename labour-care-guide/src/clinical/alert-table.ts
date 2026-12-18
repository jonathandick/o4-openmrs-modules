// The Guide's alert values: ONE table, and the only place they are written (spec, rule 2).
//
// Every line carries the row number of the spec's table "Observations and alerts"
// (specs/labour-care-guide.md) and that row's own words, copied by a script from the spec, not
// typed. `rule` is the same alert in a form the functions of this folder work out, and
// `printed` is the short form the screen shows in its "Alert" column, as on the paper Guide.
// Nothing here may be changed without the spec's table changing first.

/** How an alert is worked out from one value. */
export type AlertRule =
  | {
      kind: 'number';
      /** Alert when the value is under this. */
      below?: number;
      /** Alert when the value is this or under. */
      atOrBelow?: number;
      /** Alert when the value is this or over. */
      atOrAbove?: number;
      /** Alert when the value is over this. */
      above?: number;
    }
  | { kind: 'coded'; values: readonly string[]; alertValues: readonly string[] }
  /** The cervix: no single value alerts; see TIME_RULES, C1 to C5. */
  | { kind: 'timeAtOneDilatation' }
  /** Descent: the Guide gives no alert value. */
  | { kind: 'never'; values: readonly string[] };

export type Section = 'supportiveCare' | 'baby' | 'woman' | 'labourProgress';

export interface AlertTableLine {
  /** The row number in the spec's table, 1 to 20. */
  row: number;
  /** The module's name for the row, used in code, settings and on the page. */
  key: string;
  section: Section;
  /** The spec's words, column by column. */
  observation: string;
  recordedAs: string;
  howOftenFirstStage: string;
  howOftenSecondStage: string;
  alertWhen: string;
  source: string;
  rule: AlertRule;
  /** What the screen's "Alert" column shows for this row. */
  printed: string;
}

export const ALERT_TABLE: readonly AlertTableLine[] = [
  {
    row: 1,
    key: "companion",
    section: "supportiveCare",
    observation: "Companion",
    recordedAs: "Y, N, D (woman declines)",
    howOftenFirstStage: "every hour",
    howOftenSecondStage: "not stated",
    alertWhen: "N",
    source: "Table 3; Fig. 1",
    rule: { kind: 'coded', values: ['Y', 'N', 'D'], alertValues: ['N'] },
    printed: "N",
  },
  {
    row: 2,
    key: "painRelief",
    section: "supportiveCare",
    observation: "Pain relief",
    recordedAs: "Y, N, D",
    howOftenFirstStage: "every hour",
    howOftenSecondStage: "not stated",
    alertWhen: "N",
    source: "Table 3; Fig. 1",
    rule: { kind: 'coded', values: ['Y', 'N', 'D'], alertValues: ['N'] },
    printed: "N",
  },
  {
    row: 3,
    key: "oralFluid",
    section: "supportiveCare",
    observation: "Oral fluid",
    recordedAs: "Y, N, D",
    howOftenFirstStage: "every hour",
    howOftenSecondStage: "not stated",
    alertWhen: "N",
    source: "Table 3; Fig. 1",
    rule: { kind: 'coded', values: ['Y', 'N', 'D'], alertValues: ['N'] },
    printed: "N",
  },
  {
    row: 4,
    key: "posture",
    section: "supportiveCare",
    observation: "Posture",
    recordedAs: "SP (supine), MO (mobile)",
    howOftenFirstStage: "every hour",
    howOftenSecondStage: "not stated",
    alertWhen: "SP",
    source: "Table 3; Fig. 1",
    rule: { kind: 'coded', values: ['SP', 'MO'], alertValues: ['SP'] },
    printed: "SP",
  },
  {
    row: 5,
    key: "baselineFhr",
    section: "baby",
    observation: "Baseline FHR",
    recordedAs: "beats per minute",
    howOftenFirstStage: "every 30 minutes",
    howOftenSecondStage: "every 5 minutes",
    alertWhen: "under 110, or 160 and over",
    source: "Table 4; Fig. 1",
    rule: { kind: 'number', below: 110, atOrAbove: 160 },
    printed: "<110, ≥160",
  },
  {
    row: 6,
    key: "fhrDeceleration",
    section: "baby",
    observation: "FHR deceleration",
    recordedAs: "N (none), E (early), L (late), V (variable)",
    howOftenFirstStage: "every 30 minutes",
    howOftenSecondStage: "every 5 minutes",
    alertWhen: "L",
    source: "Table 4; Fig. 1",
    rule: { kind: 'coded', values: ['N', 'E', 'L', 'V'], alertValues: ['L'] },
    printed: "L",
  },
  {
    row: 7,
    key: "amnioticFluid",
    section: "baby",
    observation: "Amniotic fluid",
    recordedAs: "I (intact), C (clear), M+, M++, M+++ (meconium), B (blood-stained)",
    howOftenFirstStage: "at each vaginal examination, every 4 hours",
    howOftenSecondStage: "not stated",
    alertWhen: "M+++, or B",
    source: "Table 4; Fig. 1",
    rule: { kind: 'coded', values: ['I', 'C', 'M+', 'M++', 'M+++', 'B'], alertValues: ['M+++', 'B'] },
    printed: "M+++, B",
  },
  {
    row: 8,
    key: "fetalPosition",
    section: "baby",
    observation: "Fetal position",
    recordedAs: "A (occiput anterior), P (posterior), T (transverse)",
    howOftenFirstStage: "at each vaginal examination, every 4 hours",
    howOftenSecondStage: "not stated",
    alertWhen: "P, or T",
    source: "Table 4; Fig. 1",
    rule: { kind: 'coded', values: ['A', 'P', 'T'], alertValues: ['P', 'T'] },
    printed: "P, T",
  },
  {
    row: 9,
    key: "caput",
    section: "baby",
    observation: "Caput",
    recordedAs: "0, +, ++, +++",
    howOftenFirstStage: "at each vaginal examination, every 4 hours",
    howOftenSecondStage: "not stated",
    alertWhen: "+++",
    source: "Table 4; Fig. 1",
    rule: { kind: 'coded', values: ['0', '+', '++', '+++'], alertValues: ['+++'] },
    printed: "+++",
  },
  {
    row: 10,
    key: "moulding",
    section: "baby",
    observation: "Moulding",
    recordedAs: "0, +, ++, +++",
    howOftenFirstStage: "at each vaginal examination, every 4 hours",
    howOftenSecondStage: "not stated",
    alertWhen: "+++",
    source: "Table 4; Fig. 1",
    rule: { kind: 'coded', values: ['0', '+', '++', '+++'], alertValues: ['+++'] },
    printed: "+++",
  },
  {
    row: 11,
    key: "pulse",
    section: "woman",
    observation: "Pulse",
    recordedAs: "beats per minute",
    howOftenFirstStage: "every 4 hours",
    howOftenSecondStage: "not stated",
    alertWhen: "under 60, or 120 and over",
    source: "Table 5; Fig. 1",
    rule: { kind: 'number', below: 60, atOrAbove: 120 },
    printed: "<60, ≥120",
  },
  {
    row: 12,
    key: "systolicBp",
    section: "woman",
    observation: "Systolic blood pressure",
    recordedAs: "mmHg",
    howOftenFirstStage: "every 4 hours",
    howOftenSecondStage: "not stated",
    alertWhen: "under 80, or 140 and over",
    source: "Table 5; Fig. 1",
    rule: { kind: 'number', below: 80, atOrAbove: 140 },
    printed: "<80, ≥140",
  },
  {
    row: 13,
    key: "diastolicBp",
    section: "woman",
    observation: "Diastolic blood pressure",
    recordedAs: "mmHg",
    howOftenFirstStage: "every 4 hours",
    howOftenSecondStage: "not stated",
    alertWhen: "90 and over",
    source: "Table 5; Fig. 1",
    rule: { kind: 'number', atOrAbove: 90 },
    printed: "≥90",
  },
  {
    row: 14,
    key: "temperature",
    section: "woman",
    observation: "Temperature",
    recordedAs: "°C, one decimal",
    howOftenFirstStage: "every 4 hours",
    howOftenSecondStage: "not stated",
    alertWhen: "under 35.0, or 37.5 and over",
    source: "Table 5; Fig. 1",
    rule: { kind: 'number', below: 35.0, atOrAbove: 37.5 },
    printed: "<35.0, ≥37.5",
  },
  {
    row: 15,
    key: "urineProtein",
    section: "woman",
    observation: "Urine protein",
    recordedAs: "negative, trace, +, ++, +++, ++++",
    howOftenFirstStage: "every 4 hours, or each time the woman voids",
    howOftenSecondStage: "not stated",
    alertWhen: "++ or more",
    source: "Table 5; Fig. 1",
    rule: { kind: 'coded', values: ['negative', 'trace', '+', '++', '+++', '++++'], alertValues: ['++', '+++', '++++'] },
    printed: "P++",
  },
  {
    row: 16,
    key: "urineAcetone",
    section: "woman",
    observation: "Urine acetone",
    recordedAs: "negative, trace, +, ++, +++, ++++",
    howOftenFirstStage: "every 4 hours, or each time the woman voids",
    howOftenSecondStage: "not stated",
    alertWhen: "++ or more",
    source: "Table 5; Fig. 1",
    rule: { kind: 'coded', values: ['negative', 'trace', '+', '++', '+++', '++++'], alertValues: ['++', '+++', '++++'] },
    printed: "A++",
  },
  {
    row: 17,
    key: "contractionsPer10Min",
    section: "labourProgress",
    observation: "Contractions per 10 min",
    recordedAs: "a whole number",
    howOftenFirstStage: "every 30 minutes",
    howOftenSecondStage: "at least every 15 minutes",
    alertWhen: "2 or fewer, or more than 5",
    source: "Table 6; Fig. 1",
    rule: { kind: 'number', atOrBelow: 2, above: 5 },
    printed: "≤2, >5",
  },
  {
    row: 18,
    key: "contractionDuration",
    section: "labourProgress",
    observation: "Duration of contractions",
    recordedAs: "seconds",
    howOftenFirstStage: "every 30 minutes",
    howOftenSecondStage: "at least every 15 minutes",
    alertWhen: "under 20, or over 60",
    source: "Table 6; Fig. 1",
    rule: { kind: 'number', below: 20, above: 60 },
    printed: "<20, >60",
  },
  {
    row: 19,
    key: "cervix",
    section: "labourProgress",
    observation: "Cervix",
    recordedAs: "whole centimetres, 5 to 10",
    howOftenFirstStage: "every 4 hours unless otherwise indicated",
    howOftenSecondStage: "not recorded",
    alertWhen: "see rules C1 to C6",
    source: "Table 6; Fig. 1",
    rule: { kind: 'timeAtOneDilatation' },
    printed: "5 ≥6h · 6 ≥5h · 7 ≥3h · 8 ≥2.5h · 9 ≥2h",
  },
  {
    row: 20,
    key: "descent",
    section: "labourProgress",
    observation: "Descent",
    recordedAs: "fifths of the head above the pelvic brim: 5/5 to 0/5",
    howOftenFirstStage: "every 4 hours, before vaginal examination",
    howOftenSecondStage: "left to judgement",
    alertWhen: "**never**: \"There are no reference thresholds for this observation\"",
    source: "Table 6",
    rule: { kind: 'never', values: ['5/5', '4/5', '3/5', '2/5', '1/5', '0/5'] },
    printed: "none",
  },
];

/** One line of the spec's table "Time at one dilatation". */
export interface TimeRuleLine {
  /** The rule's number in the spec, C1 to C6. */
  rule: string;
  /** The spec's words. */
  text: string;
  source: string;
  /** C1 to C5: the dilatation in centimetres and the hours at it that alert. */
  dilatation?: number;
  hours?: number;
  /** C6: hours from the start of the second stage, by parity. */
  hoursNulliparous?: number;
  hoursMultiparous?: number;
}

export const TIME_RULES: readonly TimeRuleLine[] = [
  { rule: "C1", text: "Alert when dilatation remains at 5 cm for 6 or more hours.", source: "Table 6; Fig. 1", dilatation: 5, hours: 6 },
  { rule: "C2", text: "Alert when dilatation remains at 6 cm for 5 or more hours.", source: "Table 6; Fig. 1", dilatation: 6, hours: 5 },
  { rule: "C3", text: "Alert when dilatation remains at 7 cm for 3 or more hours.", source: "Table 6; Fig. 1", dilatation: 7, hours: 3 },
  { rule: "C4", text: "Alert when dilatation remains at 8 cm for 2.5 or more hours.", source: "Table 6; Fig. 1", dilatation: 8, hours: 2.5 },
  { rule: "C5", text: "Alert when dilatation remains at 9 cm for 2 or more hours.", source: "Table 6; Fig. 1", dilatation: 9, hours: 2 },
  { rule: "C6", text: "Second stage: alert when birth is not completed 3 hours from its start in a nulliparous woman, 2 hours in a multiparous woman.", source: "Table 6", hoursNulliparous: 3, hoursMultiparous: 2 },
];

/** The Guide's one instruction for any alert, in its own words. */
export const GUIDE_INSTRUCTION =
  'Alert the senior midwife or doctor and record the assessment and action taken';
