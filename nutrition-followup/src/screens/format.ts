// Plain formatting for the screen. `today` is read here, once, from the browser's own calendar;
// the clinical code is always given the day.
import type { Oedema } from '../clinical/classification.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "10 Mar 2026" from "2026-03-10". */
export function shortDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (m === null) return day;
  return `${String(Number(m[3]))} ${MONTHS[Number(m[2]) - 1] ?? ''} ${m[1] ?? ''}`;
}

/** Today on the clinic's calendar (the browser's), `YYYY-MM-DD`. */
export function todayOnTheCalendar(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A number with its sign and one decimal, for a data attribute: "+0.2", "-0.7", "0.0"; empty for `null`. */
export function signed(n: number | null): string {
  if (n === null) return '';
  const text = Math.abs(n).toFixed(1);
  return n > 0 ? `+${text}` : n < 0 ? `-${text}` : text;
}

/** The same as `signed`, for reading: a proper minus sign. */
export function signedForReading(n: number | null): string {
  return signed(n).replace('-', '\u2212');
}

export const oedemaMark = (oedema: Oedema | null): string =>
  ({ none: '', plus1: '+', plus2: '++', plus3: '+++' })[oedema ?? 'none'];

/** Told to the page after a save, so a page that is open reads again. */
export const SAVED_EVENT = 'nutrition-followup:saved';

/** The workspaces' names in routes.json. */
export const ADMIT_WORKSPACE = 'nutrition-followup-admit';
export const VISIT_WORKSPACE = 'nutrition-followup-visit';
export const DISCHARGE_WORKSPACE = 'nutrition-followup-discharge';
