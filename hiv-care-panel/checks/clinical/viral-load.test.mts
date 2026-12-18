// The viral load rules V1 to V6 of the spec, through the functions "Interface names" gives
// `src/clinical/viral-load.ts`: VL_RULES, readViralLoad, latestResult, nextViralLoadDue, isOverdue.
// Pure: no browser, no backend, no clock. The cases are the spec's scenarios 8 to 15 and the
// boundaries of each rule. Not proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  VL_RULES,
  coded,
  isOverdue,
  latestResult,
  nextViralLoadDue,
  readViralLoad,
  result,
  settings,
  specText,
  type Result,
} from './module.mts';

const read = (value: Result['value']) => readViralLoad({ obsDatetime: '2026-11-02T09:00', value }, settings);
const due = (artStartDate: string | null, results: Result[], enrolled = true) =>
  nextViralLoadDue({ enrolled, artStartDate, results });

describe('The rules table', () => {
  const rules = ['V1a', 'V1b', 'V1c', 'V1d', 'V2a', 'V2b', 'V2c', 'V2d', 'V3', 'V4', 'V5', 'V6'];

  test('the spec has these rules', () => {
    for (const r of rules) assert.match(specText, new RegExp(`\\| ${r} \\|`), `the spec's table has ${r}`);
  });

  test('VL_RULES names every rule of the spec by its number, and its sources', () => {
    assert.ok(VL_RULES, 'viral-load.ts exports VL_RULES');
    const text = JSON.stringify(VL_RULES);
    for (const r of rules) assert.ok(text.includes(r), `VL_RULES names ${r}`);
    assert.ok(text.includes('1000'), 'VL_RULES holds the threshold, 1000 copies/mL');
    assert.match(text, /WHO[- ]?2021/, 'VL_RULES cites WHO 2021');
    assert.match(text, /WHO[- ]?2023/, 'VL_RULES cites WHO 2023');
  });
});

describe('V1: reading a result (scenarios 8 to 10)', () => {
  test('V1a: over 1000 copies/mL is not suppressed', () => {
    for (const v of [1001, 5000, 12_400, 1_000_000]) assert.equal(read(v), 'notSuppressed', `${String(v)}`);
  });
  test('V1b: 1000 or less is suppressed; 0 is suppressed, never undetectable', () => {
    for (const v of [1000, 999, 900, 50, 1, 0]) assert.equal(read(v), 'suppressed', `${String(v)}`);
  });
  test('V1c: the site\'s "not detected" and "beyond detectable limit" are undetectable', () => {
    assert.equal(read(coded.notDetected), 'undetectable');
    assert.equal(read(coded.beyondDetectableLimit), 'undetectable');
  });
  test('V1d: "Detected", "Poor sample quality" and an answer not on the list have no reading', () => {
    assert.equal(read(coded.detected), 'unread');
    assert.equal(read(coded.poorSample), 'unread');
    assert.equal(read(coded.other), 'unread');
  });
  test('V1c follows the settings, not CIEL\'s ids', () => {
    const own = { ...settings, concepts: { ...settings.concepts, viralLoadNotDetected: coded.other.uuid } };
    assert.equal(readViralLoad({ obsDatetime: '2026-11-02T09:00', value: coded.other }, own), 'undetectable');
    assert.equal(readViralLoad({ obsDatetime: '2026-11-02T09:00', value: coded.notDetected }, own), 'unread');
  });
});

describe('V5: the latest result', () => {
  test('by date and time, whatever the order given', () => {
    const a = result('2025-07-01', 400);
    const b = result('2026-01-02', 300);
    const c = result('2026-01-02', 200, '14:30');
    assert.deepEqual(latestResult([b, c, a]), c);
    assert.deepEqual(latestResult([c, a, b]), c);
  });
  test('a numeric and a coded result at the same time: the numeric one', () => {
    const n = result('2026-03-01', 150);
    const q = result('2026-03-01', coded.detected);
    assert.deepEqual(latestResult([n, q]), n);
    assert.deepEqual(latestResult([q, n]), n);
  });
  test('a coded result with no reading can be the latest (scenario 10)', () => {
    const q = result('2026-06-01', coded.poorSample);
    assert.deepEqual(latestResult([result('2026-01-01', 300), q]), q);
  });
  test('no results: none', () => {
    assert.ok(latestResult([]) == null);
  });
});

