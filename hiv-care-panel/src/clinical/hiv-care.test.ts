import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMonths } from './dates.ts';
import { refuseDiscontinueDate, refuseEnrolDate } from './enrolment.ts';
import { currentArvs } from './regimen.ts';
import { isOverdue, latestResult, nextViralLoadDue, readViralLoad, type Reading } from './viral-load.ts';

const settings = { concepts: { viralLoadNotDetected: 'ND', viralLoadBeyondDetectableLimit: 'BDL' } };
const num = (obsDatetime: string, value: number) => ({ obsDatetime, value });
const code = (uuid: string) => ({ uuid, display: uuid });
const read = (obsDatetime: string, value: number, reading: Reading) => ({ obsDatetime, value, reading });

test('V6 calendar months, clamped to the last day', () => {
  assert.equal(addMonths('2025-08-31', 6), '2026-02-28');
  assert.equal(addMonths('2027-08-31', 6), '2028-02-29');
  assert.equal(addMonths('2026-06-18', 6), '2026-12-18');
  assert.equal(addMonths('2026-11-02', 3), '2027-02-02');
  assert.equal(addMonths('2026-12-31', 2), '2027-02-28');
});

test('V1 readings and the boundary', () => {
  assert.equal(readViralLoad(num('2026-01-01T00:00', 1000), settings), 'suppressed');
  assert.equal(readViralLoad(num('2026-01-01T00:00', 1001), settings), 'notSuppressed');
  assert.equal(readViralLoad(num('2026-01-01T00:00', 0), settings), 'suppressed');
  assert.equal(readViralLoad({ obsDatetime: 'x', value: code('ND') }, settings), 'undetectable');
  assert.equal(readViralLoad({ obsDatetime: 'x', value: code('BDL') }, settings), 'undetectable');
  assert.equal(readViralLoad({ obsDatetime: 'x', value: code('POOR') }, settings), 'unread');
});

test('V5 latest, numeric before coded at the same time', () => {
  const a = num('2026-01-01T10:00', 50);
  const b = { obsDatetime: '2026-01-01T10:00', value: code('ND') };
  assert.equal(latestResult([b, a]), a);
  assert.equal(latestResult([a, num('2026-02-01T00:00', 5)])?.value, 5);
  assert.equal(latestResult([]), undefined);
});

test('V2a 6 months after ART start; V3 overdue only after the day', () => {
  const r = nextViralLoadDue({ enrolled: true, artStartDate: '2026-06-18', results: [] });
  assert.deepEqual(r, { due: '2026-12-18' });
  assert.equal(isOverdue('2026-12-18', '2026-12-18'), false);
  assert.equal(isOverdue('2026-12-18', '2026-12-19'), true);
});

test('V2b and V2c', () => {
  assert.deepEqual(
    nextViralLoadDue({ enrolled: true, artStartDate: '2025-01-01', results: [read('2025-07-01T00:00', 0, 'suppressed')] }),
    { due: '2026-01-01' },
  );
  assert.deepEqual(
    nextViralLoadDue({
      enrolled: true,
      artStartDate: '2025-01-01',
      results: [read('2025-07-01T00:00', 0, 'suppressed'), read('2026-01-02T00:00', 0, 'suppressed')],
    }),
    { due: '2027-01-02' },
  );
});

test('V2d not suppressed brings it forward, only on or after ART start', () => {
  const results = [read('2025-01-01T00:00', 900, 'suppressed'), read('2026-11-02T00:00', 12400, 'notSuppressed')];
  assert.deepEqual(nextViralLoadDue({ enrolled: true, artStartDate: '2024-01-01', results }), { due: '2027-02-02' });
  assert.deepEqual(
    nextViralLoadDue({ enrolled: true, artStartDate: '2024-01-01', results: [read('2023-12-01T00:00', 12400, 'notSuppressed')] }),
    { due: '2024-07-01' },
  );
});

test('V1d an unread result does not count; V2d with overdue', () => {
  const results = [read('2026-01-01T00:00', 5000, 'notSuppressed'), { obsDatetime: '2026-06-01T00:00', value: code('POOR'), reading: 'unread' as const }];
  assert.deepEqual(nextViralLoadDue({ enrolled: true, artStartDate: '2024-01-01', results }), { due: '2026-04-01' });
  assert.equal(isOverdue('2026-04-01', '2026-12-18'), true);
});

test('V4 nothing worked out without enrolment or ART start', () => {
  assert.deepEqual(nextViralLoadDue({ enrolled: false, artStartDate: '2024-01-01', results: [] }), { reason: 'notEnrolled' });
  assert.deepEqual(nextViralLoadDue({ enrolled: true, artStartDate: '', results: [] }), { reason: 'noArtStart' });
  assert.deepEqual(nextViralLoadDue({ enrolled: true, results: [] }), { reason: 'noArtStart' });
});

test('current ARVs: set members only, one line per drug, earliest date', () => {
  const lines = currentArvs(
    [
      { uuid: '1', concept: { uuid: 'LT', display: 'Lamivudine / tenofovir' }, dateActivated: '2026-01-05' },
      { uuid: '2', concept: { uuid: 'DTG', display: 'Dolutegravir' }, dateActivated: '2026-12-18' },
      { uuid: '3', concept: { uuid: 'DTG', display: 'Dolutegravir' }, dateActivated: '2026-01-05' },
      { uuid: '4', concept: { uuid: 'ASA', display: 'Aspirin' }, dateActivated: '2026-01-05' },
    ],
    ['LT', 'DTG'],
  );
  assert.deepEqual(lines.map((l) => [l.concept, l.since]), [['DTG', '2026-01-05'], ['LT', '2026-01-05']]);
});

test('enrol and discontinue dates', () => {
  assert.equal(refuseEnrolDate('2026-12-19', '2026-12-18', '2000-01-01'), 'future');
  assert.equal(refuseEnrolDate('1999-12-31', '2026-12-18', '2000-01-01'), 'beforeBirth');
  assert.equal(refuseEnrolDate('2000-01-01', '2026-12-18', '2000-01-01'), undefined);
  assert.equal(refuseDiscontinueDate('2026-03-09', '2026-12-18', '2026-03-10'), 'beforeEnrolment');
  assert.equal(refuseDiscontinueDate('2026-12-19', '2026-12-18', '2026-03-10'), 'future');
  assert.equal(refuseDiscontinueDate('2026-12-18', '2026-12-18', '2026-03-10'), undefined);
});
