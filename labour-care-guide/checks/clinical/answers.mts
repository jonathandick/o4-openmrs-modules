// Amendment 3, as these checks read it: for each of the eleven coded rows, each of the Guide's
// codes and the setting that names its answer concept; the CIEL concept each setting is, where the
// amendment says it is one. Written from the amendment's tables ("The concept for every setting",
// "What a site must now set"), not from the module. Nothing from the module is imported: the browser
// checks and the set-up's check (../set-up/) use it too. The one import says where the set-up is.
import '../set-up/find-set-up.mts';

/** The eleven coded rows, by their key in ALERT_TABLE, with their row number in the spec's table. */
export const CODED_ROWS = {
  companion: 1,
  painRelief: 2,
  oralFluid: 3,
  posture: 4,
  fhrDeceleration: 6,
  amnioticFluid: 7,
  fetalPosition: 8,
  caput: 9,
  moulding: 10,
  urineProtein: 15,
  urineAcetone: 16,
} as const;
export type CodedKey = keyof typeof CODED_ROWS;

const yesNoDeclined = { Y: 'answerYes', N: 'answerNo', D: 'answerDeclined' };
const grade = { '0': 'gradeNone', '+': 'gradeOnePlus', '++': 'gradeTwoPlus', '+++': 'gradeThreePlus' };
const urine = {
  negative: 'urineNegative',
  trace: 'urineTrace',
  '+': 'gradeOnePlus',
  '++': 'gradeTwoPlus',
  '+++': 'gradeThreePlus',
  '++++': 'gradeFourPlus',
};

/** Each code of each coded row, in the order the Guide gives them, and its answer setting. */
export const EXPECTED_ANSWERS: Record<CodedKey, Record<string, string>> = {
  companion: yesNoDeclined,
  painRelief: yesNoDeclined,
  oralFluid: yesNoDeclined,
  posture: { SP: 'postureSupine', MO: 'postureMobile' },
  fhrDeceleration: { N: 'decelerationNone', E: 'decelerationEarly', L: 'decelerationLate', V: 'decelerationVariable' },
  amnioticFluid: {
    I: 'amnioticFluidIntact',
    C: 'amnioticFluidClear',
    'M+': 'amnioticFluidMeconium1',
    'M++': 'amnioticFluidMeconium2',
    'M+++': 'amnioticFluidMeconium3',
    B: 'amnioticFluidBloodStained',
  },
  fetalPosition: { A: 'fetalPositionAnterior', P: 'fetalPositionPosterior', T: 'fetalPositionTransverse' },
  caput: grade,
  moulding: grade,
  urineProtein: urine,
  urineAcetone: urine,
};

/** The codes that alert, by the approved table (rows 15 and 16 as amendment 3 has them). */
export const ALERT_CODES: Record<CodedKey, string[]> = {
  companion: ['N'],
  painRelief: ['N'],
  oralFluid: ['N'],
  posture: ['SP'],
  fhrDeceleration: ['L'],
  amnioticFluid: ['M+++', 'B'],
  fetalPosition: ['P', 'T'],
  caput: ['+++'],
  moulding: ['+++'],
  urineProtein: ['++', '+++', '++++'],
  urineAcetone: ['++', '+++', '++++'],
};

/** The 26 settings amendment 3 adds ("What a site must now set"). */
export const NEW_SETTINGS = [
  'answerYes', 'answerNo', 'answerDeclined',
  'postureSupine', 'postureMobile',
  'decelerationNone', 'decelerationEarly', 'decelerationLate', 'decelerationVariable',
  'amnioticFluidIntact', 'amnioticFluidClear', 'amnioticFluidMeconium1', 'amnioticFluidMeconium2',
  'amnioticFluidMeconium3', 'amnioticFluidBloodStained',
  'fetalPositionAnterior', 'fetalPositionPosterior', 'fetalPositionTransverse',
  'gradeNone', 'gradeOnePlus', 'gradeTwoPlus', 'gradeThreePlus', 'gradeFourPlus',
  'urineNegative', 'urineTrace',
  'disposition',
] as const;