describe('V2: when the next viral load is due', () => {
  test('V2a: 6 months after ART start when none since (scenario 11)', () => {
    assert.deepEqual(due('2026-06-18', []), { due: '2026-12-18' });
  });
  test('V2a: a result before ART start does not count', () => {
    assert.deepEqual(due('2026-06-18', [result('2026-05-01', 300)]), { due: '2026-12-18' });
  });
  test('V2a: a result on the ART start date counts as one since', () => {
    assert.deepEqual(due('2025-01-01', [result('2025-01-01', 300)]), { due: '2026-01-01' });
  });
  test('V2b: only the "6-month" test: due 12 months after ART start (scenario 12)', () => {
    assert.deepEqual(due('2025-01-01', [result('2025-07-01', 400)]), { due: '2026-01-01' });
  });
  test('V2b: a result the day before 9 months on ART is still the "6-month" test', () => {
    assert.deepEqual(due('2025-01-01', [result('2025-09-30', 400)]), { due: '2026-01-01' });
  });
  test('V2c: a result at 9 months on ART is not: due 12 months after it', () => {
    assert.deepEqual(due('2025-01-01', [result('2025-10-01', 400)]), { due: '2026-10-01' });
  });
  test('V2c: otherwise 12 months after the latest result (scenario 12)', () => {
    assert.deepEqual(due('2025-01-01', [result('2025-07-01', 400), result('2026-01-02', 200)]), { due: '2027-01-02' });
  });
  test('V1c results count: undetectable at 6 months, then 12 months after the latest', () => {
    assert.deepEqual(due('2025-01-01', [result('2025-07-01', coded.notDetected)]), { due: '2026-01-01' });
    assert.deepEqual(due('2025-01-01', [result('2025-07-01', coded.notDetected), result('2026-01-02', coded.beyondDetectableLimit)]), {
      due: '2027-01-02',
    });
  });
  test('V1d: a result with no reading does not count (scenario 10)', () => {
    // Counted, it would make V2c give 1 Dec 2026.
    assert.deepEqual(due('2025-01-01', [result('2025-07-01', 400), result('2025-12-01', coded.poorSample)]), { due: '2026-01-01' });
    assert.deepEqual(due('2026-06-18', [result('2026-09-01', coded.detected)]), { due: '2026-12-18' });
  });
  test('V2d: not suppressed brings it to 3 months after (scenario 13)', () => {
    assert.deepEqual(due('2024-01-01', [result('2025-01-01', 900), result('2026-11-02', 12_400)]), { due: '2027-02-02' });
  });
  test('V2d: also when it is the "6-month" test', () => {
    assert.deepEqual(due('2025-01-01', [result('2025-07-01', 5000)]), { due: '2025-10-01' });
  });
  test('V2d: a result over 1000 before ART start does not bring it forward (scenario 13)', () => {
    assert.deepEqual(due('2024-01-01', [result('2023-11-02', 12_400)]), { due: '2024-07-01' });
  });
  test('V2d: only the latest counts; a suppressed result after an unsuppressed one ends it', () => {
    assert.deepEqual(due('2024-01-01', [result('2025-01-01', 5000), result('2025-04-01', 300)]), { due: '2026-04-01' });
  });
  test('V2d: the latest *read* result decides; a later unread one does not (scenario 10)', () => {
    assert.deepEqual(due('2024-01-01', [result('2026-06-01', 5000), result('2026-07-01', coded.poorSample)]), { due: '2026-09-01' });
  });
  test('scenario 14: 5 000 on 1 Jan 2026 after ART start 1 Jan 2024: due 1 Apr 2026', () => {
    assert.deepEqual(due('2024-01-01', [result('2026-01-01', 5000)]), { due: '2026-04-01' });
  });
});

describe('V4: nothing worked out without enrolment or ART start (scenario 15)', () => {
  test('not enrolled', () => {
    assert.deepEqual(due('2024-01-01', [result('2026-01-01', 5000)], false), { reason: 'notEnrolled' });
  });
  test('no ART start date recorded', () => {
    assert.deepEqual(due(null, [result('2026-01-01', 5000)]), { reason: 'noArtStart' });
  });
});

describe('V6: calendar months', () => {
  test('31 Aug + 6 months is the last day of February', () => {
    assert.deepEqual(due('2025-08-31', []), { due: '2026-02-28' });
    assert.deepEqual(due('2023-08-31', []), { due: '2024-02-29' });
  });
  test('31 Mar + 3 months is 30 Jun', () => {
    assert.deepEqual(due('2025-01-01', [result('2025-12-31', 400), result('2026-03-31', 2000)]), { due: '2026-06-30' });
  });
  test('29 Feb + 12 months is 28 Feb', () => {
    assert.deepEqual(due('2023-01-01', [result('2023-07-01', 400), result('2024-02-29', 300)]), { due: '2025-02-28' });
  });
});

describe('V3: overdue', () => {
  test('not on the due date itself; the day after, yes (scenario 11)', () => {
    assert.equal(isOverdue('2026-12-18', '2026-12-18'), false);
    assert.equal(isOverdue('2026-12-18', '2026-12-19'), true);
    assert.equal(isOverdue('2026-12-18', '2026-12-17'), false);
  });
  test('across months and years, as dates not as text of another shape', () => {
    assert.equal(isOverdue('2026-04-01', '2026-12-18'), true);
    assert.equal(isOverdue('2026-12-31', '2027-01-01'), true);
    assert.equal(isOverdue('2027-02-02', '2026-12-18'), false);
  });
});
