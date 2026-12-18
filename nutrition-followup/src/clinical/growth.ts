// Rules W1 to W3: the weight change, the average gain and the suggested ration. Worked in whole
// numbers (weights in tenths of a kilogram) so that a rounding error of floating point never
// moves a result.

const tenths = (kg: number) => Math.round(kg * 10);

/** W1. The weight less the weight before it, kg to one decimal; `null` with no weight before. */
export function weightChange(weightKg: number, previousKg: number | null): number | null {
  if (previousKg === null) return null;
  return (tenths(weightKg) - tenths(previousKg)) / 10;
}

/**
 * W2. The average gain since admission in g/kg/day, rounded half away from zero to one decimal;
 * `null` when the two dates are the same day.
 */
export function averageGain(input: { weightKg: number; date: string; admissionKg: number; admissionDate: string }): number | null {
  const days = Math.round(
    (Date.UTC(...ymd(input.date)) - Date.UTC(...ymd(input.admissionDate))) / 86_400_000,
  );
  if (days === 0) return null;
  const a10 = tenths(input.admissionKg);
  const numerator = (tenths(input.weightKg) - a10) * 10_000;
  const denominator = a10 * days;
  // numerator / denominator is the gain in tenths of g/kg/day; round it half away from zero.
  const sign = numerator < 0 !== denominator < 0 ? -1 : 1;
  const n = Math.abs(numerator);
  const d = Math.abs(denominator);
  const rounded = Math.floor((2 * n + d) / (2 * d));
  return rounded === 0 ? 0 : (sign * rounded) / 10;
}

function ymd(day: string): [number, number, number] {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number) as [number, number, number];
  return [y, m - 1, d];
}

/** W3. `ceil(weight × kcal per kg per day × days ÷ kcal per sachet)` sachets, from the weight in tenths. */
export function suggestedSachets(input: { weightKg: number; kcalPerKgPerDay: number; kcalPerSachet: number; days: number }): number {
  const numerator = tenths(input.weightKg) * input.kcalPerKgPerDay * input.days;
  const denominator = 10 * input.kcalPerSachet;
  return Math.ceil(numerator / denominator);
}
