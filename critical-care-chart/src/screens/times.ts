// How times are written on the screen and read from its fields. No clinical logic.
import { localMinute } from '../clinical/time.ts';

/** `HH:MM`, local time. */
export const clock = (time: number) => localMinute(time).slice(11);

/** For example "12 Dec 2026, 06:00". */
export function dayAndClock(time: number, locale?: string): string {
  return `${dayOnly(time, locale)}, ${clock(time)}`;
}

/** For example "12 Dec 2026". */
export function dayOnly(time: number, locale?: string): string {
  const parts = new Intl.DateTimeFormat(locale ?? 'en', { day: 'numeric', month: 'short', year: 'numeric' }).formatToParts(new Date(time));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('day')} ${part('month')} ${part('year')}`;
}

/** For example "12 Dec": day and month only. */
export function shortDay(time: number, locale?: string): string {
  const parts = new Intl.DateTimeFormat(locale ?? 'en', { day: 'numeric', month: 'short' }).formatToParts(new Date(time));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('day')} ${part('month')}`;
}

/** What a date-and-time field holds (`YYYY-MM-DDTHH:MM`, local) as milliseconds, or undefined. */
export function fromField(text: string): number | undefined {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) return undefined;
  const time = new Date(text).getTime();
  return Number.isNaN(time) ? undefined : time;
}

export const toField = localMinute;
