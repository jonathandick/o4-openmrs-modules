// Episodes, the status, the flags and the cured criteria, rules E1 to E4, S1 to S3, F1 to F4 and
// D1 of the spec, through what its interface gives `src/clinical/episodes.ts`: nutritionStatus and
// curedCriteria. The cases are the spec's scenarios 2, 3, 9 and 11 to 19, its mockups 4, 6 and 8,
// and the edges of each rule. Pure: no browser, no backend, no clock ("today" is handed in). Not
// proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  adm,
  curedCriteria,
  dis,
  flagsOf,
  ids,
  shuffled,
  sorted,
  specText,
  standardHistory,
  statusOf,
  visit,
  work,
  type Flag,
  type Rec,
} from './module.mts';

/** The flags without the order of the two dates of a weight loss (the spec does not fix it). */
const plain = (fs: Flag[]): unknown[] =>
  fs
    .map((f) => (f.flag === 'weightLoss' ? { flag: f.flag, dates: sorted(f.dates) } : f))
    .sort((a, b) => a.flag.localeCompare(b.flag));
const flagNames = (fs: Flag[]): string[] => sorted(fs.map((f) => f.flag));

describe('The rules table', () => {
  test('the spec has rules E1 to E4, S1 to S3, F1 to F4, D1 and D2', () => {
    for (const r of ['E1', 'E2', 'E3', 'E4', 'S1', 'S2', 'S3', 'F1', 'F2', 'F3', 'F4', 'D1', 'D2']) {
      assert.match(specText, new RegExp(`\\| ${r} \\|`), r);
    }
  });
});

describe('S1: not in the programme (scenario 2)', () => {
  test('no record', () => {
    assert.deepEqual(work([]), { episodes: [], outside: [], status: { status: 'notEnrolled' } });
  });
});

describe('E4: a record outside any episode (scenario 19)', () => {
  test('a visit on 1 Dec 2026 and no admission: not in the programme, the visit outside', () => {
    const v = visit('2026-12-01', 7.0, 110);
    const w = work([v]);
    assert.deepEqual(w.status, { status: 'notEnrolled' });
    assert.deepEqual(w.episodes, []);
    assert.deepEqual(ids(w.outside), [v.id]);
  });
  test('a discharge and no admission: outside', () => {
    const d = dis('2026-12-01', 'defaulted');
    const w = work([d]);
    assert.deepEqual(w.status, { status: 'notEnrolled' });
    assert.deepEqual(ids(w.outside), [d.id]);
  });
  test('a visit before the admission: outside; the episode starts at the admission', () => {
    const v = visit('2026-11-13', 7.0, 110);
    const a = adm('2026-11-20', 7.1, 108);
    const w = work([v, a]);
    assert.deepEqual(ids(w.outside), [v.id]);
    assert.equal(w.episodes.length, 1);
    assert.equal(w.episodes[0]!.admission.id, a.id);
    assert.deepEqual(w.episodes[0]!.visits, []);
    assert.equal(w.status.status, 'inProgramme');
  });
  test('a visit after the discharge, and a second discharge: outside; the status stays discharged', () => {
    const a = adm('2026-10-01', 7.1, 108);
    const d = dis('2026-11-01', 'transferred');
    const v = visit('2026-11-08', 7.4, 112);
    const d2 = dis('2026-11-15', 'died');
    const w = work([a, d, v, d2]);
    assert.deepEqual(sorted(ids(w.outside)), sorted([v.id, d2.id]));
    assert.equal(w.status.status, 'discharged');
    assert.equal((w.status as { outcome: string }).outcome, 'transferred');
    assert.deepEqual(w.episodes[0]!.visits, []);
  });
});

