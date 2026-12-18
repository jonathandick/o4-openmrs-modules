// Rules R2 and R3 of the spec (scenario 6's cases and their edges), through what its interface
// gives `src/clinical/risk.ts`: suicideRiskNotice(sessions). Pure. Not proven by planted faults.
// R1 (the notice in the panel) is P6 in phq9.test.mts and scenario 5 in the browser.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { suicideRiskNotice, type Evidence, type Item, type RiskSession } from './module.mts';

const s = (datetime: string, item9: Item, evidence: Evidence): RiskSession => ({
  datetime: datetime.length === 10 ? `${datetime}T10:00` : datetime,
  item9,
  evidence,
});
/** The notice's three fields only. */
const notice = (sessions: RiskSession[]) => {
  const n = suicideRiskNotice(sessions);
  return n === null ? null : { date: n.date, item9: n.item9, evidence: n.evidence };
};

// Scenario 6's first two sessions.
const nov20 = s('2026-11-20', 1, 'thoughts');
const dec4 = s('2026-12-04', 0, 'none');

describe('R2: the latest session that answered item 9 or the evidence decides', () => {
  test('no session: no notice', () => assert.equal(suicideRiskNotice([]), null));
  test('scenario 6: 20 Nov (item 9 "Several days", thoughts), then 4 Dec (0, none): no notice', () => {
    assert.equal(notice([nov20, dec4]), null);
  });
  test('scenario 6: then 11 Dec with item 9 0 and "Suicidal thoughts": the notice names 11 Dec and thoughts', () => {
    assert.deepEqual(notice([nov20, dec4, s('2026-12-11', 0, 'thoughts')]), { date: '2026-12-11', item9: 0, evidence: 'thoughts' });
  });
  test('scenario 6: instead 11 Dec with item 9 "Several days" and "None": the notice names item 9', () => {
    assert.deepEqual(notice([nov20, dec4, s('2026-12-11', 1, 'none')]), { date: '2026-12-11', item9: 1, evidence: 'none' });
  });
  test('scenario 6: a later session with item 9 0 and no evidence answer takes it away (R3)', () => {
    assert.equal(notice([nov20, dec4, s('2026-12-11', 1, 'none'), s('2026-12-15', 0, null)]), null);
  });
  test('a later session with evidence "None" and item 9 unanswered takes it away (R3)', () => {
    assert.equal(notice([s('2026-12-11', 2, 'behaviour'), s('2026-12-15', null, 'none')]), null);
  });
  test('"Suicidal behaviour" with item 9 unanswered shows it, item 9 empty', () => {
    assert.deepEqual(notice([dec4, s('2026-12-11', null, 'behaviour')]), { date: '2026-12-11', item9: null, evidence: 'behaviour' });
  });
  test('item 9 positive with no evidence answer shows it, evidence empty', () => {
    assert.deepEqual(notice([s('2026-12-11', 3, null)]), { date: '2026-12-11', item9: 3, evidence: null });
    assert.deepEqual(notice([s('2026-12-11', 2, null)]), { date: '2026-12-11', item9: 2, evidence: null });
  });
  test('a later session that answered neither is passed over: the earlier one still decides', () => {
    assert.deepEqual(notice([s('2026-12-11', 2, 'behaviour'), s('2026-12-15', null, null)]), {
      date: '2026-12-11',
      item9: 2,
      evidence: 'behaviour',
    });
    assert.equal(notice([s('2026-12-11', 0, 'none'), s('2026-12-15', null, null)]), null);
  });
  test('only sessions that answered neither: no notice', () => {
    assert.equal(notice([s('2026-12-11', null, null), s('2026-12-15', null, null)]), null);
  });
  test('the latest by date and time, whatever order the sessions are given in', () => {
    const given = [s('2026-12-11', 1, 'thoughts'), s('2026-12-15', 0, 'none'), s('2026-11-20', 2, 'behaviour')];
    assert.equal(notice(given), null);
    assert.equal(notice([...given].reverse()), null);
    const positiveLast = [s('2026-12-15', 0, 'none'), s('2026-12-17', 1, 'none'), s('2026-11-20', 0, 'none')];
    assert.deepEqual(notice(positiveLast), { date: '2026-12-17', item9: 1, evidence: 'none' });
  });
  test('on one day the later time decides; the notice gives the day', () => {
    assert.deepEqual(notice([s('2026-12-11T09:00', 0, 'none'), s('2026-12-11T14:30', 0, 'thoughts')]), {
      date: '2026-12-11',
      item9: 0,
      evidence: 'thoughts',
    });
    assert.equal(notice([s('2026-12-11T14:30', 0, 'none'), s('2026-12-11T09:00', 0, 'thoughts')]), null);
  });
  test('sessions of an earlier episode count: the latest of all the patient’s sessions', () => {
    assert.deepEqual(notice([s('2025-02-03', 3, 'behaviour')]), { date: '2025-02-03', item9: 3, evidence: 'behaviour' });
  });
});

describe('R3: only a later session’s answers take the notice away', () => {
  test('item 9 0 with thoughts keeps it; 0 with none removes it', () => {
    const shown = [s('2026-12-11', 1, 'thoughts'), s('2026-12-15', 0, 'thoughts')];
    assert.notEqual(notice(shown), null);
    assert.equal(notice([...shown, s('2026-12-17', 0, 'none')]), null);
  });
  test('evidence none with item 9 positive keeps it', () => {
    assert.notEqual(notice([s('2026-12-11', 0, 'thoughts'), s('2026-12-15', 1, 'none')]), null);
  });
  test('the result is the same however often it is asked (nothing is remembered or dismissed)', () => {
    const sessions = [s('2026-12-11', 1, 'thoughts')];
    assert.deepEqual(notice(sessions), notice(sessions));
    assert.deepEqual(sessions, [s('2026-12-11', 1, 'thoughts')], 'the sessions given are not changed');
  });
});
