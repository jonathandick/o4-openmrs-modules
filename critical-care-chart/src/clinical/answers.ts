// Rule D1: every code of a coded row has exactly one answer setting, and every answer setting
// stands for exactly one code. The table is here; reading an answer back goes through it (D2).

export interface CodedRow {
  /** The row's own key and the concept setting of its question. */
  key: 'respiratorySupport' | 'consciousness';
  /** Code, and the setting that names the answer's concept. */
  answers: readonly (readonly [code: string, setting: string])[];
}

export const CODED_ROWS: readonly CodedRow[] = [
  {
    key: 'respiratorySupport',
    answers: [
      ['Air', 'supportRoomAir'],
      ['NC', 'supportNasalCannula'],
      ['Mask', 'supportSimpleMask'],
      ['NRB', 'supportNonRebreather'],
      ['HFNC', 'supportHighFlow'],
      ['NIV', 'supportNonInvasive'],
      ['IMV', 'supportInvasive'],
    ],
  },
  {
    key: 'consciousness',
    answers: [
      ['A', 'consciousnessAlert'],
      ['V', 'consciousnessVoice'],
      ['P', 'consciousnessPain'],
      ['U', 'consciousnessUnresponsive'],
    ],
  },
];

export const answerSettingOf = (key: string, code: string): string | undefined =>
  CODED_ROWS.find((row) => row.key === key)?.answers.find(([c]) => c === code)?.[1];

/**
 * The code of an answer given by its concept id, using the site's settings; undefined when the
 * answer is none of the row's (rule D2: the caller then shows the dictionary's own name).
 */
export function codeOfAnswer(
  key: string,
  conceptId: string,
  concepts: Readonly<Record<string, string>>,
): string | undefined {
  const row = CODED_ROWS.find((r) => r.key === key);
  return row?.answers.find(([, setting]) => concepts[setting] === conceptId && conceptId !== '')?.[0];
}
