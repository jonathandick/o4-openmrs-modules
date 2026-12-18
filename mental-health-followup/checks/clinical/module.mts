// Where the checks find the module's clinical folder, and the shapes they give its functions.
//
// The module is the folder named by MHF_MODULE_DIR, or this module's own folder when it is not
// set. Only what "The interface a checks session needs" of the spec names is imported: phq9.ts,
// cgi.ts, risk.ts, episodes.ts and dates.ts in src/clinical/, and the names they export there.
//
// The shapes below are the spec's, written out here in one place, so that if the builder's
// differ, the difference is in this file and is said in ../README.md.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['MHF_MODULE_DIR'] ?? ownModuleDir);

async function load(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', 'clinical', file)).href)) as Record<string, unknown>;
}

// ---- phq9.ts (P1 to P6) ----

export type Item = 0 | 1 | 2 | 3 | null;
export type Band = 'minimal' | 'mild' | 'moderate' | 'moderatelySevere' | 'severe';
export interface BandLine {
  rule: string;
  min: number;
  max: number;
  band: Band;
}
export interface Change {
  points: number;
  percent: number | null;
  outcome: 'response' | 'remission' | null;
}

const phq9 = await load('phq9.ts');
export const PHQ9_BANDS = phq9['PHQ9_BANDS'] as BandLine[];
export const phq9Total = phq9['phq9Total'] as (items: Item[]) => number | null;
export const sessionScore = phq9['sessionScore'] as (a: { items: Item[]; savedTotal: number | null }) => number | null;
export const phq9Band = phq9['phq9Band'] as (score: number) => Band;
export const itemNinePositive = phq9['itemNinePositive'] as (score: Item) => boolean;
export const changeSinceBaseline = phq9['changeSinceBaseline'] as (a: {
  baseline: number;
  latest: number;
  scoredSessions: number;
}) => Change | null;

// ---- cgi.ts (G1 to G3) ----

const cgi = await load('cgi.ts');
export const CGI_SEVERITY_WORDS = cgi['CGI_SEVERITY_WORDS'] as unknown;
export const CGI_IMPROVEMENT_WORDS = cgi['CGI_IMPROVEMENT_WORDS'] as unknown;
const cgiWordsAs = cgi['cgiWords'] as (kind: string, value: number | null) => string | null;

/**
 * The spec names `cgiWords(kind, value)` but not the values of `kind`. The checks take the first
 * of these pairs for which both kinds give words for 4, and say which in ../README.md.
 */
export const kindPairs: [string, string][] = [
  ['severity', 'improvement'],
  ['cgiS', 'cgiI'],
  ['S', 'I'],
  ['s', 'i'],
  ['cgi-s', 'cgi-i'],
  ['CGI-S', 'CGI-I'],
];
function findKinds(): [string, string] {
  for (const pair of kindPairs) {
    try {
      const s = cgiWordsAs(pair[0], 4);
      const i = cgiWordsAs(pair[1], 4);
      if (typeof s === 'string' && typeof i === 'string' && s !== i) return pair;
    } catch {
      // Not this pair.
    }
  }
  throw new Error(`cgiWords gives no words for 4 with any of the kinds ${JSON.stringify(kindPairs)}`);
}
export const kinds = findKinds();
/** CGI-S (G1) or CGI-I (G2) words for a value, through the module's `cgiWords`. */
export const cgiWords = (kind: 'severity' | 'improvement', value: number | null): string | null =>
  cgiWordsAs(kind === 'severity' ? kinds[0] : kinds[1], value);

/**
 * The words a CGI table gives a value. The spec fixes "one line per value, 1 to 7" and that each
 * line names its rule, not the line's field names: a line is an object holding the value as a
 * number and the words as its one string other than `rule`; or the table is keyed by the value.
 */
export function tableWords(table: unknown, value: number): string | undefined {
  const fromLine = (line: unknown): string | undefined => {
    if (typeof line === 'string') return line;
    if (!line || typeof line !== 'object') return undefined;
    const strings = Object.entries(line).filter(([k, v]) => k !== 'rule' && typeof v === 'string');
    return strings.length === 1 ? (strings[0]![1] as string) : undefined;
  };
  if (Array.isArray(table)) {
    const line = table.find((l) => l && typeof l === 'object' && Object.entries(l).some(([k, v]) => k !== 'rule' && v === value));
    return fromLine(line);
  }
  if (table && typeof table === 'object') return fromLine((table as Record<string, unknown>)[String(value)]);
  return undefined;
}
/** The lines of a CGI table, as an array. */
export const tableLines = (table: unknown): unknown[] =>
  Array.isArray(table) ? table : table && typeof table === 'object' ? Object.values(table) : [];

// ---- risk.ts (R2, R3) ----

export type Evidence = 'none' | 'thoughts' | 'behaviour' | null;
export interface RiskSession {
  datetime: string; // YYYY-MM-DDTHH:MM
  item9: Item;
  evidence: Evidence;
}
export interface Notice {
  date: string; // YYYY-MM-DD
  item9: Item;
  evidence: Evidence;
}
const risk = await load('risk.ts');
export const suicideRiskNotice = risk['suicideRiskNotice'] as (sessions: RiskSession[]) => Notice | null;

// ---- episodes.ts (E1 to E6, N1, N2) ----

