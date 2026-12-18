// Values the page refuses (spec, R1 and R2).
import { toMinutes } from './time.ts';

export type DoneAtRefusal = 'beforeStart' | 'future';

/** R1: `null` when the time done is allowed. Before the start is checked first; equal to the start or to now is allowed. */
export function doneAtRefusal(doneAt: string, context: { startedAt: string; now: string }): DoneAtRefusal | null {
  const done = toMinutes(doneAt);
  if (done < toMinutes(context.startedAt)) return 'beforeStart';
  if (done > toMinutes(context.now)) return 'future';
  return null;
}

/** R2: text with nothing but spaces (or nothing) is blank. */
export function isBlank(text: string | null | undefined): boolean {
  return text === null || text === undefined || text.trim() === '';
}
