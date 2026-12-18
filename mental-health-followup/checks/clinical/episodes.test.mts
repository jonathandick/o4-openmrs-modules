// Rules E1 to E6, N1 and N2 of the spec (scenarios 3, 7, 10, 12, 13 and 15's episodes; a closure
// at the same time as a session; a closure with no session), through what its interface gives
// `src/clinical/episodes.ts`: mentalHealthEpisodes({ encounters, today }). Pure: "today" is handed
// in. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  closure,
  completed,
  episodesOf,
  items,
  lostToFollowup,
  session,
  sessionsOf,
  summaryOf,
  type Episode,
} from './module.mts';

const current = (e: { current: Episode | null }): Episode => {
  assert.ok(e.current, 'there is a current episode');
  return e.current;
};
/** Earlier episodes compared as a set: the spec's interface gives no order (see ../README.md). */
const earlierSummaries = (e: { earlier: Episode[] }) => e.earlier.map(summaryOf).sort((a, b) => a.start.localeCompare(b.start));
const none = { date: null, due: 'none' };

describe('E5: no session at all is no episode', () => {
  test('no encounter', () => assert.deepEqual(episodesOf([]), { current: null, earlier: [] }));
  test('only a closure (E4: it belongs to no episode)', () => {
    const e = episodesOf([closure('2026-12-01')]);
    assert.equal(e.current, null);
    assert.deepEqual(e.earlier, []);
  });
});

describe('E3, E5, N1: one session (scenario 3)', () => {
  const baseline = session('2026-12-18', { time: '09:30', items: items(2, 2, 2, 2, 1, 2, 2, 1, 0), cgiS: 4, nextSession: '2027-01-01', evidence: 'none', plan: 'Made-up plan' });
  const e = episodesOf([baseline]);
  test('an open episode since its baseline, with no end', () => {
    assert.deepEqual(summaryOf(current(e)), {
      state: 'open',
      start: '2026-12-18',
      end: null,
      closureReason: null,
      sessions: 1,
      baselineScore: 14,
      latestScore: 14,
      latestScoreDate: '2026-12-18',
      next: { date: '2027-01-01', due: 'upcoming' },
    });
    assert.deepEqual(e.earlier, []);
  });
  test('its one session is the baseline, with its date and time and score', () => {
    assert.deepEqual(sessionsOf(current(e)), [{ id: baseline.id, datetime: '2026-12-18T09:30', kind: 'baseline', score: 14 }]);
  });
});

describe('E1, E3: sessions in order (scenario 7)', () => {
  const baseline = session('2026-11-20', { items: items(2, 2, 2, 2, 1, 2, 2, 1, 2) });
  const followUp = session('2026-12-04', { time: '12:00', items: items(1, 1, 1, 1, 1, 1, 1, 2, 0), cgiS: 3, cgiI: 2, evidence: 'none' });
  for (const [name, given] of [
    ['given oldest first', [baseline, followUp]],
    ['given newest first', [followUp, baseline]],
  ] as const) {
    test(`${name}: newest first, a follow-up then the baseline; baseline 16, latest 9`, () => {
      const c = current(episodesOf([...given]));
      assert.deepEqual(sessionsOf(c), [
        { id: followUp.id, datetime: '2026-12-04T12:00', kind: 'followUp', score: 9 },
        { id: baseline.id, datetime: '2026-11-20T10:00', kind: 'baseline', score: 16 },
      ]);
      assert.equal(c.start, '2026-11-20');
      assert.equal(c.baselineScore, 16);
      assert.equal(c.latestScore, 9);
      assert.equal(c.latestScoreDate, '2026-12-04');
    });
  }
  test('on one day, the earlier time is the baseline', () => {
    const late = session('2026-12-10', { time: '15:00', total: 6 });
    const early = session('2026-12-10', { time: '08:15', total: 12 });
    const c = current(episodesOf([late, early]));
    assert.deepEqual(
      sessionsOf(c).map((s) => [s.id, s.kind]),
      [
        [late.id, 'followUp'],
        [early.id, 'baseline'],
      ],
    );
    assert.equal(c.baselineScore, 12);
    assert.equal(c.latestScore, 6);
  });
});

