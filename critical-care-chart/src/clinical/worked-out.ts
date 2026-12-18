// The worked-out values (rows 4 and 17 to 21). None is ever saved.
import { columnOf, dayColumns, fluidDayOf, localMinute } from './time.ts';

/**
 * MAP (row 4): (systolic + 2 × diastolic) ÷ 3, rounded to the nearest whole number, halves up.
 * Done in whole sixths so that no floating-point sum can move a half.
 */
export function meanArterialPressure(systolic: number, diastolic: number): number {
  return Math.floor((2 * (systolic + 2 * diastolic) + 3) / 6);
}

export interface UrinePerKg {
  /** Before rounding: what is compared with 0.5. */
  exact: number;
  /** Rounded down to two decimals: what is shown. */
  shown: number;
  /** The same, written with two decimals: "0.37". */
  text: string;
}

/**
 * Row 17: the clock hour's urine ÷ the chart's weight, shown rounded down to two decimals.
 * Undefined when there is no weight to work it out with.
 */
export function urinePerKgDetail(urineMl: number, weightKg: number | undefined): UrinePerKg | undefined {
  if (weightKg === undefined || !(weightKg > 0)) return undefined;
  const exact = urineMl / weightKg;
  // The small amount added keeps an exact 0.50 from falling to 0.49 in floating point.
  const shown = Math.floor(exact * 100 + 1e-9) / 100;
  return { exact, shown, text: shown.toFixed(2) };
}

/** Row 17 as a number: rounded down to two decimals; undefined with no weight. */
export function urinePerKgPerHour(urineMl: number, weightKg?: number | null): number | undefined {
  return urinePerKgDetail(urineMl, weightKg ?? undefined)?.shown;
}

/** What `fluidLines` reads: a volume, by the row's key, with its time of observation. */
export interface FluidObservation {
  key: string;
  value: number;
  time: number;
}

export interface FluidColumn {
  /** Row 15 summed in the column. Undefined when the column has no urine observation. */
  urine: number | undefined;
  inThisHour: number;
  outThisHour: number;
  balanceThisHour: number;
  runningBalance: number;
}

const IN_KEYS = ['fluidInIntravenous', 'fluidInOther'];
const OUT_KEYS = ['urineOutput', 'fluidOutOther'];

/**
 * Rows 17 to 21 for the fluid day that starts at `dayStart` (`YYYY-MM-DDTHH:MM`): by column, for
 * the columns that hold at least one fluid observation. The running balance is the sum of the
 * hourly balances from the day's first hour to this column, and starts at 0 each fluid day. An
 * hour with only an "in" or only an "out" still counts it (rule T2).
 */
export function fluidLines(
  observations: readonly FluidObservation[],
  dayStartAt: string | number,
): Map<string, FluidColumn> {
  const dayStart = typeof dayStartAt === 'number' ? localMinute(dayStartAt) : dayStartAt;
  const columns = dayColumns(dayStart);
  const inDay = (time: number) => fluidDayOf(time, dayStart.slice(11)) === dayStart;
  const sum = (column: string, keys: string[]) =>
    observations
      .filter((o) => keys.includes(o.key) && columnOf(o.time) === column && inDay(o.time))
      .reduce((total, o) => total + o.value, 0);
  const has = (column: string, keys?: string[]) =>
    observations.some(
      (o) => (keys ?? [...IN_KEYS, ...OUT_KEYS]).includes(o.key) && columnOf(o.time) === column && inDay(o.time),
    );
  const result = new Map<string, FluidColumn>();
  let running = 0;
  for (const column of columns) {
    if (!has(column)) continue;
    const inThisHour = sum(column, IN_KEYS);
    const outThisHour = sum(column, OUT_KEYS);
    const balanceThisHour = inThisHour - outThisHour;
    running += balanceThisHour;
    result.set(column, {
      urine: has(column, ['urineOutput']) ? sum(column, ['urineOutput']) : undefined,
      inThisHour,
      outThisHour,
      balanceThisHour,
      runningBalance: running,
    });
  }
  return result;
}

/** A signed whole number as the grid shows it: `+100`, `-55`, `+0`... `0` is written `0`. */
export function signed(n: number): string {
  return n > 0 ? `+${String(n)}` : String(n);
}
