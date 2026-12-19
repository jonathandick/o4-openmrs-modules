// Rules E1 to E4 (episodes), S1 to S3 (status), F1 to F4 (flags) and D1 (the cured criteria).
// Pure: today is handed in, nothing reads the clock. Not verified by the project owner (spec,
// "Clinical choices made for the demonstration": C6, C8, C9).
import type { Oedema } from './classification.ts';
import { addDays, daysBetween } from './dates.ts';

export type RecordKind = 'admission' | 'followUp' | 'discharge';
export type Outcome = 'cured' | 'defaulted' | 'transferred' | 'nonResponder' | 'died';

export interface NutritionRecord {
  id: string;
  kind: RecordKind;
  /** `YYYY-MM-DDTHH:MM` on the clinic's calendar. */
  datetime: string;
  weightKg: number | null;
  heightCm: number | null;
  muacMm: number | null;
  oedema: Oedema | null;
  sachets: number | null;
  outcome: Outcome | null;
}

export interface Episode {
  admission: NutritionRecord;
  /** Newest first. */
  visits: NutritionRecord[];
  discharge: NutritionRecord | null;
  /** `null` while open; `notRecorded` when a later admission closed it (E3) or the discharge names none. */
  outcome: Outcome | 'notRecorded' | null;
}

export type Flag =
  | { flag: 'weightLoss'; dates: [string, string] }
  | { flag: 'severeOedema'; date: string }
  | { flag: 'missedVisit'; days: number }
  | { flag: 'slowResponse'; weeks: number };

export type Status =
  | { status: 'notEnrolled' }
  | { status: 'inProgramme'; admittedOn: string; week: number; nextVisit: string; overdue: boolean; curedMet: boolean; flags: Flag[] }
  | { status: 'discharged'; admittedOn: string; dischargedOn: string; outcome: Outcome | 'notRecorded'; weeks: number };

export interface StatusSettings {
  visitIntervalDays: number;
  missedVisitDays: number;
  nonResponseWeeks: number;
}

const ORDER: Record<RecordKind, number> = { admission: 0, followUp: 1, discharge: 2 };
const dayOf = (record: NutritionRecord) => record.datetime.slice(0, 10);

/** E1. Sorted by date and time; at the same moment an admission, then a visit, then a discharge. */
export function sortRecords(records: NutritionRecord[]): NutritionRecord[] {
  return [...records].sort(
    (a, b) => a.datetime.localeCompare(b.datetime) || ORDER[a.kind] - ORDER[b.kind] || a.id.localeCompare(b.id),
  );
}

/** The measurements of an episode, oldest first: the admission, then its visits. */
export function measurements(episode: Episode): NutritionRecord[] {
  return [episode.admission, ...[...episode.visits].reverse()];
}

/** D1. Met when the two latest measurements (the admission counts) both have MUAC 125 mm or more and no oedema. */
export function curedCriteria(episode: Episode): { met: boolean; dates: string[] } {
  const latest = measurements(episode).slice(-2);
  const met =
    latest.length === 2 && latest.every((m) => m.muacMm !== null && m.muacMm >= 125 && m.oedema === 'none');
  return { met, dates: latest.map(dayOf) };
}

export function nutritionStatus({
  records,
  today,
  settings,
}: {
  records: NutritionRecord[];
  today: string;
  settings: StatusSettings;
}): { episodes: Episode[]; outside: NutritionRecord[]; status: Status } {
  const outside: NutritionRecord[] = [];
  const built: Episode[] = [];
  let open: Episode | null = null;
  for (const record of sortRecords(records)) {
    if (record.kind === 'admission') {
      // E3: an admission while an episode is open leaves that one with no outcome.
      if (open !== null) open.outcome = 'notRecorded';
      open = { admission: record, visits: [], discharge: null, outcome: null };
      built.push(open);
    } else if (open === null) {
      outside.push(record); // E4
    } else if (record.kind === 'followUp') {
      open.visits.unshift(record);
    } else {
      open.discharge = record;
      open.outcome = record.outcome ?? 'notRecorded';
      open = null;
    }
  }
  const episodes = built.reverse();
  const latest = episodes[0];
  if (latest === undefined) return { episodes, outside, status: { status: 'notEnrolled' } };

  const admittedOn = dayOf(latest.admission);
  if (latest.discharge !== null) {
    const dischargedOn = dayOf(latest.discharge);
    return {
      episodes,
      outside,
      status: {
        status: 'discharged',
        admittedOn,
        dischargedOn,
        outcome: latest.outcome ?? 'notRecorded',
        weeks: Math.floor(daysBetween(admittedOn, dischargedOn) / 7),
      },
    };
  }

  const all = measurements(latest);
  const last = all[all.length - 1] as NutritionRecord;
  const lastDay = dayOf(last);
  const nextVisit = addDays(lastDay, settings.visitIntervalDays);
  const cured = curedCriteria(latest);
  const flags: Flag[] = [];

  // F1: the weight fell at each of the two latest measurements.
  if (all.length >= 3) {
    const [a, b, c] = all.slice(-3) as [NutritionRecord, NutritionRecord, NutritionRecord];
    if (a.weightKg !== null && b.weightKg !== null && c.weightKg !== null && b.weightKg < a.weightKg && c.weightKg < b.weightKg) {
      flags.push({ flag: 'weightLoss', dates: [dayOf(b), dayOf(c)] });
    }
  }
  // F2: the latest visit's oedema is +++.
  const lastVisit = latest.visits[0];
  if (lastVisit !== undefined && lastVisit.oedema === 'plus3') flags.push({ flag: 'severeOedema', date: dayOf(lastVisit) });
  // F3: no visit for missedVisitDays days.
  const sinceLast = daysBetween(lastDay, today);
  if (sinceLast >= settings.missedVisitDays) flags.push({ flag: 'missedVisit', days: sinceLast });
  // F4: nonResponseWeeks weeks since admission without the cured criteria.
  const sinceAdmission = daysBetween(admittedOn, today);
  if (sinceAdmission >= settings.nonResponseWeeks * 7 && !cured.met) {
    flags.push({ flag: 'slowResponse', weeks: Math.floor(sinceAdmission / 7) });
  }

  return {
    episodes,
    outside,
    status: {
      status: 'inProgramme',
      admittedOn,
      week: Math.floor(sinceAdmission / 7) + 1,
      nextVisit,
      overdue: today > nextVisit,
      curedMet: cured.met,
      flags,
    },
  };
}