describe('P2, P4 within episodes: unscored sessions (scenario 15)', () => {
  test('a session with only a saved total is scored by it', () => {
    const c = current(episodesOf([session('2026-12-10', { savedTotal: 11 })]));
    assert.equal(sessionsOf(c)[0]?.score, 11);
    assert.equal(c.baselineScore, 11);
    assert.equal(c.latestScore, 11);
  });
  test('all nine items and a different saved total: the items’ sum', () => {
    const c = current(episodesOf([session('2026-12-10', { items: items(2, 2, 2, 2, 1, 2, 2, 1, 0), savedTotal: 20 })]));
    assert.equal(sessionsOf(c)[0]?.score, 14);
  });
  test('a session with no item and no total is "not scored", still a session, left out of the latest score', () => {
    const first = session('2026-12-01', { total: 12 });
    const second = session('2026-12-08', { total: 9 });
    const unscored = session('2026-12-15', { evidence: 'none' });
    const c = current(episodesOf([first, second, unscored]));
    assert.deepEqual(
      sessionsOf(c).map((s) => [s.id, s.kind, s.score]),
      [
        [unscored.id, 'followUp', null],
        [second.id, 'followUp', 9],
        [first.id, 'baseline', 12],
      ],
    );
    assert.equal(c.baselineScore, 12);
    assert.equal(c.latestScore, 9, 'the latest scored session');
    assert.equal(c.latestScoreDate, '2026-12-08');
  });
  test('an unscored first session is still the baseline (E3); the baseline score is the first scored session’s (P4)', () => {
    const unscored = session('2026-12-01');
    const scored = session('2026-12-08', { total: 12 });
    const later = session('2026-12-15', { total: 8 });
    const c = current(episodesOf([unscored, scored, later]));
    assert.equal(c.start, '2026-12-01');
    assert.deepEqual(
      sessionsOf(c).map((s) => [s.id, s.kind]),
      [
        [later.id, 'followUp'],
        [scored.id, 'followUp'],
        [unscored.id, 'baseline'],
      ],
    );
    assert.equal(c.baselineScore, 12);
    assert.equal(c.latestScore, 8);
  });
  test('no scored session: no scores', () => {
    const c = current(episodesOf([session('2026-12-01'), session('2026-12-08', { evidence: 'none' })]));
    assert.equal(c.baselineScore, null);
    assert.equal(c.latestScore, null);
    assert.equal(c.latestScoreDate, null);
    assert.equal(c.sessions.length, 2);
  });
});

describe('E2, E3, E6: a closed episode and a new one (scenario 13)', () => {
  const feb3 = session('2025-02-03', { total: 14 });
  const apr14 = session('2025-04-14', { total: 6 });
  const closed = closure('2025-04-14', { time: '16:00', reason: completed });
  const dec18 = session('2026-12-18', { total: 12 });
  const e = episodesOf([dec18, closed, apr14, feb3]);
  test('the current episode is the new one, open since 18 Dec 2026, baseline 12 (not 14)', () => {
    assert.deepEqual(summaryOf(current(e)), {
      state: 'open',
      start: '2026-12-18',
      end: null,
      closureReason: null,
      sessions: 1,
      baselineScore: 12,
      latestScore: 12,
      latestScoreDate: '2026-12-18',
      next: none,
    });
    assert.deepEqual(sessionsOf(current(e)).map((s) => s.kind), ['baseline']);
  });
  test('one earlier episode: 3 Feb 2025 to 14 Apr 2025, 2 sessions, 14 to 6, Completed, no next session', () => {
    assert.deepEqual(earlierSummaries(e), [
      {
        state: 'closed',
        start: '2025-02-03',
        end: '2025-04-14',
        closureReason: completed,
        sessions: 2,
        baselineScore: 14,
        latestScore: 6,
        latestScoreDate: '2025-04-14',
        next: none,
      },
    ]);
  });
  test('the closure is not a session of either episode', () => {
    const ids = [current(e), ...e.earlier].flatMap((x) => x.sessions.map((s) => s.id));
    assert.ok(!ids.includes(closed.id));
    assert.deepEqual(ids.sort(), [feb3.id, apr14.id, dec18.id].sort());
  });
});

