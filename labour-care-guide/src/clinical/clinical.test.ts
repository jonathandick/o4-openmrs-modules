// The author's own tests of the pure functions, run with `node --test src/clinical/`.
// They are not the module's checks, which are written separately from the spec.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALERT_TABLE, TIME_RULES } from './alert-table.ts';
import { isAlert } from './alerts.ts';
import { mayStart, readNumber, refuseTime } from './entry.ts';
import { buildGrid, columnStart, localMinute } from './grid.ts';

const at = (text: string) => new Date(text).getTime();

test('the table has the 20 rows and 6 time rules of the spec, numbered in order', () => {
  assert.deepEqual(
    ALERT_TABLE.map((line) => line.row),
    Array.from({ length: 20 }, (_, i) => i + 1),
  );
  assert.deepEqual(
    TIME_RULES.map((line) => line.rule),
    ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
  );
});

test('baseline FHR: under 110, or 160 and over', () => {
  assert.equal(isAlert('baselineFhr', 109), true);
  assert.equal(isAlert('baselineFhr', 110), false);
  assert.equal(isAlert('baselineFhr', 159), false);
  assert.equal(isAlert('baselineFhr', 160), true);
});

test('contractions: 2 or fewer, or more than 5', () => {
  assert.equal(isAlert('contractionsPer10Min', 2), true);
  assert.equal(isAlert('contractionsPer10Min', 3), false);
  assert.equal(isAlert('contractionsPer10Min', 5), false);
  assert.equal(isAlert('contractionsPer10Min', 6), true);
});

test('other rows of the table at their edges', () => {
  assert.equal(isAlert('temperature', 37.5), true);
  assert.equal(isAlert('temperature', 37.4), false);
  assert.equal(isAlert('temperature', 34.9), true);
  assert.equal(isAlert('diastolicBp', 90), true);
  assert.equal(isAlert('diastolicBp', 89), false);
  assert.equal(isAlert('contractionDuration', 20), false);
  assert.equal(isAlert('contractionDuration', 61), true);
  assert.equal(isAlert('amnioticFluid', 'M+++'), true);
  assert.equal(isAlert('amnioticFluid', 'M++'), false);
  assert.equal(isAlert('fetalPosition', 'T'), true);
  assert.equal(isAlert('fetalPosition', 'A'), false);
  assert.equal(isAlert('urineProtein', '+'), false);
  assert.equal(isAlert('urineProtein', '++'), true);
  assert.equal(isAlert('descent', '5/5'), false);
  assert.equal(isAlert('cervix', 5), false);
});

test('an empty field is no observation; impossible values are refused, alarming ones are not', () => {
  assert.deepEqual(readNumber('baselineFhr', '  '), { empty: true });
  assert.deepEqual(readNumber('baselineFhr', '60'), { value: 60 });
  assert.equal('refused' in readNumber('baselineFhr', 'abc'), true);
  assert.equal('refused' in readNumber('baselineFhr', '400'), true);
  assert.equal('refused' in readNumber('contractionsPer10Min', '2.5'), true);
  assert.equal(mayStart(4), false);
  assert.equal(mayStart(5), true);
});

test('a time of observation in the future or before active labour is refused', () => {
  const now = at('2026-12-12T08:10');
  assert.equal(refuseTime(at('2026-12-12T08:11'), now), 'inTheFuture');
  assert.equal(refuseTime(at('2026-12-12T07:30'), now, at('2026-12-12T06:00')), undefined);
  assert.equal(refuseTime(at('2026-12-12T05:59'), now, at('2026-12-12T06:00')), 'beforeActiveLabour');
});

test('the grid: columns from the diagnosis, each observation in its half hour, alerts listed', () => {
  const start = at('2026-12-12T06:00');
  const grid = buildGrid(
    ['baselineFhr', 'contractionsPer10Min', 'cervix'],
    start,
    [
      { id: 'a', key: 'cervix', value: 5, at: start },
      { id: 'b', key: 'baselineFhr', value: 140, at: at('2026-12-12T07:30') },
      { id: 'c', key: 'baselineFhr', value: 104, at: at('2026-12-12T10:44') },
      { id: 'd', key: 'contractionsPer10Min', value: 3, at: at('2026-12-12T07:30') },
    ],
    at('2026-12-12T10:50'),
  );
  assert.equal(grid.columns[0]?.id, '2026-12-12T06:00');
  assert.equal(grid.columns.length, 12);
  assert.equal(localMinute(columnStart(at('2026-12-12T06:10'))), '2026-12-12T06:00');
  const fhr = grid.rows[0];
  assert.equal(fhr?.row, 5);
  assert.equal(fhr?.printedAlert, '<110, ≥160');
  assert.equal(fhr?.cells[3]?.[0]?.value, 140);
  assert.equal(fhr?.cells[9]?.[0]?.alert, true);
  assert.equal(grid.rows[2]?.cells[0]?.[0]?.value, 5);
  assert.deepEqual(
    grid.alerts.map((a) => [a.key, a.value, localMinute(a.at)]),
    [['baselineFhr', 104, '2026-12-12T10:44']],
  );
});
