// Whether one observed value meets the Guide's "Alert" column. Pure: it reads the alert table
// and nothing else.
import { ALERT_TABLE, type AlertTableLine } from './alert-table.ts';

/** The table's line for a row, by the module's name for it (for example "baselineFhr"). */
export function lineFor(key: string): AlertTableLine {
  const line = ALERT_TABLE.find((entry) => entry.key === key);
  if (line === undefined) throw new Error(`The alert table has no row called ${key}`);
  return line;
}

/**
 * True when `value` meets the Guide's alert for the row `key`.
 *
 * A row whose alert is a matter of time (the cervix) or that has none (descent) is never an
 * alert by its value alone. A number that is not a number is not an alert: it is refused before
 * saving and never reaches the record.
 */
export function isAlert(key: string, value: number | string): boolean {
  const rule = lineFor(key).rule;
  if (rule.kind === 'coded') return typeof value === 'string' && rule.alertValues.includes(value);
  if (rule.kind !== 'number') return false;
  if (typeof value !== 'number' || Number.isNaN(value)) return false;
  return (
    (rule.below !== undefined && value < rule.below) ||
    (rule.atOrBelow !== undefined && value <= rule.atOrBelow) ||
    (rule.atOrAbove !== undefined && value >= rule.atOrAbove) ||
    (rule.above !== undefined && value > rule.above)
  );
}