describe('E5, N1: the latest episode closed (scenario 12)', () => {
  test('closed, with its dates, reason and sessions, and no next session even if one was planned', () => {
    const e = episodesOf([
      session('2026-12-01', { total: 15, nextSession: '2026-12-11' }),
      session('2026-12-11', { total: 10, nextSession: '2027-01-08' }),
      closure('2026-12-18', { time: '11:00', reason: completed }),
    ]);
    assert.deepEqual(summaryOf(current(e)), {
      state: 'closed',
      start: '2026-12-01',
      end: '2026-12-18',
      closureReason: completed,
      sessions: 2,
      baselineScore: 15,
      latestScore: 10,
      latestScoreDate: '2026-12-11',
      next: none,
    });
    assert.deepEqual(e.earlier, []);
  });
});

describe('E1: at the same date and time a closure counts as later than a session', () => {
  test('a session and a closure both at 14 Apr 2025 10:00, the closure given first: the session is in the closed episode', () => {
    const s1 = session('2025-02-03', { total: 14 });
    const s2 = session('2025-04-14', { time: '10:00', total: 6 });
    const c = closure('2025-04-14', { time: '10:00' });
    for (const given of [
      [c, s2, s1],
      [s1, s2, c],
      [s2, c, s1],
    ]) {
      const e = episodesOf(given);
      assert.deepEqual(summaryOf(current(e)), {
        state: 'closed',
        start: '2025-02-03',
        end: '2025-04-14',
        closureReason: completed,
        sessions: 2,
        baselineScore: 14,
        latestScore: 6,
        latestScoreDate: '2025-04-14',
        next: none,
      });
      assert.deepEqual(e.earlier, []);
    }
  });
  test('a closure a minute before a session: the session begins a new, open episode', () => {
    const e = episodesOf([session('2025-02-03', { total: 14 }), closure('2025-04-14', { time: '09:59' }), session('2025-04-14', { time: '10:00', total: 6 })]);
    assert.equal(current(e).state, 'open');
    assert.equal(current(e).start, '2025-04-14');
    assert.equal(current(e).baselineScore, 6);
    assert.equal(e.earlier.length, 1);
  });
});

describe('E2: what makes a closure', () => {
  test('an encounter with a closure reason is a closure, even with a saved total on it', () => {
    const e = episodesOf([session('2026-12-01', { total: 15 }), closure('2026-12-10', { savedTotal: 3 })]);
    assert.equal(current(e).state, 'closed');
    assert.equal(current(e).sessions.length, 1);
    assert.equal(current(e).latestScore, 15);
  });
  test('an encounter with nothing recorded at all is a session', () => {
    const empty = session('2026-12-01');
    const c = current(episodesOf([empty]));
    assert.equal(c.state, 'open');
    assert.deepEqual(sessionsOf(c), [{ id: empty.id, datetime: '2026-12-01T10:00', kind: 'baseline', score: null }]);
  });
  test('the reason is kept as given (Lost to followup)', () => {
    const e = episodesOf([session('2026-06-01', { total: 9 }), closure('2026-09-01', { reason: lostToFollowup })]);
    assert.equal(current(e).closureReason, lostToFollowup);
  });
});

describe('E4: a closure with no session since the previous closure, or since the start, is not shown', () => {
  test('a closure before any session: one open episode from the session', () => {
    const e = episodesOf([closure('2026-01-05'), session('2026-12-01', { total: 10 })]);
    assert.equal(current(e).state, 'open');
    assert.equal(current(e).start, '2026-12-01');
    assert.deepEqual(e.earlier, []);
  });
  test('two closures in a row: the episode ends with the first; the second belongs to none', () => {
    const e = episodesOf([
      session('2026-06-01', { total: 10 }),
      closure('2026-07-01', { reason: completed }),
      closure('2026-08-01', { reason: lostToFollowup }),
    ]);
    assert.equal(current(e).state, 'closed');
    assert.equal(current(e).end, '2026-07-01');
    assert.equal(current(e).closureReason, completed);
    assert.deepEqual(e.earlier, []);
  });
  test('a stray closure between two episodes changes neither', () => {
    const e = episodesOf([
      session('2025-01-10', { total: 20 }),
      closure('2025-03-01'),
      closure('2025-05-01', { reason: lostToFollowup }),
      session('2026-12-01', { total: 10 }),
    ]);
    assert.equal(current(e).state, 'open');
    assert.equal(current(e).start, '2026-12-01');
    assert.deepEqual(earlierSummaries(e).map((x) => [x.start, x.end, x.closureReason, x.sessions]), [['2025-01-10', '2025-03-01', completed, 1]]);
  });
});

