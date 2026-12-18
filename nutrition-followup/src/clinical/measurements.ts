// Rule M1: the values refused. Weight and height are kept to one decimal; MUAC (whole millimetres)
// and the sachets are whole numbers.

export type MeasurementField = 'weight' | 'height' | 'muac' | 'sachets';
export type MeasurementRefusal = 'range' | 'precision';

const LIMITS: Record<MeasurementField, { min: number; max: number; decimals: 0 | 1 }> = {
  weight: { min: 1, max: 30, decimals: 1 },
  height: { min: 45, max: 120, decimals: 1 },
  muac: { min: 70, max: 200, decimals: 0 },
  sachets: { min: 0, max: 100, decimals: 0 },
};

/** `null` when the value is acceptable; `range` when outside its limits; `precision` when it has too many decimals. */
export function measurementRefusal(field: MeasurementField, value: number): MeasurementRefusal | null {
  const { min, max, decimals } = LIMITS[field];
  if (!Number.isFinite(value) || value < min || value > max) return 'range';
  const scaled = value * 10 ** decimals;
  if (Math.abs(scaled - Math.round(scaled)) > 1e-9) return 'precision';
  return null;
}
