// Plain formatting for the screen. The clock is read here, once a time it is asked, from the browser.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function shortDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (m === null) return day;
  return `${String(Number(m[3]))} ${MONTHS[Number(m[2]) - 1] ?? ''} ${m[1] ?? ''}`;
}

/** "Friday 18 Dec 2026". */
export function longDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (m === null) return day;
  const weekday = WEEKDAYS[new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()] ?? '';
  return `${weekday} ${shortDay(day)}`;
}

/** "18 Dec 2026 12:00". */
export function shortMoment(time: string): string {
  return `${shortDay(time.slice(0, 10))} ${time.slice(11, 16)}`;
}

/** Now on the clinic's clock, to the minute: `YYYY-MM-DDTHH:MM`. */
export function nowOnTheClock(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const SAVED_EVENT = 'medication-administration-record:saved';
export const DOSE_WORKSPACE = 'medication-administration-record-dose';
