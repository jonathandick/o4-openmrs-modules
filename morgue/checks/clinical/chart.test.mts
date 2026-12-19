// Rules C2 and C3 of the spec through `src/clinical/chart.ts`: chartState and chartActions
// (scenarios 15, 16, 18, 21 and 23 as the pure functions see them). Pure. Not proven by planted
// faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { body, chartFns, gone, held, type Body, type ChartAction, type ChartState, type Death } from './module.mts';

const { chartState, chartActions } = await chartFns();

const dead: Death = { dead: true, deathAt: '2026-12-18T22:40', cause: 'Made-up cause for a check' };
const deadNoTime: Death = { dead: true, deathAt: null, cause: null };
const alive: Death = { dead: false, deathAt: null, cause: null };
const aliveWithOldCause: Death = { dead: false, deathAt: null, cause: 'Made-up cause for a check' };
const mine = (b: Body): Body => ({ ...b, deceased: { ...b.deceased, key: 'made-up-uuid-1', uuid: 'made-up-uuid-1' } });
const awaiting = mine(body({ id: 'MB-13' }));
const admitted = mine(held('MB-13', 'MC-02', '2026-12-21T10:30', 'T-1300'));
const released = mine(gone('MB-13', '2026-12-21T10:30'));

const plain = (x: { state: ChartState; deathMismatch: boolean }) => ({ state: x.state, deathMismatch: x.deathMismatch });

describe('chartState (C2)', () => {
  const cases: [string, Death, Body | null, ChartState, boolean][] = [
    ['died, no record (scenario 16)', dead, null, 'notInMortuary', false],
    ['died with no time, no record (scenario 19)', deadNoTime, null, 'notInMortuary', false],
    ['not recorded as deceased, no record (scenario 15)', alive, null, 'notDeceased', false],
    ['not recorded as deceased, a cause still in the record, no record', aliveWithOldCause, null, 'notDeceased', false],
    ['died, awaiting', dead, awaiting, 'awaiting', false],
    ['died, admitted (scenario 16)', dead, admitted, 'admitted', false],
    ['died, released (scenario 18)', dead, released, 'released', false],
    ['no longer recorded as deceased, admitted (scenario 21)', alive, admitted, 'admitted', true],
    ['no longer recorded as deceased, released', alive, released, 'released', true],
    ['no longer recorded as deceased, awaiting', aliveWithOldCause, awaiting, 'awaiting', true],
  ];
  for (const [what, death, b, state, mismatch] of cases)
    test(`${what}: ${state}${mismatch ? ', deathMismatch' : ''}`, () => assert.deepEqual(plain(chartState(death, b)), { state, deathMismatch: mismatch }));
});

describe('chartActions (C3)', () => {
  const cases: [ChartState, ChartAction[]][] = [
    ['notInMortuary', ['admitToMortuary']],
    ['awaiting', ['admit']],
    ['admitted', ['release']],
    ['released', []],
    ['notDeceased', []],
  ];
  for (const [state, want] of cases) test(`${state}: ${JSON.stringify(want)}`, () => assert.deepEqual(chartActions(state), want));
});