describe('S2: in the programme (scenarios 3 and 9; mockup 4)', () => {
  test('the standard history on 18 Dec 2026: week 5, next visit due today, not overdue, no flag', () => {
    assert.deepEqual(statusOf(standardHistory()), {
      status: 'inProgramme',
      admittedOn: '2026-11-20',
      week: 5,
      nextVisit: '2026-12-18',
      overdue: false,
      curedMet: false,
      flags: [],
    });
  });
  test('admitted today: week 1, next visit due 25 Dec 2026', () => {
    assert.deepEqual(statusOf([adm('2026-12-18', 7.1, 108, { time: '09:00' })]), {
      status: 'inProgramme',
      admittedOn: '2026-12-18',
      week: 1,
      nextVisit: '2026-12-25',
      overdue: false,
      curedMet: false,
      flags: [],
    });
  });
  test('scenario 9 after the visit: week 5, next visit due 25 Dec 2026', () => {
    const s = statusOf([...standardHistory(), visit('2026-12-18', 8.1, 121, { time: '09:00', sachets: 23 })]);
    assert.equal(s.status, 'inProgramme');
    assert.equal((s as { week: number }).week, 5);
    assert.equal((s as { nextVisit: string }).nextVisit, '2026-12-25');
  });
  test('the week: 1 for days 0 to 6, 2 from day 7', () => {
    const a = [adm('2026-11-20', 7.1, 108)];
    assert.equal((statusOf(a, { today: '2026-11-20' }) as { week: number }).week, 1);
    assert.equal((statusOf(a, { today: '2026-11-26' }) as { week: number }).week, 1);
    assert.equal((statusOf(a, { today: '2026-11-27' }) as { week: number }).week, 2);
    assert.equal((statusOf(a, { today: '2026-12-17' }) as { week: number }).week, 4);
  });
  test('mockup 6: admitted 21 Oct 2026, on 18 Dec: week 9', () => {
    assert.equal((statusOf([adm('2026-10-21', 6.4, 104, { oedema: 'plus1' })]) as { week: number }).week, 9);
  });
  test('overdue only after the date due: latest 11 Dec, due 18 Dec; overdue on 19 Dec', () => {
    const s = statusOf(standardHistory(), { today: '2026-12-19' });
    assert.equal((s as { nextVisit: string }).nextVisit, '2026-12-18');
    assert.equal((s as { overdue: boolean }).overdue, true);
  });
  test('visitIntervalDays is followed: 14 gives 25 Dec', () => {
    const s = statusOf(standardHistory(), { settings: { visitIntervalDays: 14 } });
    assert.equal((s as { nextVisit: string }).nextVisit, '2026-12-25');
    assert.equal((s as { overdue: boolean }).overdue, false);
  });
  test('the order the records are given in does not matter (E1)', () => {
    assert.deepEqual(statusOf(shuffled(standardHistory())), statusOf(standardHistory()));
  });
});

describe('E1 and E2: the records of an episode', () => {
  test('the standard history: one episode, its visits newest first, no discharge, no outcome', () => {
    const h = standardHistory();
    const w = work(shuffled(h));
    assert.equal(w.episodes.length, 1);
    const e = w.episodes[0]!;
    assert.equal(e.admission.id, h[0]!.id);
    assert.deepEqual(ids(e.visits), [h[3]!.id, h[2]!.id, h[1]!.id]);
    assert.equal(e.discharge, null);
    assert.equal(e.outcome, null);
    assert.deepEqual(w.outside, []);
  });
  test('at the same date and time an admission comes before a visit', () => {
    const a = adm('2026-11-20', 7.1, 108, { time: '10:00' });
    const v = visit('2026-11-20', 7.1, 108, { time: '10:00' });
    const w = work([v, a]);
    assert.deepEqual(w.outside, []);
    assert.deepEqual(ids(w.episodes[0]!.visits), [v.id]);
  });
  test('at the same date and time a visit comes before a discharge', () => {
    const a = adm('2026-11-20', 7.1, 108);
    const v = visit('2026-11-27', 7.3, 110, { time: '10:00' });
    const d = dis('2026-11-27', 'transferred', { time: '10:00' });
    const w = work([d, v, a]);
    assert.deepEqual(w.outside, []);
    assert.deepEqual(ids(w.episodes[0]!.visits), [v.id]);
    assert.equal(w.episodes[0]!.discharge?.id, d.id);
    assert.equal(w.status.status, 'discharged');
  });
  test('at the same date and time an admission comes before a discharge', () => {
    const a = adm('2026-11-20', 7.1, 108, { time: '10:00' });
    const d = dis('2026-11-20', 'transferred', { time: '10:00' });
    const w = work([d, a]);
    assert.deepEqual(w.outside, []);
    assert.equal(w.status.status, 'discharged');
  });
  test('the time decides within a day: a visit at 08:00 before a discharge at 09:00 on the same day', () => {
    const a = adm('2026-09-04', 8.0, 109);
    const v = visit('2026-12-18', 10.6, 128, { time: '08:00' });
    const d = dis('2026-12-18', 'cured', { time: '09:00' });
    const w = work([d, v, a]);
    assert.deepEqual(w.outside, []);
    assert.deepEqual(ids(w.episodes[0]!.visits), [v.id]);
  });
});

