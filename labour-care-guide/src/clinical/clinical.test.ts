// The author's own tests of the pure functions, run with `node --test src/clinical/`.
// They are not the module's checks, which are written separately from the spec.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALERT_TABLE, TIME_RULES } from './alert-table.ts';
import { isAlert } from './alerts.ts';
import { mayStart, readNumber, refuseTime } from './entry.ts';
import { dueMarks } from './due.ts';
import { buildGrid, columnStart, localMinute } from './grid.ts';
import { planState } from './plan.ts';
import { secondStageAlert } from './second-stage.ts';
import { cervixTimeAlerts } from './time-rules.ts';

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
      { uuid: 'a', key: 'cervix', value: 5, time: start },
      { uuid: 'b', key: 'baselineFhr', value: 140, time: at('2026-12-12T07:30') },
      { uuid: 'c', key: 'baselineFhr', value: 104, time: at('2026-12-12T10:44') },
      { uuid: 'd', key: 'contractionsPer10Min', value: 3, time: at('2026-12-12T07:30') },
    ],
    at('2026-12-12T10:50'),
  );
  assert.equal(localMinute(grid.columns[0]?.start ?? 0), '2026-12-12T06:00');
  assert.equal(grid.columns.length, 12);
  assert.equal(localMinute(columnStart(at('2026-12-12T06:10'))), '2026-12-12T06:00');
  const cell = (row: number, time: string) =>
    grid.rows[row]?.cells.find((c) => c.column === at(time))?.values;
  assert.equal(cell(0, '2026-12-12T07:30')?.[0]?.value, 140);
  assert.equal(cell(0, '2026-12-12T10:30')?.[0]?.alert, true);
  assert.equal(cell(2, '2026-12-12T06:00')?.[0]?.value, 5);
  assert.deepEqual(
    grid.alerts.map((a) => [a.key, a.value, localMinute(a.time)]),
    [['baselineFhr', 104, '2026-12-12T10:44']],
  );
});

test('rules C1 to C5: a later examination at the limit alerts, one just short does not', () => {
  const e = (uuid: string, value: number, time: string) => ({ uuid, value, time: at(time) });
  assert.deepEqual(
    cervixTimeAlerts([e('a', 7, '2026-12-12T10:00'), e('b', 7, '2026-12-12T12:50'), e('c', 7, '2026-12-12T13:00')]),
    ['c'],
  );
  assert.deepEqual(cervixTimeAlerts([e('a', 7, '2026-12-12T10:00'), e('b', 8, '2026-12-12T13:00')]), []);
  assert.deepEqual(cervixTimeAlerts([e('a', 5, '2026-12-12T06:00')]), []);
});

test('rule C6: by parity, and stopped by the ending', () => {
  const push = at('2026-12-12T12:00');
  assert.equal(secondStageAlert(0, push, at('2026-12-12T14:59')), null);
  assert.equal(secondStageAlert(0, push, at('2026-12-12T15:00')), at('2026-12-12T15:00'));
  assert.equal(secondStageAlert(1, push, at('2026-12-12T14:00')), at('2026-12-12T14:00'));
  assert.equal(secondStageAlert(0, push, at('2026-12-12T20:00'), at('2026-12-12T13:30')), null);
});

test('due: the interval has passed, and a second-stage interval that is not stated gives none', () => {
  const last = at('2026-12-12T06:00');
  assert.deepEqual(dueMarks({ baselineFhr: last }, at('2026-12-12T06:29'), false), []);
  assert.equal(dueMarks({ baselineFhr: last }, at('2026-12-12T06:31'), false)[0]?.dueAt, at('2026-12-12T06:30'));
  assert.deepEqual(dueMarks({ pulse: last }, at('2026-12-12T20:00'), true), []);
});

test('a plan answers the alerts before it, not the ones after', () => {
  assert.deepEqual(planState([10], []), { state: 'none', since: 10 });
  assert.deepEqual(planState([10], [20]), { state: 'recorded' });
  assert.deepEqual(planState([10, 30], [20]), { state: 'none', since: 30 });
  assert.equal(planState([], [20]), undefined);
});
