import { describe, expect, it } from 'vitest';
import { cgiWords } from './cgi.ts';
import { dateRefusal, nextSessionRefusal } from './dates.ts';
import { mentalHealthEpisodes, type MhEncounter } from './episodes.ts';
import { changeSinceBaseline, itemNinePositive, phq9Band, phq9Total, sessionScore } from './phq9.ts';
import { suicideRiskNotice } from './risk.ts';

const nine = (n: number) => Array.from({ length: 9 }, () => n as 0 | 1 | 2 | 3);
const enc = (id: string, datetime: string, more: Partial<MhEncounter> = {}): MhEncounter => ({
  id,
  datetime,
  items: nine(1),
  savedTotal: null,
  evidence: null,
  cgiS: null,
  cgiI: null,
  plan: null,
  nextSession: null,
  closureReason: null,
  ...more,
});

describe('PHQ-9 (P1 to P6)', () => {
  it('sums nine items and refuses less', () => {
    expect(phq9Total([2, 2, 2, 2, 1, 2, 2, 1, 0])).toBe(14);
    expect(phq9Total([2, 2, 2, 2, 1, 2, 2, 1, null])).toBeNull();
  });
  it('P2: items beat a saved total; a saved total alone counts; neither is not scored', () => {
    expect(sessionScore({ items: nine(1), savedTotal: 20 })).toBe(9);
    expect(sessionScore({ items: nine(1).slice(0, 8).concat([null as never]), savedTotal: 11 })).toBe(11);
    expect(sessionScore({ items: [], savedTotal: null })).toBeNull();
  });
  it('P3: band edges', () => {
    expect([4, 5, 9, 10, 14, 15, 19, 20, 27].map(phq9Band)).toEqual([
      'minimal', 'mild', 'mild', 'moderate', 'moderate', 'moderatelySevere', 'moderatelySevere', 'severe', 'severe',
    ]);
  });
  it('P6: item 9', () => {
    expect([0, 1, 3, null].map((s) => itemNinePositive(s as never))).toEqual([false, true, true, false]);
  });
  it('P4, P5: change, response, remission', () => {
    expect(changeSinceBaseline({ baseline: 16, latest: 9, scoredSessions: 2 })).toEqual({ points: -7, percent: -44, outcome: null });
    expect(changeSinceBaseline({ baseline: 16, latest: 8, scoredSessions: 2 })).toEqual({ points: -8, percent: -50, outcome: 'response' });
    expect(changeSinceBaseline({ baseline: 16, latest: 4, scoredSessions: 2 })?.outcome).toBe('remission');
    expect(changeSinceBaseline({ baseline: 9, latest: 2, scoredSessions: 2 })).toEqual({ points: -7, percent: -78, outcome: null });
    expect(changeSinceBaseline({ baseline: 16, latest: 9, scoredSessions: 1 })).toBeNull();
    expect(changeSinceBaseline({ baseline: 0, latest: 3, scoredSessions: 2 })).toEqual({ points: 3, percent: null, outcome: null });
    expect(changeSinceBaseline({ baseline: 8, latest: 9, scoredSessions: 2 })?.percent).toBe(13); // 12.5 rounds away from zero
    expect(changeSinceBaseline({ baseline: 8, latest: 7, scoredSessions: 2 })?.percent).toBe(-13);
  });
});

describe('CGI (G1 to G3)', () => {
  it('gives words for 1 to 7 and none outside', () => {
    expect(cgiWords('severity', 2)).toBe('Borderline mentally ill');
    expect(cgiWords('improvement', 4)).toBe('No change');
    expect(cgiWords('severity', 8)).toBeNull();
    expect(cgiWords('improvement', 0)).toBeNull();
  });
});