describe('E3: an admission while an episode is open', () => {
  test('opens a new episode; the earlier one has outcome "not recorded"', () => {
    const a1 = adm('2026-10-01', 6.8, 106);
    const v1 = visit('2026-10-08', 6.9, 108);
    const a2 = adm('2026-11-20', 7.1, 108);
    const v2 = visit('2026-11-27', 7.3, 110);
    const w = work([v2, a1, a2, v1]);
    assert.equal(w.episodes.length, 2);
    const [latest, earlier] = w.episodes as [(typeof w.episodes)[0], (typeof w.episodes)[0]];
    assert.equal(latest.admission.id, a2.id, 'newest first');
    assert.deepEqual(ids(latest.visits), [v2.id]);
    assert.equal(latest.outcome, null);
    assert.equal(earlier.admission.id, a1.id);
    assert.deepEqual(ids(earlier.visits), [v1.id]);
    assert.equal(earlier.discharge, null);
    assert.equal(earlier.outcome, 'notRecorded');
    assert.equal(w.status.status, 'inProgramme');
    assert.equal((w.status as { admittedOn: string }).admittedOn, '2026-11-20');
  });
  test('two admissions, then a discharge: the earlier "not recorded", the latest discharged', () => {
    const w = work([adm('2026-10-01', 6.8, 106), adm('2026-11-20', 7.1, 108), dis('2026-12-11', 'defaulted')]);
    assert.equal(w.episodes.length, 2);
    assert.equal(w.episodes[1]!.outcome, 'notRecorded');
    assert.equal(w.episodes[0]!.outcome, 'defaulted');
    assert.deepEqual(w.status, { status: 'discharged', admittedOn: '2026-11-20', dischargedOn: '2026-12-11', outcome: 'defaulted', weeks: 3 });
  });
});

describe('S3: discharged (scenarios 16, 17 and 18; mockup 8)', () => {
  test('scenario 18 before the readmission: discharged defaulted on 17 Mar 2026 after 6 weeks', () => {
    const w = work([adm('2026-02-03', 6.9, 110), visit('2026-02-10', 7.0, 111), dis('2026-03-17', 'defaulted')]);
    assert.deepEqual(w.status, { status: 'discharged', admittedOn: '2026-02-03', dischargedOn: '2026-03-17', outcome: 'defaulted', weeks: 6 });
    assert.equal(w.episodes[0]!.outcome, 'defaulted');
  });
  test('scenario 16: admitted 4 Sep, discharged cured 18 Dec 2026: 15 weeks', () => {
    const s = statusOf([
      adm('2026-09-04', 8.0, 109),
      visit('2026-12-11', 10.4, 126),
      visit('2026-12-18', 10.6, 128, { time: '08:00' }),
      dis('2026-12-18', 'cured', { time: '09:00' }),
    ]);
    assert.deepEqual(s, { status: 'discharged', admittedOn: '2026-09-04', dischargedOn: '2026-12-18', outcome: 'cured', weeks: 15 });
  });
  test('the weeks are whole: 41 days is 5, 42 days is 6', () => {
    assert.equal((statusOf([adm('2026-11-20', 7.1, 108), dis('2026-12-31', 'transferred')], { today: '2027-01-05' }) as { weeks: number }).weeks, 5);
    assert.equal((statusOf([adm('2026-11-20', 7.1, 108), dis('2027-01-01', 'transferred')], { today: '2027-01-05' }) as { weeks: number }).weeks, 6);
  });
  test('scenario 17: each outcome is named', () => {
    for (const o of ['cured', 'defaulted', 'transferred', 'nonResponder', 'died'] as const) {
      const s = statusOf([adm('2026-11-20', 7.1, 108), visit('2026-12-11', 7.9, 118), dis('2026-12-11', o, { time: '11:00' })]);
      assert.equal(s.status, 'discharged', o);
      assert.equal((s as { outcome: string }).outcome, o);
      assert.equal((s as { dischargedOn: string }).dischargedOn, '2026-12-11');
    }
  });
  test('no flag once discharged, whatever the weights', () => {
    const s = statusOf([
      adm('2026-10-21', 6.4, 104),
      visit('2026-10-28', 6.6, 106),
      visit('2026-11-04', 6.5, 107),
      visit('2026-11-11', 6.3, 106, { oedema: 'plus3' }),
      dis('2026-11-12', 'transferred'),
    ]);
    assert.equal(s.status, 'discharged');
    const flags = (s as { flags?: unknown[] }).flags;
    assert.ok(flags === undefined || flags.length === 0, 'no flags');
  });
  test('scenario 18: readmitted today: in the programme, one row, the earlier episode discharged defaulted', () => {
    const a1 = adm('2026-02-03', 6.9, 110);
    const v1 = visit('2026-02-10', 7.0, 111);
    const d1 = dis('2026-03-17', 'defaulted');
    const a2 = adm('2026-12-18', 7.1, 108, { time: '09:00' });
    const w = work([a2, d1, v1, a1]);
    assert.equal(w.episodes.length, 2);
    assert.equal(w.episodes[0]!.admission.id, a2.id);
    assert.deepEqual(w.episodes[0]!.visits, []);
    assert.equal(w.episodes[1]!.admission.id, a1.id);
    assert.deepEqual(ids(w.episodes[1]!.visits), [v1.id]);
    assert.equal(w.episodes[1]!.discharge?.id, d1.id);
    assert.equal(w.episodes[1]!.outcome, 'defaulted');
    assert.deepEqual(w.outside, []);
    assert.equal(w.status.status, 'inProgramme');
    assert.equal((w.status as { week: number }).week, 1);
  });
});

