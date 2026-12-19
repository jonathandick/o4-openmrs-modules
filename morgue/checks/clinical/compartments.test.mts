// Rules U1 and U2 of the spec through `src/clinical/compartments.ts`: occupancy and totals
// (scenarios 3, 4 and 24, and the totals after scenarios 8 and 10). Pure: "today" is handed in. Not
// proven by planted faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { COMPARTMENTS, D, addDays, body, compartmentFns, gone, held, seed, type Body, type Compartment, type Occupancy } from './module.mts';

const { occupancy, totals } = await compartmentFns();

const asPlain = (o: Occupancy) => ({ compartmentId: o.compartmentId, name: o.name, capacity: o.capacity, held: o.held, free: o.free, state: o.state, bodyIds: [...o.bodyIds] });
const line = (compartmentId: string, name: string, capacity: number, heldN: number, free: number, state: Occupancy['state'], bodyIds: string[]) => ({
  compartmentId,
  name,
  capacity,
  held: heldN,
  free,
  state,
  bodyIds,
});

describe('occupancy (U1)', () => {
  test('the starting list (scenario 4): 2 of 3, 2 of 3, 1 of 3, 3 of 3 full; bodies in L2 order', () => {
    assert.deepEqual(occupancy(seed(), COMPARTMENTS).map(asPlain), [
      line('MC-01', 'Compartment 1', 3, 2, 1, 'available', ['MB-04', 'MB-03']),
      line('MC-02', 'Compartment 2', 3, 2, 1, 'available', ['MB-05', 'MB-07']),
      line('MC-03', 'Compartment 3', 3, 1, 2, 'available', ['MB-06']),
      line('MC-04', 'Compartment 4', 3, 3, 0, 'full', ['MB-08', 'MB-09', 'MB-10']),
    ]);
  });
  test("in the settings' order, whatever it is", () => {
    const order = [COMPARTMENTS[3], COMPARTMENTS[1], COMPARTMENTS[0], COMPARTMENTS[2]] as Compartment[];
    assert.deepEqual(
      occupancy(seed(), order).map((o) => o.compartmentId),
      ['MC-04', 'MC-02', 'MC-01', 'MC-03'],
    );
  });
  test('counts only admitted bodies: awaiting and released ones in no compartment line (MB-11 and MB-12 kept their compartments)', () => {
    const o = occupancy(seed(), COMPARTMENTS);
    assert.ok(!o.some((x) => x.bodyIds.includes('MB-11') || x.bodyIds.includes('MB-12') || x.bodyIds.includes('MB-01')));
  });
  test('state: over (4 held of 3; free 0, not below), full (0 of 0), empty (0 of 3), available', () => {
    const cs: Compartment[] = [
      { id: 'A', name: 'A', capacity: 3 },
      { id: 'B', name: 'B', capacity: 0 },
      { id: 'C', name: 'C', capacity: 3 },
      { id: 'E', name: 'E', capacity: 2 },
    ];
    const bodies: Body[] = [
      held('MB-21', 'A', '2026-12-20T09:00'),
      held('MB-22', 'A', '2026-12-20T08:00'),
      held('MB-23', 'A', '2026-12-21T08:00'),
      held('MB-24', 'A', '2026-12-19T08:00'),
      held('MB-25', 'E', '2026-12-19T08:00'),
      gone('MB-26', '2026-12-21T08:00', { compartmentId: 'C' }),
      body({ id: 'MB-27' }),
    ];
    assert.deepEqual(occupancy(bodies, cs).map(asPlain), [
      line('A', 'A', 3, 4, 0, 'over', ['MB-24', 'MB-22', 'MB-21', 'MB-23']),
      line('B', 'B', 0, 0, 0, 'full', []),
      line('C', 'C', 3, 0, 3, 'empty', []),
      line('E', 'E', 2, 1, 1, 'available', ['MB-25']),
    ]);
  });
  test('full when held equals capacity (1 of 1); bodyIds tied on time by number', () => {
    const cs: Compartment[] = [
      { id: 'A', name: 'A', capacity: 1 },
      { id: 'B', name: 'B', capacity: 3 },
    ];
    const bodies = [held('MB-31', 'A', '2026-12-20T09:00'), held('MB-33', 'B', '2026-12-20T09:00'), held('MB-32', 'B', '2026-12-20T09:00')];
    const o = occupancy(bodies, cs).map(asPlain);
    assert.equal(o[0]?.state, 'full');
    assert.deepEqual(o[1]?.bodyIds, ['MB-32', 'MB-33']);
  });
  test('a body in a compartment not in the settings is in no line', () => {
    const o = occupancy([...seed(), held('MB-40', 'MC-99', '2026-12-21T09:00')], COMPARTMENTS);
    assert.deepEqual(
      o.map((x) => x.held),
      [2, 2, 1, 3],
    );
  });
});

