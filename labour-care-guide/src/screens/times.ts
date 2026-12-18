// How times are written on the screen and read from its fields. No clinical logic.
import { localMinute } from '../clinical/grid.ts';

/** `HH:MM`, local time. */
export const clock = (time: number) => localMinute(time).slice(11);

/** For example "12 Dec 2026, 06:00": day, month, year in that order in every language. */
export function dayAndClock(time: number, locale?: string): string {
  const parts = new Intl.DateTimeFormat(locale ?? 'en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).formatToParts(new Date(time));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('day')} ${part('month')} ${part('year')}, ${clock(time)}`;
}

/** What a date-and-time field holds (`YYYY-MM-DDTHH:MM`, local) as milliseconds, or undefined. */
export function fromField(text: string): number | undefined {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) return undefined;
  const time = new Date(text).getTime();
  return Number.isNaN(time) ? undefined : time;
}

export const toField = localMinute;

/** A person's initials: the first letters of the first and the last word of the name. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return `${first}${last}`.toUpperCase();
}