export interface Encounter {
  id: string;
  datetime: string; // YYYY-MM-DDTHH:MM
  items: Item[];
  savedTotal: number | null;
  evidence: Evidence;
  cgiS: number | null;
  cgiI: number | null;
  plan: string | null;
  nextSession: string | null; // YYYY-MM-DD
  closureReason: string | null; // a concept id
}
export interface EpisodeSession {
  id: string;
  datetime: string;
  kind: 'baseline' | 'followUp';
  score: number | null;
}
export interface Episode {
  state: 'open' | 'closed';
  start: string;
  end: string | null;
  closureReason: string | null;
  sessions: EpisodeSession[];
  baselineScore: number | null;
  latestScore: number | null;
  latestScoreDate: string | null;
  next: { date: string | null; due: 'none' | 'upcoming' | 'today' | 'overdue' };
}
const episodes = await load('episodes.ts');
export const mentalHealthEpisodes = episodes['mentalHealthEpisodes'] as (a: {
  encounters: Encounter[];
  today: string;
}) => { current: Episode | null; earlier: Episode[] };

// ---- dates.ts (D1, D2) ----

const dates = await load('dates.ts');
export const dateRefusal = dates['dateRefusal'] as (
  date: string,
  o: { today: string; birthDate: string; notBefore: string | null },
) => null | 'future' | 'beforeBirth' | 'beforeEarlier';
export const nextSessionRefusal = dates['nextSessionRefusal'] as (next: string, sessionDate: string) => null | 'notAfterSession';

// ---- Made-up values ----

/** A CIEL concept's id in an OpenMRS dictionary: n padded with "A"s to 36 characters. */
export const ciel = (n: number): string => String(n).padEnd(36, 'A');
/** The closure reasons of the test site the checks use: CIEL 1267 "Completed", 5240 "Lost to followup". */
export const completed = ciel(1267);
export const lostToFollowup = ciel(5240);

/** "Today" of the spec's scenarios. */
export const today = '2026-12-18';
/** The made-up patient's birth date in every scenario. */
export const birthDate = '1990-03-15';

/** Nine items from a short list: `items(2,2,2,2,1,2,2,1,0)`. */
export const items = (...scores: Item[]): Item[] => {
  if (scores.length !== 9) throw new Error(`nine items, not ${String(scores.length)}`);
  return scores;
};
/** Nine unanswered items. */
export const noItems = (): Item[] => Array.from({ length: 9 }, () => null);

/** Nine items summing to a total, item 9 as given (0 unless told). */
export function itemsSumming(total: number, item9: Exclude<Item, null> = 0): Item[] {
  let left = total - item9;
  const out: Item[] = [];
  for (let i = 0; i < 8; i += 1) {
    const v = Math.min(3, left) as 0 | 1 | 2 | 3;
    out.push(v);
    left -= v;
  }
  if (left !== 0) throw new Error(`cannot make ${String(total)} with item 9 ${String(item9)}`);
  out.push(item9);
  return out;
}

let n = 0;
/** A session encounter (10:00 unless told), with what is given and nothing else. */
export function session(
  date: string,
  o: Partial<Omit<Encounter, 'id' | 'datetime' | 'closureReason'>> & { time?: string; total?: number } = {},
): Encounter {
  n += 1;
  return {
    id: `session-${String(n)}-${date}`,
    datetime: `${date}T${o.time ?? '10:00'}`,
    items: o.items ?? (o.total !== undefined ? itemsSumming(o.total) : noItems()),
    savedTotal: o.savedTotal ?? null,
    evidence: o.evidence ?? null,
    cgiS: o.cgiS ?? null,
    cgiI: o.cgiI ?? null,
    plan: o.plan ?? null,
    nextSession: o.nextSession ?? null,
    closureReason: null,
  };
}

/** A closure encounter (10:00 unless told) with a reason ("Completed" unless told). */
export function closure(date: string, o: { time?: string; reason?: string; savedTotal?: number } = {}): Encounter {
  n += 1;
  return {
    id: `closure-${String(n)}-${date}`,
    datetime: `${date}T${o.time ?? '10:00'}`,
    items: noItems(),
    savedTotal: o.savedTotal ?? null,
    evidence: null,
    cgiS: null,
    cgiI: null,
    plan: null,
    nextSession: null,
    closureReason: o.reason ?? completed,
  };
}

/** The episodes of these encounters on a day (18 Dec 2026 unless told). */
export const episodesOf = (encounters: Encounter[], on = today) => mentalHealthEpisodes({ encounters, today: on });

/** An episode's sessions as the spec names their fields, nothing more. */
export const sessionsOf = (e: Episode): EpisodeSession[] =>
  e.sessions.map((s) => ({ id: s.id, datetime: s.datetime, kind: s.kind, score: s.score }));

/** An episode as the spec names its fields, sessions left out (see `sessionsOf`). */
export const summaryOf = (e: Episode) => ({
  state: e.state,
  start: e.start,
  end: e.end,
  closureReason: e.closureReason,
  sessions: e.sessions.length,
  baselineScore: e.baselineScore,
  latestScore: e.latestScore,
  latestScoreDate: e.latestScoreDate,
  next: { date: e.next.date, due: e.next.due },
});

/** -0 read as 0: a change of nothing is not a fault whichever zero it is. */
export const z = (x: number | null): number | null => (x === null ? null : x === 0 ? 0 : x);