describe('totals (U2)', () => {
  const t = (bodies: Body[], cs = COMPARTMENTS, today = D) => {
    const x = totals(bodies, cs, today);
    return { awaiting: x.awaiting, held: x.held, places: x.places, free: x.free, releasedLast7Days: x.releasedLast7Days };
  };
  test('the starting list (scenario 3): awaiting 2, held 8, places 12, free 4, released in the last 7 days 1', () => {
    assert.deepEqual(t(seed()), { awaiting: 2, held: 8, places: 12, free: 4, releasedLast7Days: 1 });
  });
  test('after scenario 8 (MB-01 in Compartment 3): awaiting 1, held 9, free 3', () => {
    const bodies = seed().map((b) => (b.id === 'MB-01' ? { ...b, status: 'admitted' as const, compartmentId: 'MC-03', admittedAt: '2026-12-21T10:30', tagNumber: 'T-1204' } : b));
    assert.deepEqual(t(bodies), { awaiting: 1, held: 9, places: 12, free: 3, releasedLast7Days: 1 });
  });
  test('after scenario 10 (MB-03 released now): held 7, free 5, released in the last 7 days 2', () => {
    const bodies = seed().map((b) => (b.id === 'MB-03' ? { ...b, status: 'released' as const, releasedAt: '2026-12-21T10:30' } : b));
    assert.deepEqual(t(bodies), { awaiting: 2, held: 7, places: 12, free: 5, releasedLast7Days: 2 });
  });
  test('released in the last 7 days: today − 6 counted, today − 7 not; today counted; tomorrow not', () => {
    const at = (n: number, time: string) => `${addDays(D, n)}T${time}`;
    const bodies = [gone('MB-41', at(-6, '00:00')), gone('MB-42', at(-7, '23:59')), gone('MB-43', at(0, '23:59')), gone('MB-44', at(1, '00:00'))];
    assert.equal(t(bodies).releasedLast7Days, 2);
    assert.equal(t([gone('MB-45', at(-6, '23:59'))]).releasedLast7Days, 1);
    assert.equal(t([gone('MB-46', at(-7, '00:00'))]).releasedLast7Days, 0);
  });
  test('"today" is handed in: the starting list seen on 26 Dec counts MB-11 (20 Dec), not on 27 Dec', () => {
    assert.equal(t(seed(), COMPARTMENTS, '2026-12-26').releasedLast7Days, 1);
    assert.equal(t(seed(), COMPARTMENTS, '2026-12-27').releasedLast7Days, 0);
    assert.equal(t(seed(), COMPARTMENTS, '2026-12-19').releasedLast7Days, 1, 'MB-12 (13 Dec) on 19 Dec; MB-11 later');
  });
  test("free is the sum of each compartment's free (an over-full one gives 0, not less); places the sum of capacities", () => {
    const cs: Compartment[] = [
      { id: 'A', name: 'A', capacity: 2 },
      { id: 'B', name: 'B', capacity: 4 },
      { id: 'C', name: 'C', capacity: 0 },
    ];
    const bodies = [held('MB-51', 'A', '2026-12-20T09:00'), held('MB-52', 'A', '2026-12-20T10:00'), held('MB-53', 'A', '2026-12-20T11:00'), held('MB-54', 'B', '2026-12-20T09:00')];
    assert.deepEqual(t(bodies, cs), { awaiting: 0, held: 4, places: 6, free: 3, releasedLast7Days: 0 });
  });
  test('held counts every admitted body, one in a compartment not in the settings too; free is unchanged by it', () => {
    assert.deepEqual(t([...seed(), held('MB-60', 'MC-99', '2026-12-21T09:00')]), { awaiting: 2, held: 9, places: 12, free: 4, releasedLast7Days: 1 });
  });
});
