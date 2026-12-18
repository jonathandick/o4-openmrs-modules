import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { listOrders, markNotDone, recordResult, resetMock, startOrder } from './orders.ts';
import { seedOrders } from './mock/orders.ts';

const at = '2026-12-18T10:30';
beforeEach(() => {
  resetMock(at);
});

describe('the starting list', () => {
  const list = seedOrders(at);
  it('has the nine orders in the states of the spec', () => {
    assert.deepEqual(
      list.map((o) => [o.id, o.status]),
      [['MOCK-01', 'ordered'], ['MOCK-02', 'ordered'], ['MOCK-03', 'ordered'], ['MOCK-04', 'ordered'], ['MOCK-05', 'inProgress'], ['MOCK-06', 'inProgress'], ['MOCK-07', 'done'], ['MOCK-08', 'done'], ['MOCK-09', 'notDone']],
    );
    assert.equal(list.filter((o) => o.kind === 'procedure').length, 4);
    assert.equal(list.filter((o) => o.kind === 'imaging').length, 5);
  });
  it('is dated from the load time', () => {
    const get = (id: string) => list.find((o) => o.id === id)!;
    assert.equal(get('MOCK-01').orderedAt, '2026-12-18T09:10');
    assert.equal(get('MOCK-02').orderedAt, '2026-12-17T08:00');
    assert.equal(get('MOCK-04').orderedAt, '2026-12-16T11:00');
    assert.equal(get('MOCK-04').scheduledDate, '2026-12-22');
    assert.equal(get('MOCK-05').startedAt, '2026-12-18T10:20');
    assert.equal(get('MOCK-06').startedAt, '2026-12-18T09:00');
    assert.equal(get('MOCK-08').orderedAt, '2026-12-16T14:00');
    assert.equal(get('MOCK-08').startedAt, '2026-12-16T14:20');
    assert.equal(get('MOCK-08').doneAt, '2026-12-16T14:45');
    assert.equal(get('MOCK-07').doneAt, '2026-12-17T15:40');
    assert.equal(get('MOCK-09').notDoneAt, '2026-12-17T21:30');
    assert.equal(get('MOCK-06').study?.accession, 'MOCK-ACC-0006');
    assert.equal(get('MOCK-08').study?.images, 2);
  });
});

describe('the data folder', () => {
  it('start (T1): imaging gets a mocked study at once, a procedure none', async () => {
    const a = await startOrder('MOCK-02', { at, by: 'Tester' });
    assert.equal(a.status, 'inProgress');
    assert.deepEqual(a.study, { accession: 'MOCK-ACC-0002', series: 1, images: 1 });
    const b = await startOrder('MOCK-03', { at, by: 'Tester' });
    assert.equal(b.study, null);
    assert.equal(b.startedBy, 'Tester');
    assert.equal((await listOrders()).filter((o) => o.status === 'inProgress').length, 4);
  });
  it('record (T2) and its refusals (T5, T6)', async () => {
    await recordResult('MOCK-06', { doneAt: at, by: 'T', result: { findings: 'Normal.' } });
    assert.equal((await listOrders()).find((o) => o.id === 'MOCK-06')?.status, 'done');
    await assert.rejects(recordResult('MOCK-06', { doneAt: at, by: 'T', result: { findings: 'x' } }));
    await assert.rejects(recordResult('MOCK-01', { doneAt: at, by: 'T', result: { findings: 'x' } }));
    await assert.rejects(markNotDone('MOCK-08', { at, by: 'T', reason: 'Other', note: 'x' }));
    await assert.rejects(startOrder('MOCK-07', { at, by: 'T' }));
    assert.equal((await listOrders()).find((o) => o.id === 'MOCK-01')?.status, 'ordered');
  });
  it('not done (T3, T4) keeps the start; refused from Not done', async () => {
    const a = await markNotDone('MOCK-06', { at, by: 'T', reason: 'Technician not available' });
    assert.equal(a.status, 'notDone');
    assert.equal(a.startedAt, '2026-12-18T09:00');
    assert.equal(a.notDoneNote, null);
    const b = await markNotDone('MOCK-02', { at, by: 'T', reason: 'Other', note: ' no room ' });
    assert.equal(b.notDoneNote, 'no room');
    await assert.rejects(markNotDone('MOCK-09', { at, by: 'T', reason: 'Other', note: 'x' }));
  });
  it('resetMock goes back to the starting list', async () => {
    await startOrder('MOCK-03', { at, by: 'T' });
    resetMock(at);
    assert.equal((await listOrders()).filter((o) => o.status === 'ordered').length, 4);
  });
});