/** Scenario 11's child: admitted 21 Oct 2026 at 6.4 kg, visits 28 Oct 6.6, 4 Nov 6.5, 11 Nov at a weight. */
const scenario11 = (latestKg: number): Rec[] => [
  adm('2026-10-21', 6.4, 104, { oedema: 'plus1' }),
  visit('2026-10-28', 6.6, 106),
  visit('2026-11-04', 6.5, 107),
  visit('2026-11-11', latestKg, 106),
];

describe('F1: weight lost at the two latest measurements (scenario 11; mockup 6)', () => {
  test('6.6, 6.5, 6.3: the flag names 4 Nov and 11 Nov 2026', () => {
    assert.deepEqual(plain(flagsOf(statusOf(scenario11(6.3), { today: '2026-11-12' }))), [
      { flag: 'weightLoss', dates: ['2026-11-04', '2026-11-11'] },
    ]);
  });
  test('11 Nov at 6.5 (equal): no weight-loss flag', () => {
    assert.deepEqual(flagsOf(statusOf(scenario11(6.5), { today: '2026-11-12' })), []);
  });
  test('the admission counts: 6.6 at admission, 6.5, 6.4: flagged with the two visits', () => {
    const s = statusOf([adm('2026-11-20', 6.6, 108), visit('2026-11-27', 6.5, 108), visit('2026-12-04', 6.4, 108)], { today: '2026-12-05' });
    assert.deepEqual(plain(flagsOf(s)), [{ flag: 'weightLoss', dates: ['2026-11-27', '2026-12-04'] }]);
  });
  test('one loss alone: none', () => {
    assert.deepEqual(flagsOf(statusOf([adm('2026-11-20', 6.6, 108), visit('2026-11-27', 6.5, 108)], { today: '2026-11-28' })), []);
  });
  test('two losses, then a gain at the latest: none', () => {
    const s = statusOf([...scenario11(6.3), visit('2026-11-18', 6.5, 107)], { today: '2026-11-19' });
    assert.deepEqual(flagsOf(s), []);
  });
  test('mockup 6, on 18 Dec 2026: weight loss and no visit for 37 days, nothing else', () => {
    const fs = flagsOf(statusOf(scenario11(6.3)));
    assert.deepEqual(plain(fs), [
      { flag: 'missedVisit', days: 37 },
      { flag: 'weightLoss', dates: ['2026-11-04', '2026-11-11'] },
    ]);
  });
});

