// What a typed value is: empty, a number of the row's kind inside both sets of limits, or refused
// with the reason. The module's own wide limits and the site dictionary's absolute limits both
// apply, and the narrower wins (spec, "The rows" and rule D3). A value is never refused for being
// out of range in the clinical sense.
import { lineOf } from './rows-table.ts';

/** The limits of a number concept in the site's dictionary, read when the form opens. */
export interface DictionaryLimits {
  lowAbsolute?: number | null;
  hiAbsolute?: number | null;
  allowDecimal?: boolean | null;
}

export type Reading =
  | { empty: true }
  | { value: number }
  | {
      refused: 'notANumber' | 'notWhole' | 'outOfRange';
      /** True when the site's dictionary is what refuses: the message then names its limits. */
      dictionary: boolean;
      /** The limits that apply (the narrower of the module's and the dictionary's). */
      min: number | undefined;
      max: number | undefined;
      /** Whether decimals are accepted at all. */
      whole: boolean;
    };

/** One decimal place at most: `36.9`, `4`, not `36.95`. */
const decimals = (text: string) => (text.split('.')[1] ?? '').length;

export function readNumber(key: string, text: string, dictionary?: DictionaryLimits): Reading {
  const typed = text.trim();
  if (typed === '') return { empty: true };
  const line = lineOf(key);
  const moduleMin = line?.moduleLimits?.min;
  const moduleMax = line?.moduleLimits?.max;
  const dictLow = dictionary?.lowAbsolute ?? undefined;
  const dictHigh = dictionary?.hiAbsolute ?? undefined;
  const min = dictLow === undefined ? moduleMin : moduleMin === undefined ? dictLow : Math.max(dictLow, moduleMin);
  const max = dictHigh === undefined ? moduleMax : moduleMax === undefined ? dictHigh : Math.min(dictHigh, moduleMax);
  const dictionaryWhole = dictionary?.allowDecimal === false;
  const whole = line?.entry === 'whole' || dictionaryWhole;
  const base = { min, max, whole };
  if (!/^-?\d+(\.\d+)?$/.test(typed.replace(',', '.'))) return { refused: 'notANumber', dictionary: false, ...base };
  const normal = typed.replace(',', '.');
  const value = Number(normal);
  if (whole && decimals(normal) > 0) {
    return { refused: 'notWhole', dictionary: dictionaryWhole, ...base };
  }
  if (!whole && decimals(normal) > 1) return { refused: 'notWhole', dictionary: false, ...base };
  // Which one refuses: the dictionary, when the value is outside its limits.
  const outsideDictionary =
    (dictLow !== undefined && value < dictLow) || (dictHigh !== undefined && value > dictHigh);
  if ((min !== undefined && value < min) || (max !== undefined && value > max)) {
    return { refused: 'outOfRange', dictionary: outsideDictionary, ...base };
  }
  return { value };
}

export type TimeRefusal = 'missing' | 'inTheFuture' | 'beforeStart';

/** A time of observation: not in the future, and not before the chart's start. */
export function refuseTime(at: number | undefined, now: number, chartStart: number): TimeRefusal | undefined {
  if (at === undefined) return 'missing';
  if (at > now) return 'inTheFuture';
  if (at < chartStart) return 'beforeStart';
  return undefined;
}

/** The start of a chart: not before the admission, not in the future. */
export function refuseStart(at: number | undefined, now: number, admittedAt: number): TimeRefusal | undefined {
  if (at === undefined) return 'missing';
  if (at > now) return 'inTheFuture';
  if (at < admittedAt) return 'beforeStart';
  return undefined;
}
