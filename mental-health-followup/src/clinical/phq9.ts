// PHQ-9 (spec rules P1 to P6). Pure: values in, values out.
export type ItemScore = 0 | 1 | 2 | 3 | null;
export type Band = 'minimal' | 'mild' | 'moderate' | 'moderatelySevere' | 'severe';

/** P3: the bands, one line each (Kroenke 2001; not verified by the project owner). */
export const PHQ9_BANDS: Array<{ rule: 'P3'; min: number; max: number; band: Band }> = [
  { rule: 'P3', min: 0, max: 4, band: 'minimal' },
  { rule: 'P3', min: 5, max: 9, band: 'mild' },
  { rule: 'P3', min: 10, max: 14, band: 'moderate' },
  { rule: 'P3', min: 15, max: 19, band: 'moderatelySevere' },
  { rule: 'P3', min: 20, max: 27, band: 'severe' },
];

/** P2: the sum of the nine items, or `null` unless all nine are answered. */
export function phq9Total(items: ItemScore[]): number | null {
  if (items.length !== 9) return null;
  let sum = 0;
  for (const item of items) {
    if (item === null || item === undefined) return null;
    sum += item;
  }
  return sum;
}

/** P2: the sum of the items when all nine are answered, else the saved total, else not scored. */
export function sessionScore(input: { items: ItemScore[]; savedTotal: number | null }): number | null {
  const sum = phq9Total(input.items);
  if (sum !== null) return sum;
  return typeof input.savedTotal === 'number' && Number.isFinite(input.savedTotal) ? input.savedTotal : null;
}

/** P3: the band of a score; `null` for no score or one outside 0 to 27. */
export function phq9Band(score: number | null): Band | null {
  if (score === null || !Number.isFinite(score)) return null;
  return PHQ9_BANDS.find((b) => score >= b.min && score <= b.max)?.band ?? null;
}

/** P6: item 9 is positive when answered 1, 2 or 3. */
export function itemNinePositive(score: ItemScore): boolean {
  return score === 1 || score === 2 || score === 3;
}

/** P4 and P5: the change since the baseline, within one episode. */
export function changeSinceBaseline(input: {
  baseline: number | null;
  latest: number | null;
  scoredSessions: number;
}): { points: number; percent: number | null; outcome: 'response' | 'remission' | null } | null {
  const { baseline, latest, scoredSessions } = input;
  if (scoredSessions < 2 || baseline === null || latest === null) return null;
  const points = latest - baseline;
  // Per cent of the baseline, to the nearest whole number, halves away from zero, sign kept.
  let percent: number | null = null;
  if (baseline > 0) {
    const rounded = Math.round((Math.abs(points) * 100) / baseline);
    percent = points < 0 ? -rounded : rounded;
    if (percent === 0) percent = 0;
  }
  let outcome: 'response' | 'remission' | null = null;
  if (baseline >= 10) {
    if (latest < 5) outcome = 'remission';
    else if (latest * 2 <= baseline) outcome = 'response';
  }
  return { points, percent, outcome };
}
