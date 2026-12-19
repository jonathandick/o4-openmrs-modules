// Dates, times and names for the screens. Texts come from translations; these only put parts together.
import type { TFunction } from 'i18next';
import { weekday } from '../clinical/time.ts';
import type { Body, Option } from '../clinical/types.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** `Mon 21 Dec 2026` */
export function longDay(t: TFunction, date: string): string {
  const m = Number(date.slice(5, 7));
  const w = weekday(date);
  return `${t(`weekdayShort${w}`, SHORT_DAYS[w - 1])} ${Number(date.slice(8, 10))} ${t(`month${m}`, MONTHS[m - 1])} ${date.slice(0, 4)}`;
}

/** `Mon 21 Dec 2026, 10:30` */
export function dayTime(t: TFunction, dateTime: string): string {
  return `${longDay(t, dateTime.slice(0, 10))}, ${dateTime.slice(11, 16)}`;
}

export function label(options: Option[], id: string | null): string {
  if (!id) return '';
  return options.find((o) => o.id === id)?.label ?? id;
}

export function personLine(t: TFunction, p: Body['deceased']): string {
  const years = p.age === null ? '' : ` · ${t('ageYears', '{{age}} y', { age: p.age })}`;
  return `${p.identifier} · ${p.sex}${years}`;
}

export function relationshipText(t: TFunction, collector: NonNullable<Body['collector']>, relationships: Option[], other: string): string {
  const base = label(relationships, collector.relationshipId);
  return collector.relationshipId === other && collector.relationshipOther ? t('relationshipOther', '{{label}}: {{words}}', { label: base, words: collector.relationshipOther, interpolation: { escapeValue: false } }) : base;
}

export const SEX: Record<string, 'F' | 'M' | 'O' | 'U'> = { female: 'F', male: 'M', other: 'O', unknown: 'U' };
