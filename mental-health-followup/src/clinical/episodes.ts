// Episodes of care and the next session (spec rules E1 to E6, N1, N2), worked out from encounters.
import { sessionScore, type ItemScore } from './phq9.ts';
import type { Evidence } from './risk.ts';

export interface MhEncounter {
  id: string;
  datetime: string;
  items: ItemScore[];
  savedTotal: number | null;
  evidence: Evidence;
  cgiS: number | null;
  cgiI: number | null;
  plan: string | null;
  nextSession: string | null;
  closureReason: string | null;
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

/** E1: by date and time; at the same moment a closure is later than a session. */
function ordered(encounters: MhEncounter[]): MhEncounter[] {
  return encounters
    .map((e, i) => ({ e, i }))
    .sort((a, b) => {
      if (a.e.datetime !== b.e.datetime) return a.e.datetime < b.e.datetime ? -1 : 1;
      const ca = a.e.closureReason !== null ? 1 : 0;
      const cb = b.e.closureReason !== null ? 1 : 0;
      return ca !== cb ? ca - cb : a.i - b.i;
    })
    .map((x) => x.e);
}

/** N2 */
function due(next: string | null, today: string): 'none' | 'upcoming' | 'today' | 'overdue' {
  if (next === null) return 'none';
  return next > today ? 'upcoming' : next === today ? 'today' : 'overdue';
}

function build(sessions: MhEncounter[], closure: MhEncounter | null, today: string): Episode {
  const scored = sessions
    .map((s) => ({ s, score: sessionScore({ items: s.items, savedTotal: s.savedTotal }) }))
    .filter((x) => x.score !== null);
  const first = scored[0];
  const last = scored.at(-1);
  const latestSession = sessions.at(-1);
  const nextDate = closure === null ? (latestSession?.nextSession ?? null) : null;
  return {
    state: closure === null ? 'open' : 'closed',
    start: (sessions[0]?.datetime ?? '').slice(0, 10),
    end: closure === null ? null : closure.datetime.slice(0, 10),
    closureReason: closure?.closureReason ?? null,
    sessions: sessions
      .map((s, i) => ({
        id: s.id,
        datetime: s.datetime,
        kind: i === 0 ? ('baseline' as const) : ('followUp' as const),
        score: sessionScore({ items: s.items, savedTotal: s.savedTotal }),
      }))
      .reverse(),
    baselineScore: first?.score ?? null,
    latestScore: last?.score ?? null,
    latestScoreDate: last === undefined ? null : last.s.datetime.slice(0, 10),
    next: { date: nextDate, due: due(nextDate, today) },
  };
}

/** E2 to E6. `earlier` is newest first. */
export function mentalHealthEpisodes(input: { encounters: MhEncounter[]; today: string }): {
  current: Episode | null;
  earlier: Episode[];
} {
  const episodes: Episode[] = [];
  let sessions: MhEncounter[] = [];
  for (const e of ordered(input.encounters)) {
    if (e.closureReason === null) {
      sessions.push(e);
    } else if (sessions.length > 0) {
      episodes.push(build(sessions, e, input.today));
      sessions = [];
    } // E4: a closure with no session since the last is dropped.
  }
  if (sessions.length > 0) episodes.push(build(sessions, null, input.today));
  const current = episodes.at(-1) ?? null;
  return { current, earlier: episodes.slice(0, -1).reverse() };
}