/** The 43 concept settings that were there before amendment 3 (names kept). */
export const OLD_SETTINGS = [
  'activeLabourDiagnosed', 'parity', 'labourOnset', 'labourOnsetSpontaneous', 'labourOnsetInduced',
  'rupturedMembranes', 'membranesNotRuptured', 'membranesRuptured', 'membranesUnknown',
  'rupturedMembranesAt', 'riskFactors', 'baselineFhr', 'contractionsPer10Min', 'cervicalDilatation',
  'companion', 'painRelief', 'oralFluid', 'posture', 'fhrDeceleration', 'amnioticFluid',
  'fetalPosition', 'caput', 'moulding', 'pulse', 'systolicBp', 'diastolicBp', 'temperature',
  'urineProtein', 'urineAcetone', 'contractionDuration', 'descent', 'assessment', 'plan',
  'pushingBegan', 'labourRecordEnded', 'recordEndedSpontaneousVaginalBirth',
  'recordEndedAssistedVaginalBirth', 'recordEndedCaesareanBirth', 'recordEndedTransferred',
  'birthRecorded', 'transferredAt', 'transferredTo', 'voidedObservation',
] as const;

/** A CIEL number's id in an OpenMRS dictionary: the number followed by "A"s to 36 characters. */
export const cielId = (n: number): string => String(n).padEnd(36, 'A');

/** Ids the amendment writes out, in place of the padded number. */
const WRITTEN_OUT: Record<number, string> = {
  168727: '4d97b5e9-c5d5-47f3-9a0c-a80d349c2e4a',
  168728: '373cd129-d4e0-41d9-9a96-c46999a4d200',
  168729: 'dde32d78-e897-4838-90df-15e8d3b9872c',
  170029: '77a95a19-8eb0-4b93-8be2-a42f5754771d',
};
export const idOfCiel = (n: number): string => WRITTEN_OUT[n] ?? cielId(n);

/**
 * The settings the amendment points at a CIEL concept, and its number. The other settings name a
 * concept of the site's own.
 */
export const CIEL_OF_SETTING: Record<string, number> = {
  parity: 1053,
  rupturedMembranes: 164900,
  membranesNotRuptured: 164899,
  membranesRuptured: 127244,
  membranesUnknown: 1067,
  rupturedMembranesAt: 160710,
  baselineFhr: 1440,
  contractionsPer10Min: 166529,
  cervicalDilatation: 162261,
  amnioticFluid: 163446,
  moulding: 166527,
  pulse: 5087,
  systolicBp: 5085,
  diastolicBp: 5086,
  temperature: 5088,
  urineProtein: 1875,
  urineAcetone: 161442,
  descent: 166528,
  assessment: 170029,
  plan: 163104,
  labourRecordEnded: 5630,
  recordEndedSpontaneousVaginalBirth: 1170,
  recordEndedAssistedVaginalBirth: 118159,
  recordEndedCaesareanBirth: 1171,
  recordEndedTransferred: 159492,
  birthRecorded: 5599,
  transferredAt: 160649,
  transferredTo: 159495,
  answerYes: 1065,
  answerNo: 1066,
  answerDeclined: 167156,
  decelerationNone: 1107,
  decelerationLate: 167151,
  amnioticFluidIntact: 164899,
  amnioticFluidClear: 1115,
  amnioticFluidMeconium1: 168727,
  amnioticFluidMeconium2: 168728,
  amnioticFluidMeconium3: 168729,
  amnioticFluidBloodStained: 155311,
  fetalPositionAnterior: 164148,
  gradeNone: 1107,
  gradeOnePlus: 1362,
  gradeTwoPlus: 1363,
  gradeThreePlus: 1364,
  gradeFourPlus: 1365,
  urineNegative: 664,
  urineTrace: 1874,
  disposition: 159488,
};