describe('F2: +++ at the latest visit (scenario 12)', () => {
  test('the standard history with a visit on 15 Dec 2026 at +++: flagged, dated 15 Dec', () => {
    const s = statusOf([...standardHistory(), visit('2026-12-15', 8.0, 119, { oedema: 'plus3' })]);
    assert.deepEqual(flagsOf(s), [{ flag: 'severeOedema', date: '2026-12-15' }]);
  });
  test('with ++ instead: none', () => {
    const s = statusOf([...standardHistory(), visit('2026-12-15', 8.0, 119, { oedema: 'plus2' })]);
    assert.deepEqual(flagsOf(s), []);
  });
  test('+++ at an earlier visit, none at the latest: none', () => {
    const s = statusOf([...standardHistory(), visit('2026-12-15', 8.0, 119, { oedema: 'plus3' }), visit('2026-12-17', 8.1, 120)]);
    assert.deepEqual(flagsOf(s), []);
  });
});

describe('F3: no visit for missedVisitDays or more (scenario 13)', () => {
  const without11Dec = (): Rec[] => standardHistory().slice(0, 3);
  test('latest 4 Dec 2026, on 18 Dec: 14 days; the next visit was due 11 Dec', () => {
    const s = statusOf(without11Dec());
    assert.deepEqual(flagsOf(s), [{ flag: 'missedVisit', days: 14 }]);
    assert.equal((s as { nextVisit: string }).nextVisit, '2026-12-11');
    assert.equal((s as { overdue: boolean }).overdue, true);
  });
  test('on 17 Dec (13 days): none, and still overdue', () => {
    const s = statusOf(without11Dec(), { today: '2026-12-17' });
    assert.deepEqual(flagsOf(s), []);
    assert.equal((s as { overdue: boolean }).overdue, true);
  });
  test('on 25 Dec: 21 days', () => {
    assert.deepEqual(flagsOf(statusOf(without11Dec(), { today: '2026-12-25' })), [{ flag: 'missedVisit', days: 21 }]);
  });
  test('the admission is a measurement: admitted 4 Dec, no visit, on 18 Dec: 14 days', () => {
    assert.deepEqual(flagsOf(statusOf([adm('2026-12-04', 7.1, 108)])), [{ flag: 'missedVisit', days: 14 }]);
  });
  test('missedVisitDays is followed: 10, latest 8 Dec: flagged on 18 Dec, not on 17 Dec', () => {
    const r = [adm('2026-12-01', 7.1, 108), visit('2026-12-08', 7.3, 110)];
    assert.deepEqual(flagsOf(statusOf(r, { settings: { missedVisitDays: 10 } })), [{ flag: 'missedVisit', days: 10 }]);
    assert.deepEqual(flagsOf(statusOf(r, { today: '2026-12-17', settings: { missedVisitDays: 10 } })), []);
  });
});

describe('F4: nonResponseWeeks after admission without the cured criteria (scenario 14)', () => {
  const since = (admitted: string, latestTwo: [number, number]): Rec[] => [
    adm(admitted, 6.0, 110),
    visit('2026-12-04', 7.0, latestTwo[0]),
    visit('2026-12-11', 7.2, latestTwo[1]),
  ];
  test('admitted 28 Aug 2026, every MUAC under 125 mm, on 18 Dec (112 days): flagged, 16 weeks', () => {
    assert.deepEqual(flagsOf(statusOf(since('2026-08-28', [118, 120]))), [{ flag: 'slowResponse', weeks: 16 }]);
  });
  test('admitted 29 Aug 2026 (111 days): none', () => {
    assert.deepEqual(flagsOf(statusOf(since('2026-08-29', [118, 120]))), []);
  });
  test('admitted 28 Aug with the two latest at 126 and 127 mm, no oedema: none (D1 met)', () => {
    const s = statusOf(since('2026-08-28', [126, 127]));
    assert.deepEqual(flagsOf(s), []);
    assert.equal((s as { curedMet: boolean }).curedMet, true);
  });
  test('nonResponseWeeks is followed: 12, admitted 25 Sep 2026 (84 days): flagged', () => {
    const fs = flagsOf(statusOf(since('2026-09-25', [118, 120]), { settings: { nonResponseWeeks: 12 } }));
    assert.deepEqual(flagNames(fs), ['slowResponse']);
    assert.deepEqual(flagsOf(statusOf(since('2026-09-26', [118, 120]), { settings: { nonResponseWeeks: 12 } })), []);
  });
});

