import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { doneAtRefusal, isBlank } from './checks.ts';
import { dueAt, sortForTab, type SortableOrder } from './order.ts';
import { nextStatus, TRANSITIONS } from './status.ts';
import { addDays, shiftMinutes } from './time.ts';
import { splitMinutes, thresholdParts, waiting } from './waiting.ts';

const LOAD = '2026-12-18T10:30';
const order = (id: number, over: Partial<SortableOrder>): SortableOrder => ({
  id: `MOCK-0${id}`,
  number: id,
  urgency: 'ROUTINE',
  orderedAt: LOAD,
  scheduledDate: null,
  startedAt: null,
  doneAt: null,
  notDoneAt: null,
  ...over,
});

describe('time', () => {
  it('shifts across midnight, month ends and clock changes', () => {
    assert.equal(shiftMinutes('2026-12-18T10:30', -80), '2026-12-18T09:10');
    assert.equal(shiftMinutes('2026-12-18T10:30', -(26 * 60 + 30)), '2026-12-17T08:00');
    assert.equal(addDays('2026-12-18', 4), '2026-12-22');
    assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  });
});

describe('status (T1 to T6)', () => {
  it('has a line for each rule', () => {
    assert.deepEqual([...new Set(TRANSITIONS.map((l) => l.rule))], ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']);
  });
  it('allows T1 to T4', () => {
    assert.equal(nextStatus('ordered', 'start'), 'inProgress');
    assert.equal(nextStatus('inProgress', 'recordResult'), 'done');
    assert.equal(nextStatus('ordered', 'notDone'), 'notDone');
    assert.equal(nextStatus('inProgress', 'notDone'), 'notDone');
  });
  it('refuses everything from a final state (T5), a result before the start (T6) and a second start', () => {
    for (const from of ['done', 'notDone'] as const) {
      for (const action of ['start', 'recordResult', 'notDone'] as const) assert.equal(nextStatus(from, action), null);
    }
    assert.equal(nextStatus('ordered', 'recordResult'), null);
    assert.equal(nextStatus('inProgress', 'start'), null);
  });
  it('every refusal line names no new status', () => {
    for (const line of TRANSITIONS.filter((l) => l.rule === 'T5' || l.rule === 'T6')) assert.equal(line.to, null);
  });
});

describe('order of the tabs (L1 to L4)', () => {
  const ordered = [
    order(1, { urgency: 'STAT', orderedAt: '2026-12-18T09:10' }),
    order(2, { orderedAt: '2026-12-17T08:00' }),
    order(3, { orderedAt: '2026-12-18T10:05' }),
    order(4, { urgency: 'ON_SCHEDULED_DATE', scheduledDate: '2026-12-22', orderedAt: '2026-12-16T11:00' }),
  ];
  const ids = (list: SortableOrder[]) => list.map((o) => o.id);
  it('L1 at load', () => {
    assert.deepEqual(ids(sortForTab('ordered', [...ordered].reverse(), LOAD)), ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04']);
  });
  it('L1 once the scheduled order is due: sorted by its due time among the routine ones', () => {
    assert.equal(dueAt(ordered[3]), '2026-12-22T00:00');
    assert.deepEqual(ids(sortForTab('ordered', ordered, '2026-12-22T01:00')), ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04']);
    const early = order(5, { orderedAt: '2026-12-22T00:30' });
    assert.deepEqual(ids(sortForTab('ordered', [early, ordered[3]], '2026-12-22T01:00')), ['MOCK-04', 'MOCK-05']);
  });
  it('L1 puts a stat order before an older routine one, and scheduled not yet due by date then ordered time', () => {
    const a = order(7, { urgency: 'ON_SCHEDULED_DATE', scheduledDate: '2026-12-25', orderedAt: '2026-12-18T09:00' });
    const b = order(6, { urgency: 'ON_SCHEDULED_DATE', scheduledDate: '2026-12-25', orderedAt: '2026-12-18T08:00' });
    const c = order(8, { urgency: 'ON_SCHEDULED_DATE', scheduledDate: '2026-12-24', orderedAt: '2026-12-18T10:00' });
    assert.deepEqual(ids(sortForTab('ordered', [a, b, c, ordered[2]], LOAD)), ['MOCK-03', 'MOCK-08', 'MOCK-06', 'MOCK-07']);
  });
  it('L2: stat first, then oldest started; L4 breaks ties by number', () => {
    const list = [
      order(6, { startedAt: '2026-12-18T09:00' }),
      order(5, { urgency: 'STAT', startedAt: '2026-12-18T10:20' }),
      order(3, { startedAt: '2026-12-18T10:30' }),
      order(2, { startedAt: '2026-12-18T10:30' }),
    ];
    assert.deepEqual(ids(sortForTab('inProgress', list, LOAD)), ['MOCK-05', 'MOCK-06', 'MOCK-02', 'MOCK-03']);
  });
  it('L3: newest first, ties by smallest number', () => {
    const done = [order(7, { doneAt: '2026-12-17T15:40' }), order(8, { doneAt: '2026-12-16T14:45' }), order(1, { doneAt: '2026-12-17T15:40' })];
    assert.deepEqual(ids(sortForTab('done', done, LOAD)), ['MOCK-01', 'MOCK-07', 'MOCK-08']);
    const nd = [order(9, { notDoneAt: '2026-12-17T21:30' }), order(2, { notDoneAt: '2026-12-18T10:30' })];
    assert.deepEqual(ids(sortForTab('notDone', nd, LOAD)), ['MOCK-02', 'MOCK-09']);
  });
});

describe('waiting (W1 to W4)', () => {
  const s = (now: string) => ({ now, statWaitMinutes: 60, routineWaitHours: 24 });
  const stat = (orderedAt: string) => ({ urgency: 'STAT' as const, orderedAt, scheduledDate: null });
  const routine = (orderedAt: string) => ({ urgency: 'ROUTINE' as const, orderedAt, scheduledDate: null });
  it('W1 and W2: 80 minutes is over; the edge is 60 exactly', () => {
    assert.deepEqual(waiting(stat('2026-12-18T09:10'), s(LOAD)), { notYetDue: false, minutes: 80, over: 'stat' });
    assert.equal((waiting(stat('2026-12-18T09:30'), s(LOAD)) as { over: unknown }).over, null);
    assert.equal((waiting(stat('2026-12-18T09:29'), s(LOAD)) as { over: unknown }).over, 'stat');
  });
  it('W3: 24 h exactly is not over, 24 h 1 min is', () => {
    assert.equal((waiting(routine('2026-12-17T10:30'), s(LOAD)) as { over: unknown }).over, null);
    assert.equal((waiting(routine('2026-12-17T10:29'), s(LOAD)) as { over: unknown }).over, 'routine');
    assert.equal((waiting(routine('2026-12-17T08:00'), s(LOAD)) as { minutes: number }).minutes, 1590);
  });
  it('the settings are read, not fixed', () => {
    const w = waiting(stat('2026-12-18T09:10'), { now: LOAD, statWaitMinutes: 90, routineWaitHours: 24 });
    assert.equal((w as { over: unknown }).over, null);
  });
  it('W4 and the scheduled order once due', () => {
    const sched = { urgency: 'ON_SCHEDULED_DATE' as const, orderedAt: '2026-12-16T11:00', scheduledDate: '2026-12-22' };
    assert.deepEqual(waiting(sched, s(LOAD)), { notYetDue: true });
    assert.deepEqual(waiting(sched, s('2026-12-21T23:59')), { notYetDue: true });
    assert.deepEqual(waiting(sched, s('2026-12-22T01:00')), { notYetDue: false, minutes: 60, over: null });
    assert.equal((waiting(sched, s('2026-12-23T00:01')) as { over: unknown }).over, 'routine');
  });
  it('words for the time and the threshold', () => {
    assert.deepEqual(splitMinutes(60), { hours: 1, minutes: 0 });
    assert.deepEqual(splitMinutes(25), { hours: 0, minutes: 25 });
    assert.deepEqual(thresholdParts(60), { unit: 'h', value: 1 });
    assert.deepEqual(thresholdParts(45), { unit: 'min', value: 45 });
    assert.deepEqual(thresholdParts(24 * 60), { unit: 'h', value: 24 });
  });
});

describe('values refused (R1, R2)', () => {
  const ctx = { startedAt: '2026-12-18T10:20', now: LOAD };
  it('R1', () => {
    assert.equal(doneAtRefusal('2026-12-18T10:19', ctx), 'beforeStart');
    assert.equal(doneAtRefusal('2026-12-18T10:20', ctx), null);
    assert.equal(doneAtRefusal('2026-12-18T10:30', ctx), null);
    assert.equal(doneAtRefusal('2026-12-18T10:31', ctx), 'future');
  });
  it('R1 checks before the start first', () => {
    assert.equal(doneAtRefusal('2026-12-18T10:00', { startedAt: '2026-12-18T11:00', now: LOAD }), 'beforeStart');
  });
  it('R2', () => {
    assert.equal(isBlank(''), true);
    assert.equal(isBlank('   \n '), true);
    assert.equal(isBlank(' x '), false);
  });
});