describe('E6: earlier episodes are every episode but the current one', () => {
  test('three episodes, the latest open: two earlier', () => {
    const e = episodesOf([
      session('2024-01-10', { total: 18 }),
      session('2024-02-10', { total: 11 }),
      closure('2024-03-01', { reason: lostToFollowup }),
      session('2025-02-03', { total: 14 }),
      closure('2025-04-14'),
      session('2026-12-01', { total: 10 }),
    ]);
    assert.equal(current(e).start, '2026-12-01');
    assert.deepEqual(
      earlierSummaries(e).map((x) => [x.start, x.end, x.closureReason, x.sessions, x.baselineScore, x.latestScore]),
      [
        ['2024-01-10', '2024-03-01', lostToFollowup, 2, 18, 11],
        ['2025-02-03', '2025-04-14', completed, 1, 14, 14],
      ],
    );
  });
  test('two closed episodes: the latest is current (closed), the other earlier', () => {
    const e = episodesOf([session('2024-01-10', { total: 18 }), closure('2024-03-01'), session('2025-02-03', { total: 14 }), closure('2025-04-14')]);
    assert.equal(current(e).state, 'closed');
    assert.equal(current(e).start, '2025-02-03');
    assert.deepEqual(earlierSummaries(e).map((x) => x.start), ['2024-01-10']);
  });
});

describe('N1, N2: the next session (scenario 10)', () => {
  const planned = (on: string) => current(episodesOf([session('2026-12-01', { total: 12, nextSession: '2026-12-15' })], on)).next;
  test('on 18 Dec 2026, a session planned for 15 Dec is overdue', () => assert.deepEqual(planned('2026-12-18'), { date: '2026-12-15', due: 'overdue' }));
  test('on 16 Dec 2026, the day after, it is already overdue (no grace, C8)', () =>
    assert.deepEqual(planned('2026-12-16'), { date: '2026-12-15', due: 'overdue' }));
  test('on 15 Dec 2026 it is today', () => assert.deepEqual(planned('2026-12-15'), { date: '2026-12-15', due: 'today' }));
  test('on 14 Dec 2026 it is upcoming', () => assert.deepEqual(planned('2026-12-14'), { date: '2026-12-15', due: 'upcoming' }));
  test('the latest session’s next date counts, not an earlier one’s', () => {
    const e = episodesOf([session('2026-11-01', { total: 12, nextSession: '2026-11-15' }), session('2026-11-15', { total: 10, nextSession: '2027-01-05' })]);
    assert.deepEqual(current(e).next, { date: '2027-01-05', due: 'upcoming' });
  });
  test('the latest session planned none: no next session planned, even if an earlier one did (scenario 9)', () => {
    const e = episodesOf([session('2026-12-01', { total: 12, nextSession: '2027-01-10' }), session('2026-12-18', { total: 10 })]);
    assert.deepEqual(current(e).next, none);
  });
  test('a closed episode has no next session', () => {
    const e = episodesOf([session('2026-12-01', { total: 12, nextSession: '2026-12-08' }), closure('2026-12-05')]);
    assert.deepEqual(current(e).next, none);
  });
  test('the next session across a year’s end', () => {
    const e = episodesOf([session('2026-12-18', { total: 12, nextSession: '2027-01-01' })], '2026-12-31');
    assert.deepEqual(current(e).next, { date: '2027-01-01', due: 'upcoming' });
  });
});
