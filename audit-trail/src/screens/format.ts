// Text for the screens: dates and kinds. English month and day names come from the translation
// function so a site can translate them.
import type { TFunction } from 'i18next';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "19 Dec 2026" from `YYYY-MM-DD...`. */
export function longDay(t: TFunction, time: string): string {
  const month = MONTHS[Number(time.slice(5, 7)) - 1] ?? '';
  return `${String(Number(time.slice(8, 10)))} ${t(`month_${month}`, month)} ${time.slice(0, 4)}`;
}

/** "19 Dec 2026, 09:50:00". */
export function whenText(t: TFunction, at: string): string {
  return `${longDay(t, at)}, ${at.slice(11, 19)}`;
}

/** "Saturday 19 Dec 2026, 09:50:00". */
export function whenWithWeekday(t: TFunction, at: string): string {
  const d = new Date(Date.UTC(Number(at.slice(0, 4)), Number(at.slice(5, 7)) - 1, Number(at.slice(8, 10))));
  const name = DAYS[d.getUTCDay()] ?? '';
  return `${t(`weekday_${name}`, name)} ${whenText(t, at)}`;
}

/** A record's label with its machine time (`2026-12-19T09:05`) written as "19 Dec 2026 09:05". */
export function labelText(t: TFunction, label: string): string {
  return label.replace(/(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/, (_m, day: string, hm: string) => `${longDay(t, day)} ${hm}`);
}

export function kindName(t: TFunction, kind: string): string {
  return {
    patient: t('kindPatient', 'Patient record'),
    encounter: t('kindEncounter', 'Encounter'),
    observation: t('kindObservation', 'Observation'),
    order: t('kindOrder', 'Order'),
  }[kind] ?? kind;
}

export function actionName(t: TFunction, action: string): string {
  return {
    created: t('actionCreated', 'Created'),
    changed: t('actionChanged', 'Changed'),
    voided: t('actionVoided', 'Voided'),
    loggedIn: t('actionLoggedIn', 'Logged in'),
    loginFailed: t('actionLoginFailed', 'Login failed'),
  }[action] ?? action;
}
