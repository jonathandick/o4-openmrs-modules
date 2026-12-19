// Age (spec rules A1 to A4). Worked out on a date handed in; a person's death is the screen's to show.
import { daysInMonth, formatDay, parseDay } from './dates.ts';

export interface Age {
  value: number;
  unit: 'years' | 'months';
  estimated: boolean;
}

/** A1 to A3: whole years from 1 year, otherwise whole months; `null` with no birth date (or one after `on`). */
export function ageOn(input: { birthdate: string | null; estimated: boolean; on: string }): Age | null {
  if (input.birthdate === null || input.birthdate === '') return null;
  if (input.birthdate > input.on) return null;
  const b = parseDay(input.birthdate);
  const o = parseDay(input.on);
  const beforeDay = o.d < b.d;
  const months = (o.y - b.y) * 12 + (o.m - b.m) - (beforeDay ? 1 : 0);
  const years = Math.floor(months / 12);
  if (years >= 1) return { value: years, unit: 'years', estimated: input.estimated };
  return { value: months, unit: 'months', estimated: input.estimated };
}

/** A4: today's day and month `years` ago (29 February becomes 28 February); `null` unless a whole number from 0 to 120. */
export function birthdateFromAge(years: number, today: string): string | null {
  if (typeof years !== 'number' || !Number.isInteger(years) || years < 0 || years > 120) return null;
  const t = parseDay(today);
  const year = t.y - years;
  return formatDay(year, t.m, Math.min(t.d, daysInMonth(year, t.m)));
}
