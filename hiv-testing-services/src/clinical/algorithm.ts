// The testing algorithm: a two-test serial algorithm (choice C1). The final result is worked out
// from the screening and the confirmatory rapid test and never typed. The table is the spec's
// ("The clinical rules"), one line per rule, so a clinician can read the two side by side.

export type TestResult = 'reactive' | 'nonReactive' | 'invalid';
export type FinalResult = 'positive' | 'negative' | 'inconclusive';
export type NextStep = 'confirmatory' | 'repeatScreening' | 'repeatConfirmatory';

export interface AlgorithmLine {
  rule: string;
  /** `null`: not yet chosen. */
  screening: TestResult | null;
  /** `null`: not chosen yet, or not asked; `'any'`: not asked, whatever it holds. */
  confirmatory: TestResult | 'any' | null;
  /** `null`: no final result (yet). */
  final: FinalResult | null;
  next: NextStep | null;
}

export const ALGORITHM_TABLE: readonly AlgorithmLine[] = [
  // A0: nothing chosen yet.
  { rule: 'A0', screening: null, confirmatory: 'any', final: null, next: null },
  // A1: a non-reactive screening test is negative; no confirmatory test is asked.
  { rule: 'A1', screening: 'nonReactive', confirmatory: null, final: 'negative', next: null },
  // A2: reactive, the confirmatory test not chosen yet: do it.
  { rule: 'A2', screening: 'reactive', confirmatory: null, final: null, next: 'confirmatory' },
  // A3: both reactive.
  { rule: 'A3', screening: 'reactive', confirmatory: 'reactive', final: 'positive', next: null },
  // A4: reactive, then non-reactive: inconclusive (retest after 14 days, rule S4).
  { rule: 'A4', screening: 'reactive', confirmatory: 'nonReactive', final: 'inconclusive', next: null },
  // A5: an invalid screening test is repeated.
  { rule: 'A5', screening: 'invalid', confirmatory: 'any', final: null, next: 'repeatScreening' },
  // A6: reactive, then an invalid confirmatory test: that test is repeated.
  { rule: 'A6', screening: 'reactive', confirmatory: 'invalid', final: null, next: 'repeatConfirmatory' },
];

/**
 * Works the final result out. A confirmatory value given when the screening result is not
 * `reactive` is ignored.
 */
export function finalResult(input: {
  screening: TestResult | null;
  confirmatory: TestResult | null;
}): { final: FinalResult | null; next: NextStep | null; rule: string } {
  const screening = input.screening;
  const confirmatory = screening === 'reactive' ? input.confirmatory : null;
  const line = ALGORITHM_TABLE.find(
    (l) =>
      l.screening === screening &&
      (l.confirmatory === 'any' || l.confirmatory === (screening === 'reactive' ? confirmatory : null)),
  );
  // The table covers every combination; this only satisfies the type.
  if (line === undefined) return { final: null, next: null, rule: 'A0' };
  return { final: line.final, next: line.next, rule: line.rule };
}
