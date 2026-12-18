// Amendment 1, scenarios 26 to 32 (rules M1 to M9): several values in one cell, at the level of
// the pure function that builds the grid, `buildGrid` of `src/clinical/grid.ts` (shapes in
// ./amendment-1.mts). What only a screen shows (one value to a line, nothing clipped, the time on
// pointing and tapping) is in ../browser/6-several-values.scenario.ts.
// Planted faults 18, 19, 21, 22, 23, 24 and 25 must turn this file red.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  ROW_KEYS,
  alertLines,
  at,
  cell,
  loadClinical,
  observations,
  uuids,
  type BuildGrid,
} from './amendment-1.mts';

const buildGrid = (await loadClinical('grid.ts'))['buildGrid'] as BuildGrid;
const fhr = (...e: string[]) => observations('baselineFhr', ...e);
const fhrAlerts = (g: ReturnType<BuildGrid>) => alertLines(g).filter((l) => l.startsWith('baselineFhr '));

describe('Amendment 1: several values in one cell', () => {
  test('26. Two values, one an alert: both shown, 130 above 170, only 170 an alert and in the list', () => {
    const g = buildGrid(ROW_KEYS, at('21:00'), fhr('130@21:32', '170@21:50'), at('22:10'));
    assert.deepEqual(cell(g, 'baselineFhr', '21:30'), ['130@21:32', '170@21:50!']);
    assert.deepEqual(fhrAlerts(g), ['baselineFhr 170@21:50']);
  });

  test('27. Time observed decides the order: 170 saved first, 130 saved second, 130 still on top', () => {
    const g = buildGrid(ROW_KEYS, at('21:00'), fhr('170@21:50', '130@21:32'), at('22:10'));
    assert.deepEqual(cell(g, 'baselineFhr', '21:30'), ['130@21:32', '170@21:50!']);
  });

  test('28. An alert is never hidden, whatever comes after it: all five shown, only 104 an alert', () => {
    const g = buildGrid(
      ROW_KEYS,
      at('10:00'),
      fhr('104@10:31', '140@10:36', '138@10:41', '142@10:46', '136@10:51'),
      at('11:00'),
    );
    assert.deepEqual(cell(g, 'baselineFhr', '10:30'), ['104@10:31!', '140@10:36', '138@10:41', '142@10:46', '136@10:51']);
    assert.deepEqual(fhrAlerts(g), ['baselineFhr 104@10:31']);
  });

  test('29. Equal values are two values: contractions 5 and 5, each with its own time', () => {
    const obs = observations('contractionsPer10Min', '5@21:35', '5@21:55');
    const g = buildGrid(ROW_KEYS, at('21:00'), obs, at('22:10'));
    assert.deepEqual(cell(g, 'contractionsPer10Min', '21:30'), ['5@21:35', '5@21:55']);
    assert.deepEqual(uuids(g, 'contractionsPer10Min', '21:30'), obs.map((o) => o.uuid));
  });

  test('30. Two alerts in one cell: both alerts, a line in the list for each with its own time', () => {
    const g = buildGrid(ROW_KEYS, at('10:00'), fhr('104@10:31', '100@10:40'), at('11:00'));
    assert.deepEqual(cell(g, 'baselineFhr', '10:30'), ['104@10:31!', '100@10:40!']);
    assert.deepEqual(fhrAlerts(g), ['baselineFhr 104@10:31', 'baselineFhr 100@10:40']);
  });

  test('31. The second stage: the 15-minute 12:00 column holds all three, none chosen; only 96 an alert', () => {
    const g = buildGrid(ROW_KEYS, at('06:00'), fhr('140@12:01', '96@12:06', '138@12:11'), at('12:15'), {
      pushingBeganAt: at('12:00'),
    });
    const stage = (t: string) => g.columns.find((c) => c.start === at(t))?.stage;
    assert.equal(stage('11:30'), 'first', 'the 11:30 column is first stage');
    assert.equal(stage('12:00'), 'second', 'the 12:00 column is second stage');
    assert.equal(stage('12:15'), 'second', 'the next column starts 15 minutes later, at 12:15');
    assert.deepEqual(cell(g, 'baselineFhr', '12:00'), ['140@12:01', '96@12:06!', '138@12:11']);
    assert.deepEqual(fhrAlerts(g), ['baselineFhr 96@12:06']);
  });

  test('32. Entered in error, in a cell with others: three lines in time order, nothing red, no FHR alert', () => {
    // Saved in this order: 104 at 10:31 (since marked entered in error), 140 at 10:40, then the
    // corrected 140 at 10:31. Lines of equal time keep the order of saving, the only order that
    // gives the scenario's "104 struck through, the new 140, and the 140 of 10:40".
    const g = buildGrid(ROW_KEYS, at('10:00'), fhr('104@10:31~', '140@10:40', '140@10:31'), at('11:00'));
    assert.deepEqual(cell(g, 'baselineFhr', '10:30'), ['104@10:31~', '140@10:31', '140@10:40']);
    assert.deepEqual(fhrAlerts(g), []);
  });
});
