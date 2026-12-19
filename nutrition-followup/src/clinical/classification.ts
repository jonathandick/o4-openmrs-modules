// Rules K0 to K6: the classification at admission and the place of care, from MUAC, oedema and,
// where the table asks, the appetite test and the medical complications. One table, in the order
// it is read; the first line that applies decides. Not verified by the project owner (spec,
// "Clinical choices made for the demonstration": C2 to C5).

export type Oedema = 'none' | 'plus1' | 'plus2' | 'plus3';
export type Classification = 'sam' | 'mam' | 'notMalnourished';
export type Care = 'outpatient' | 'inpatient';

export interface AdmissionLine {
  rule: string;
  when: string;
  classification: Classification;
  care: Care | null;
  admit: boolean;
}

/** K1 to K6 (K0, nothing given yet, is the empty case of `classify`). */
export const ADMISSION_TABLE: AdmissionLine[] = [
  { rule: 'K1', when: 'Oedema +++ (whatever the MUAC)', classification: 'sam', care: 'inpatient', admit: false },
  { rule: 'K2', when: 'SAM criteria; appetite or complications not yet answered', classification: 'sam', care: null, admit: false },
  { rule: 'K3', when: 'SAM criteria; appetite failed, or complications Yes', classification: 'sam', care: 'inpatient', admit: false },
  { rule: 'K4', when: 'SAM criteria; appetite passed and complications No', classification: 'sam', care: 'outpatient', admit: true },
  { rule: 'K5', when: 'MUAC 115 to 124 mm, no oedema', classification: 'mam', care: null, admit: false },
  { rule: 'K6', when: 'MUAC 125 mm or more, no oedema', classification: 'notMalnourished', care: null, admit: false },
];

const line = (rule: string): AdmissionLine => {
  const found = ADMISSION_TABLE.find((l) => l.rule === rule);
  if (found === undefined) throw new Error(`No admission rule ${rule}`);
  return found;
};

export interface ClassifyInput {
  muacMm: number | null;
  oedema: Oedema | null;
  appetite: 'passed' | 'failed' | null;
  complications: boolean | null;
}

export interface Classified {
  rule: 'K0' | 'K1' | 'K2' | 'K3' | 'K4' | 'K5' | 'K6';
  classification: Classification | null;
  care: Care | null;
  admit: boolean;
  /** The criteria named on the page: `muac` under 115 mm, `oedema` for any oedema. */
  criteria: Array<'muac' | 'oedema'>;
  /** The questions to show (K2 to K4 only). */
  ask: Array<'appetite' | 'complications'>;
}

export function classify({ muacMm, oedema, appetite, complications }: ClassifyInput): Classified {
  if (muacMm === null || oedema === null) {
    return { rule: 'K0', classification: null, care: null, admit: false, criteria: [], ask: [] };
  }
  const criteria: Array<'muac' | 'oedema'> = [];
  if (muacMm < 115) criteria.push('muac');
  if (oedema !== 'none') criteria.push('oedema');
  const done = (rule: Classified['rule'], ask: Classified['ask'] = []): Classified => {
    const l = line(rule);
    return { rule, classification: l.classification, care: l.care, admit: l.admit, criteria, ask };
  };
  if (oedema === 'plus3') return done('K1');
  const sam = muacMm < 115 || oedema === 'plus1' || oedema === 'plus2';
  if (sam) {
    const ask: Classified['ask'] = ['appetite', 'complications'];
    if (appetite === null || complications === null) {
      // A failed appetite test or a complication already decides: nothing more to ask.
      if (appetite === 'failed' || complications === true) return done('K3', ask);
      return done('K2', ask);
    }
    if (appetite === 'failed' || complications) return done('K3', ask);
    return done('K4', ask);
  }
  return done(muacMm < 125 ? 'K5' : 'K6');
}
