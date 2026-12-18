// Rules C1 to C5: time at one dilatation. The clock for a dilatation starts at the first
// examination that found it. The alert is raised when a later examination finds the same
// dilatation at or after the limit. It is not raised by the clock alone between examinations,
// because the Guide's words are "remains at", which only an examination can show.
import { TIME_RULES } from './alert-table.ts';

const HOUR = 3_600_000;
const minute = 60000;

export interface Examination {
  uuid: string;
  /** Whole centimetres. */
  value: number | string;
  time: number;
  voided?: boolean;
}

/**
 * The examinations that are alerts by rules C1 to C5, by uuid. `examinations` is in the order
 * they were saved; a value marked entered in error is not an examination.
 */
export function cervixTimeAlerts(examinations: readonly Examination[]): string[] {
  const live = examinations
    .filter((e) => e.voided !== true && typeof e.value === 'number')
    .sort((a, b) => a.time - b.time);
  const alerts: string[] = [];
  let runValue: number | undefined;
  let runStart = 0;
  for (const exam of live) {
    const value = exam.value as number;
    if (value !== runValue) {
      runValue = value;
      runStart = exam.time;
      continue;
    }
    const rule = TIME_RULES.find((line) => line.dilatation === value);
    if (rule?.hours === undefined) continue;
    const held = Math.floor(exam.time / minute) - Math.floor(runStart / minute);
    if (held * minute >= rule.hours * HOUR) alerts.push(exam.uuid);
  }
  return alerts;
}
