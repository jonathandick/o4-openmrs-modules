// Times and names for the screens. Texts come from translations; these only put parts together.
import type { TFunction } from 'i18next';

const month = (t: TFunction, m: number) => t(`month${m}`, ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]);

/** `22 Dec` */
export function shortDate(t: TFunction, date: string): string {
  return `${Number(date.slice(8, 10))} ${month(t, Number(date.slice(5, 7)))}`;
}

/** `22 Dec 2026` */
export function longDate(t: TFunction, date: string): string {
  return `${shortDate(t, date)} ${date.slice(0, 4)}`;
}

/** `18 Dec, 09:10` */
export function shortTime(t: TFunction, time: string): string {
  return `${shortDate(t, time.slice(0, 10))}, ${time.slice(11, 16)}`;
}

/** `18 Dec 2026, 10:30` */
export function longTime(t: TFunction, time: string): string {
  return `${longDate(t, time.slice(0, 10))}, ${time.slice(11, 16)}`;
}

export function urgencyName(t: TFunction, urgency: string): string {
  if (urgency === 'STAT') return t('urgencyStat', 'Stat');
  if (urgency === 'ON_SCHEDULED_DATE') return t('urgencyScheduled', 'Scheduled');
  return t('urgencyRoutine', 'Routine');
}

export function kindName(t: TFunction, kind: string): string {
  return kind === 'imaging' ? t('kindImaging', 'Imaging') : t('kindProcedure', 'Procedure');
}

export function patientLine(t: TFunction, p: { id: string; sex: string; age: number }): string {
  return `${p.id} · ${p.sex} · ${t('ageYears', '{{age}} y', { age: p.age })}`;
}

export function studyLine(t: TFunction, s: { accession: string; series: number; images: number }, withImages: boolean): string {
  return withImages
    ? t('studyFull', '{{accession}}, {{series}} series, {{images}} images', s)
    : t('studyShort', '{{accession}}, {{series}} series', s);
}