describe('suicide risk notice (R2, R3)', () => {
  const s = (datetime: string, item9: 0 | 1 | 2 | 3 | null, evidence: 'none' | 'thoughts' | 'behaviour' | null) => ({ datetime, item9, evidence });
  it('looks only at the latest session that answered', () => {
    const base = [s('2026-11-20T10:00', 1, 'thoughts'), s('2026-12-04T10:00', 0, 'none')];
    expect(suicideRiskNotice(base)).toBeNull();
    expect(suicideRiskNotice([...base, s('2026-12-11T10:00', 0, 'thoughts')])).toEqual({ date: '2026-12-11', item9: 0, evidence: 'thoughts' });
    expect(suicideRiskNotice([...base, s('2026-12-11T10:00', 1, 'none')])?.item9).toBe(1);
    expect(suicideRiskNotice([...base, s('2026-12-11T10:00', 1, 'none'), s('2026-12-12T10:00', 0, null)])).toBeNull();
    expect(suicideRiskNotice([s('2026-12-11T10:00', null, null)])).toBeNull();
  });
});

describe('episodes (E1 to E6, N1, N2)', () => {
  it('no encounter, no episode', () => {
    expect(mentalHealthEpisodes({ encounters: [], today: '2026-12-18' })).toEqual({ current: null, earlier: [] });
  });
  it('works out a closed episode, an open one and the earlier list', () => {
    const r = mentalHealthEpisodes({
      today: '2026-12-18',
      encounters: [
        enc('c1', '2025-04-14T12:00', { closureReason: 'done' }),
        enc('b1', '2025-02-03T12:00', { items: nine(2) }),
        enc('s1', '2025-04-14T12:00', { items: nine(1) }),
        enc('b2', '2026-12-18T09:00', { items: [], savedTotal: 12, nextSession: '2026-12-15' }),
      ],
    });
    expect(r.earlier).toHaveLength(1);
    expect(r.earlier[0]).toMatchObject({ state: 'closed', start: '2025-02-03', end: '2025-04-14', baselineScore: 18, latestScore: 9 });
    expect(r.current).toMatchObject({ state: 'open', start: '2026-12-18', baselineScore: 12, next: { date: '2026-12-15', due: 'overdue' } });
  });
  it('a closure with no session since is dropped', () => {
    const r = mentalHealthEpisodes({ today: '2026-12-18', encounters: [enc('c', '2026-01-01T10:00', { closureReason: 'x' })] });
    expect(r.current).toBeNull();
  });
  it('N2: upcoming, today, overdue; a closed episode has none', () => {
    const due = (today: string) =>
      mentalHealthEpisodes({ today, encounters: [enc('a', '2026-12-11T10:00', { nextSession: '2026-12-15' })] }).current?.next.due;
    expect([due('2026-12-14'), due('2026-12-15'), due('2026-12-18')]).toEqual(['upcoming', 'today', 'overdue']);
    const closed = mentalHealthEpisodes({
      today: '2026-12-18',
      encounters: [enc('a', '2026-12-11T10:00', { nextSession: '2026-12-15' }), enc('c', '2026-12-17T10:00', { closureReason: 'x' })],
    }).current;
    expect(closed?.next).toEqual({ date: null, due: 'none' });
  });
  it('E1: at the same moment a closure is later than a session', () => {
    const r = mentalHealthEpisodes({
      today: '2026-12-18',
      encounters: [enc('c', '2026-12-11T10:00', { closureReason: 'x' }), enc('a', '2026-12-11T10:00')],
    });
    expect(r.current?.state).toBe('closed');
  });
});

describe('dates (D1, D2)', () => {
  const rules = { today: '2026-12-18', birthDate: '1990-03-15', notBefore: '2026-12-11' };
  it('refuses in order and accepts the same date', () => {
    expect(dateRefusal('2026-12-19', rules)).toBe('future');
    expect(dateRefusal('1990-03-14', rules)).toBe('beforeBirth');
    expect(dateRefusal('2026-12-10', rules)).toBe('beforeEarlier');
    expect(dateRefusal('2026-12-11', rules)).toBeNull();
    expect(dateRefusal('1990-03-15', { ...rules, notBefore: null })).toBeNull();
  });
  it('the next session must be after the session', () => {
    expect(nextSessionRefusal('2026-12-18', '2026-12-18')).toBe('notAfterSession');
    expect(nextSessionRefusal('2026-12-19', '2026-12-18')).toBeNull();
  });
});
