// Amendment 3: the coded rows and their answers, descent as a number, and the dictionary's limits.
// Pure: the Guide's codes in, the names of settings out; the data folder turns a setting into the
// site's concept. Nothing here reads the backend.

/** The eleven coded rows: for each, each of the Guide's codes and the setting naming its answer. */
export const ANSWER_SETTINGS = {
  companion: { Y: 'answerYes', N: 'answerNo', D: 'answerDeclined' },
  painRelief: { Y: 'answerYes', N: 'answerNo', D: 'answerDeclined' },
  oralFluid: { Y: 'answerYes', N: 'answerNo', D: 'answerDeclined' },
  posture: { SP: 'postureSupine', MO: 'postureMobile' },
  fhrDeceleration: {
    N: 'decelerationNone',
    E: 'decelerationEarly',
    L: 'decelerationLate',
    V: 'decelerationVariable',
  },
  amnioticFluid: {
    I: 'amnioticFluidIntact',
    C: 'amnioticFluidClear',
    'M+': 'amnioticFluidMeconium1',
    'M++': 'amnioticFluidMeconium2',
    'M+++': 'amnioticFluidMeconium3',
    B: 'amnioticFluidBloodStained',
  },
  fetalPosition: { A: 'fetalPositionAnterior', P: 'fetalPositionPosterior', T: 'fetalPositionTransverse' },
  caput: { '0': 'gradeNone', '+': 'gradeOnePlus', '++': 'gradeTwoPlus', '+++': 'gradeThreePlus' },
  moulding: { '0': 'gradeNone', '+': 'gradeOnePlus', '++': 'gradeTwoPlus', '+++': 'gradeThreePlus' },
  urineProtein: {
    negative: 'urineNegative',
    trace: 'urineTrace',
    '+': 'gradeOnePlus',
    '++': 'gradeTwoPlus',
    '+++': 'gradeThreePlus',
    '++++': 'gradeFourPlus',
  },
  urineAcetone: {
    negative: 'urineNegative',
    trace: 'urineTrace',
    '+': 'gradeOnePlus',
    '++': 'gradeTwoPlus',
    '+++': 'gradeThreePlus',
    '++++': 'gradeFourPlus',
  },
} as const satisfies Record<string, Record<string, string>>;

export type CodedRowKey = keyof typeof ANSWER_SETTINGS;

/** Whether a row is saved as a coded answer. */
export const isCodedRow = (key: string): key is CodedRowKey => key in ANSWER_SETTINGS;

/** The setting that names the answer concept of a code of a row, or nothing if the row has no such code. */
export function answerSetting(key: string, code: string): string | undefined {
  if (!isCodedRow(key)) return undefined;
  const row: Record<string, string> = ANSWER_SETTINGS[key];
  return Object.hasOwn(row, code) ? row[code] : undefined;
}

/**
 * D1, the way back: the code a row's answer setting stands for, or nothing when the setting is
 * none of the row's. Two codes of a row never share a setting, so there is one at most.
 */
export function codeOfSetting(key: string, setting: string): string | undefined {
  if (!isCodedRow(key)) return undefined;
  return Object.entries<string>(ANSWER_SETTINGS[key]).find(([, name]) => name === setting)?.[0];
}

const DESCENT = /^([0-5])\/5$/;

/** Descent as the number of fifths palpable: "3/5" is 3. */
export function descentNumber(code: string): number {
  const match = DESCENT.exec(code);
  if (match === null) throw new Error(`Not a descent: ${code}`);
  return Number(match[1]);
}

/** A number of fifths as the Guide writes it: 3 is "3/5". */
export function descentCode(fifths: number): string {
  if (!Number.isInteger(fifths) || fifths < 0 || fifths > 5) throw new Error(`Not a descent: ${String(fifths)}`);
  return `${String(fifths)}/5`;
}

/** Whether a number is a descent of the Guide: a whole number 0 to 5. */
export const isDescent = (value: number): boolean => Number.isInteger(value) && value >= 0 && value <= 5;

/** Limits the site's dictionary sets for a number concept; a limit that is not set is left out. */
export interface DictionaryLimits {
  low?: number | undefined;
  high?: number | undefined;
}

/** Rule D3: true when the value is outside limits that are set. */
export function outsideDictionary(value: number, limits: DictionaryLimits): boolean {
  return (
    (limits.low !== undefined && value < limits.low) || (limits.high !== undefined && value > limits.high)
  );
}
