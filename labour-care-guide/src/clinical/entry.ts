// What is refused before saving: only what cannot be a measurement (spec, "What is saved").
// These limits are limits of plausibility. They are not the Guide's and are not alerts.

/** The Guide is started at 5 cm or more (spec, rule S1). */
export const START_DILATATION = 5;

/** The widest values that can be a measurement, by row. Not from the Guide. */
export const PLAUSIBLE: Readonly<Record<string, { min: number; max: number; whole: boolean }>> = {
  baselineFhr: { min: 0, max: 300, whole: true },
  pulse: { min: 0, max: 300, whole: true },
  systolicBp: { min: 0, max: 300, whole: true },
  diastolicBp: { min: 0, max: 300, whole: true },
  /** One decimal: 36.9. */
  temperature: { min: 25, max: 45, whole: false },
  contractionsPer10Min: { min: 0, max: 10, whole: true },
  contractionDuration: { min: 0, max: 300, whole: true },
  cervix: { min: 5, max: 10, whole: true },
};

export type Refusal = 'notANumber' | 'notWhole' | 'outOfRange';

/**
 * Reads what was typed for a number row. An empty field is no observation at all:
 * `{ empty: true }`, and nothing is saved for it.
 */
export function readNumber(
  key: string,
  typed: string,
): { empty: true } | { value: number } | { refused: Refusal; min: number; max: number } {
  const text = typed.trim();
  if (text === '') return { empty: true };
  const limits = PLAUSIBLE[key];
  if (limits === undefined) throw new Error(`No limits of plausibility for ${key}`);
  const shape = limits.whole ? /^-?\d+(\.\d+)?$/ : /^-?\d+(\.\d)?$/;
  if (!shape.test(text)) return { refused: 'notANumber', ...limits };
  const value = Number(text);
  if (limits.whole && !Number.isInteger(value)) return { refused: 'notWhole', ...limits };
  if (value < limits.min || value > limits.max) return { refused: 'outOfRange', ...limits };
  return { value };
}

/** Whether a record may be started with this dilatation at diagnosis. */
export function mayStart(dilatation: number): boolean {
  return Number.isInteger(dilatation) && dilatation >= START_DILATATION && dilatation <= 10;
}

export type TimeRefusal = 'inTheFuture' | 'beforeActiveLabour';

/**
 * A time of observation is refused when it is after now or before active labour was diagnosed.
 * Times are milliseconds since 1970. It is compared by the minute, since that is what is typed.
 */
export function refuseTime(
  observedAt: number,
  now: number,
  activeLabourDiagnosedAt?: number,
): TimeRefusal | undefined {
  const minute = (time: number) => Math.floor(time / 60000);
  if (minute(observedAt) > minute(now)) return 'inTheFuture';
  if (activeLabourDiagnosedAt !== undefined && minute(observedAt) < minute(activeLabourDiagnosedAt))
    return 'beforeActiveLabour';
  return undefined;
}
