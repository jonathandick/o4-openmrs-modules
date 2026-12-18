// Plain formatting for the screen. `today` is read here, once, from the browser's calendar.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function shortDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (m === null) return day;
  return `${String(Number(m[3]))} ${MONTHS[Number(m[2]) - 1] ?? ''} ${m[1] ?? ''}`;
}

export function shortMoment(datetime: string): string {
  return `${shortDay(datetime.slice(0, 10))}, ${datetime.slice(11, 16)}`;
}

export function todayOnTheCalendar(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "−7 (−44%)": a signed change, with the true minus sign. */
export function signed(n: number): string {
  return n < 0 ? `\u2212${String(-n)}` : n > 0 ? `+${String(n)}` : '0';
}

export const SAVED_EVENT = 'mental-health-followup:saved';
export const SESSION_WORKSPACE = 'mental-health-followup-session';
export const CLOSE_WORKSPACE = 'mental-health-followup-close';
