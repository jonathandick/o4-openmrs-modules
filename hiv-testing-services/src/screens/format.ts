// Plain formatting of days for the screen. `today` is read here, once, from the browser's own
// calendar; the clinical code is always given the day.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "10 Mar 2024" from "2024-03-10". */
export function shortDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (m === null) return day;
  return `${String(Number(m[3]))} ${MONTHS[Number(m[2]) - 1] ?? ''} ${m[1] ?? ''}`;
}

/** "11 Dec 2026, 14:05" from "2026-12-11T14:05". */
export function shortMoment(datetime: string): string {
  return `${shortDay(datetime.slice(0, 10))}, ${datetime.slice(11, 16)}`;
}

/** Today on the clinic's calendar (the browser's), `YYYY-MM-DD`. */
export function todayOnTheCalendar(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Told to the page after a save, so a page that is open reads again. */
export const SAVED_EVENT = 'hiv-testing:saved';

/** The workspaces' names in routes.json. */
export const RECORD_TEST_WORKSPACE = 'hiv-testing-services-record-test';
export const RECORD_LINKAGE_WORKSPACE = 'hiv-testing-services-record-linkage';
