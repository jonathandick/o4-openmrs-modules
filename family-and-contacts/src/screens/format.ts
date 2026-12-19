// Plain formatting for the screen. `today` is read here, once, from the browser's calendar.
import type { PersonIn, Sex } from '../clinical/contacts.ts';
import { ageOn } from '../clinical/age.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function shortDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (m === null) return day;
  return `${String(Number(m[3]))} ${MONTHS[Number(m[2]) - 1] ?? ''} ${m[1] ?? ''}`;
}

export function todayOnTheCalendar(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The age as the screen shows it ("39 y", "7 mo", "~10 y", "\u2014"); a contact who died shows "Died" in the page itself. */
export function ageText(person: Pick<PersonIn, 'birthdate' | 'birthdateEstimated'>, today: string): string {
  const age = ageOn({ birthdate: person.birthdate, estimated: person.birthdateEstimated, on: today });
  if (age === null) return '\u2014';
  return `${age.estimated ? '~' : ''}${String(age.value)} ${age.unit === 'years' ? 'y' : 'mo'}`;
}

export const sexText = (sex: Sex | null): string => sex ?? '\u2014';

export const SAVED_EVENT = 'family-and-contacts:saved';
export const ADD_WORKSPACE = 'family-and-contacts-add';
export const END_WORKSPACE = 'family-and-contacts-end';
