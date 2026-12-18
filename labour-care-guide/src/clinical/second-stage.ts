// Rule C6: the second stage. Alert when birth is not completed 3 hours from its start in a
// nulliparous woman, 2 hours in a multiparous woman. The clock starts at "pushing began" and the
// alert is raised by the clock alone. It stops at the ending of the record (rule E5): after a
// birth or a transfer nothing later is known to the record, and an alert already raised stays.
import { TIME_RULES } from './alert-table.ts';

const HOUR = 3_600_000;

/**
 * The time the second-stage alert was raised, or `null` when there is none (yet, or the record
 * ended before the limit). "Nulliparous" is parity 0 as entered at the start. Times are
 * milliseconds since 1970.
 */
export function secondStageAlert(
  parity: number,
  pushingBeganAt: number,
  now: number,
  endedAt?: number,
): number | null {
  const rule = TIME_RULES.find((line) => line.rule === 'C6');
  if (rule?.hoursNulliparous === undefined || rule.hoursMultiparous === undefined) {
    throw new Error('The time rules have no C6');
  }
  const hours = parity === 0 ? rule.hoursNulliparous : rule.hoursMultiparous;
  const raisedAt = pushingBeganAt + hours * HOUR;
  if (endedAt !== undefined && endedAt <= raisedAt) return null;
  return now >= raisedAt ? raisedAt : null;
}