describe('D1: the cured criteria (scenario 15)', () => {
  const episodeOf = (records: Rec[]) => work(records).episodes[0]!;
  const latestTwo = (a: number, b: number, o: { oedemaA?: 'none' | 'plus1'; oedemaB?: 'none' | 'plus1' } = {}): Rec[] => [
    adm('2026-09-04', 8.0, 110),
    visit('2026-12-04', 9.0, a, { oedema: o.oedemaA ?? 'none' }),
    visit('2026-12-11', 9.2, b, { oedema: o.oedemaB ?? 'none' }),
  ];
  test('124 and 126 mm: not met, resting on 4 Dec and 11 Dec', () => {
    const r = curedCriteria(episodeOf(latestTwo(124, 126)));
    assert.equal(r.met, false);
    assert.deepEqual(sorted(r.dates), ['2026-12-04', '2026-12-11']);
  });
  test('125 and 125 mm, no oedema: met', () => {
    const r = curedCriteria(episodeOf(latestTwo(125, 125)));
    assert.equal(r.met, true);
    assert.deepEqual(sorted(r.dates), ['2026-12-04', '2026-12-11']);
  });
  test('126 and 128 mm with + at the latest: not met', () => {
    assert.equal(curedCriteria(episodeOf(latestTwo(126, 128, { oedemaB: 'plus1' }))).met, false);
  });
  test('+ at the one before the latest: not met', () => {
    assert.equal(curedCriteria(episodeOf(latestTwo(126, 128, { oedemaA: 'plus1' }))).met, false);
  });
  test('admitted at 110 mm with one visit at 130 mm: not met (the admission counts as one)', () => {
    const r = curedCriteria(episodeOf([adm('2026-12-04', 7.1, 110), visit('2026-12-11', 7.4, 130)]));
    assert.equal(r.met, false);
    assert.deepEqual(sorted(r.dates), ['2026-12-04', '2026-12-11']);
  });
  test('the admission alone: not met, resting on its date', () => {
    const r = curedCriteria(episodeOf([adm('2026-12-04', 7.1, 130, { oedema: 'plus1' })]));
    assert.equal(r.met, false);
    assert.deepEqual(r.dates, ['2026-12-04']);
  });
  test('only the two latest count: 130, 120, 126 not met; 124, 125, 126 met', () => {
    const a = adm('2026-09-04', 8.0, 110);
    assert.equal(curedCriteria(episodeOf([a, visit('2026-11-27', 9, 130), visit('2026-12-04', 9, 120), visit('2026-12-11', 9, 126)])).met, false);
    const b = adm('2026-09-04', 8.0, 110);
    assert.equal(curedCriteria(episodeOf([b, visit('2026-11-27', 9, 124), visit('2026-12-04', 9, 125), visit('2026-12-11', 9, 126)])).met, true);
  });
  test('weight is not part of it: the weight falling, MUAC 125 and 126 mm: met', () => {
    assert.equal(curedCriteria(episodeOf([adm('2026-09-04', 8.0, 110), visit('2026-12-04', 9.0, 125), visit('2026-12-11', 8.5, 126)])).met, true);
  });
  test('the status says the same as curedCriteria', () => {
    for (const r of [latestTwo(124, 126), latestTwo(125, 125), latestTwo(126, 128, { oedemaB: 'plus1' })]) {
      const w = work(r);
      assert.equal((w.status as { curedMet: boolean }).curedMet, curedCriteria(w.episodes[0]!).met);
    }
  });
  test('scenario 16: 126 mm on 11 Dec and 128 mm on 18 Dec at 08:00: met', () => {
    const r = curedCriteria(episodeOf([adm('2026-09-04', 8.0, 109), visit('2026-12-11', 10.4, 126), visit('2026-12-18', 10.6, 128, { time: '08:00' })]));
    assert.equal(r.met, true);
    assert.deepEqual(sorted(r.dates), ['2026-12-11', '2026-12-18']);
  });
});
