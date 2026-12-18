// The data folder against its mock: the made-up starting list (`seedOrders`), and `listOrders`,
// `startOrder`, `recordResult`, `markNotDone` and `resetMock` as "What is read and what is saved"
// gives them, with the refusals of T5 and T6 (scenario 16). No browser, no backend. Not proven by
// planted faults (a demonstration).
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import {
  ciel,
  dataFolder,
  DAY,
  H,
  ids,
  load,
  minus,
  minutesOf,
  plus,
  sortForTab,
  type DataOrder,
  type Status,
} from './module.mts';

const data = await dataFolder();

const all = ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04', 'MOCK-05', 'MOCK-06', 'MOCK-07', 'MOCK-08', 'MOCK-09'];

// The spec's table "The made-up starting list": offsets before load, in minutes.
interface Row {
  kind: 'procedure' | 'imaging';
  urgency: 'STAT' | 'ROUTINE' | 'ON_SCHEDULED_DATE';
  ordered: number;
  status: Status;
  started?: number;
  done?: number;
  notDone?: number;
  study?: string;
}
const table: Record<string, Row> = {
  'MOCK-01': { kind: 'imaging', urgency: 'STAT', ordered: 80, status: 'ordered' },
  'MOCK-02': { kind: 'imaging', urgency: 'ROUTINE', ordered: 26 * H + 30, status: 'ordered' },
  'MOCK-03': { kind: 'procedure', urgency: 'ROUTINE', ordered: 25, status: 'ordered' },
  'MOCK-04': { kind: 'imaging', urgency: 'ON_SCHEDULED_DATE', ordered: DAY + 23 * H + 30, status: 'ordered' },
  'MOCK-05': { kind: 'procedure', urgency: 'STAT', ordered: 18, status: 'inProgress', started: 10 },
  'MOCK-06': { kind: 'imaging', urgency: 'ROUTINE', ordered: 18 * H, status: 'inProgress', started: 90, study: 'MOCK-ACC-0006' },
  'MOCK-07': { kind: 'procedure', urgency: 'ROUTINE', ordered: 21 * H + 30, status: 'done', started: 19 * H + 20, done: 18 * H + 50 },
  'MOCK-08': { kind: 'imaging', urgency: 'STAT', ordered: DAY + 20 * H + 30, status: 'done', started: DAY + 20 * H + 10, done: DAY + 19 * H + 45, study: 'MOCK-ACC-0008' },
  'MOCK-09': { kind: 'procedure', urgency: 'STAT', ordered: 13 * H + 30, status: 'notDone', notDone: 13 * H },
};

/** What the spec says each order holds, for a load time. */
function expected(id: string, at: string) {
  const r = table[id]!;
  const t = (m: number | undefined): string | null => (m === undefined ? null : minus(at, m));
  return {
    id,
    status: r.status,
    urgency: r.urgency,
    orderedAt: t(r.ordered),
    scheduledDate: id === 'MOCK-04' ? plus(at, 4 * DAY).slice(0, 10) : null,
    startedAt: t(r.started),
    doneAt: t(r.done),
    notDoneAt: t(r.notDone),
  };
}

/** The fields the spec names, from an order of the data folder; a scheduled date read as its day. */
function fields(o: DataOrder) {
  return {
    id: o.id,
    status: o.status,
    urgency: o.urgency,
    orderedAt: o.orderedAt,
    scheduledDate: o.scheduledDate === null || o.scheduledDate === undefined ? null : String(o.scheduledDate).slice(0, 10),
    startedAt: o.startedAt ?? null,
    doneAt: o.doneAt ?? null,
    notDoneAt: o.notDoneAt ?? null,
  };
}

/**
 * The starting list for a load time. The load is given as `YYYY-MM-DDTHH:MM` (the spec's times);
 * if the function does not take that (it throws, or MOCK-03 is not 25 minutes before it), a Date
 * at that time on this computer's clock is tried (see ../README.md).
 */
function seed(at: string): DataOrder[] {
  const ok = (list: DataOrder[] | undefined): boolean => list?.find((o) => o.id === 'MOCK-03')?.orderedAt === minus(at, 25);
  let list: DataOrder[] | undefined;
  try {
    list = data.seedOrders(at);
  } catch {
    list = undefined;
  }
  if (ok(list)) return list!;
  const [d, t] = at.split('T') as [string, string];
  const [y, mo, da] = d.split('-').map(Number) as [number, number, number];
  const [h, mi] = t.split(':').map(Number) as [number, number];
  return data.seedOrders(new Date(y, mo - 1, da, h, mi));
}

const byId = (list: DataOrder[], id: string): DataOrder => {
  const o = list.find((x) => x.id === id);
  assert.ok(o, `${id} is in the list`);
  return o;
};
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const has = (o: unknown, text: string): boolean => JSON.stringify(o).includes(text);

describe('seedOrders: the made-up starting list', () => {
  for (const at of [load, '2027-03-01T08:00']) {
    test(`from load ${at}: nine orders, each as the spec's table`, () => {
      const list = seed(at);
      assert.deepEqual([...ids(list)].sort(), all);
      for (const id of all) assert.deepEqual(fields(byId(list, id)), expected(id, at), id);
    });
  }

  test('at the mockups\' load: MOCK-01 ordered 09:10, MOCK-02 17 Dec 08:00, MOCK-04 16 Dec 11:00 for 22 Dec, MOCK-08 16 Dec 14:00', () => {
    const list = seed(load);
    assert.equal(byId(list, 'MOCK-01').orderedAt, '2026-12-18T09:10');
    assert.equal(byId(list, 'MOCK-02').orderedAt, '2026-12-17T08:00');
    assert.equal(byId(list, 'MOCK-04').orderedAt, '2026-12-16T11:00');
    assert.equal(String(byId(list, 'MOCK-04').scheduledDate).slice(0, 10), '2026-12-22');
    assert.equal(byId(list, 'MOCK-08').orderedAt, '2026-12-16T14:00');
    assert.equal(byId(list, 'MOCK-08').startedAt, '2026-12-16T14:20');
    assert.equal(byId(list, 'MOCK-08').doneAt, '2026-12-16T14:45');
  });

  test('kinds: procedures MOCK-03, 05, 07, 09; imaging the other five', () => {
    const list = seed(load);
    for (const id of all) assert.equal(byId(list, id).kind, table[id]!.kind, id);
  });

  test('order numbers: a number each, all different', () => {
    const numbers = seed(load).map((o) => o.number);
    for (const x of numbers) assert.equal(typeof x, 'number');
    assert.equal(new Set(numbers).size, numbers.length);
  });

  test('the mocked studies: MOCK-ACC-0006 and MOCK-ACC-0008, and none on an order not started or on a procedure', () => {
    const list = seed(load);
    for (const id of all) {
      const study = table[id]!.study;
      if (study) assert.ok(has(byId(list, id), study), `${id} holds ${study}`);
      else assert.ok(!has(byId(list, id), 'MOCK-ACC-'), `${id} holds no study`);
    }
  });

  test('the made-up patients by name and ID', () => {
    const list = seed(load);
    const patients: Record<string, [string, string]> = {
      'MOCK-01': ['Amani Mockpatient', 'MOCK-1001'],
      'MOCK-04': ['Zawadi Mockpatient', 'MOCK-1004'],
      'MOCK-08': ['Hamisi Mockpatient', 'MOCK-1008'],
    };
    for (const [id, [name, pid]] of Object.entries(patients)) {
      assert.ok(has(byId(list, id), name), `${id}: ${name}`);
      assert.ok(has(byId(list, id), pid), `${id}: ${pid}`);
    }
  });

  test('L1 on the starting list at load: Ordered is MOCK-01, MOCK-02, MOCK-03, MOCK-04', () => {
    const ordered = seed(load).filter((o) => o.status === 'ordered');
    assert.deepEqual(ids(sortForTab('ordered', ordered, load)), ['MOCK-01', 'MOCK-02', 'MOCK-03', 'MOCK-04']);
  });

  test('so at load: Ordered 4, In progress 2, Done 2, Not done 1', () => {
    const count = (s: Status) => seed(load).filter((o) => o.status === s).length;
    assert.deepEqual([count('ordered'), count('inProgress'), count('done'), count('notDone')], [4, 2, 2, 1]);
  });
});

describe('The data folder', () => {
  let loaded = load; // the data folder's own load, read from its list
  const by = 'Nurse Mock Check';

  beforeEach(async () => {
    await data.resetMock();
    const list = await data.listOrders();
    loaded = plus(byId(list, 'MOCK-03').orderedAt, 25);
  });

  test('listOrders after resetMock: the starting list, dated from the folder\'s own load', async () => {
    const list = await data.listOrders();
    assert.deepEqual([...ids(list)].sort(), all);
    for (const id of all) assert.deepEqual(fields(byId(list, id)), expected(id, loaded), id);
    // The load is "now" when the folder was first read: within a day of this run.
    assert.ok(Math.abs(minutesOf(loaded) * 60_000 - (Date.now() - new Date().getTimezoneOffset() * 60_000)) < DAY * 60_000);
  });

  test('T1: startOrder moves an ordered order to in progress, with the time and who', async () => {
    const at = loaded;
    const o = await data.startOrder('MOCK-03', { at, by });
    assert.equal(o.id, 'MOCK-03');
    assert.equal(o.status, 'inProgress');
    assert.equal(o.startedAt, at);
    assert.ok(has(o, by), 'the order holds who started it');
    const after = byId(await data.listOrders(), 'MOCK-03');
    assert.equal(after.status, 'inProgress');
    assert.equal(after.startedAt, at);
  });

  test('starting an imaging order gives it a mocked study, MOCK-ACC-0002; a procedure none', async () => {
    const o = await data.startOrder('MOCK-02', { at: loaded, by });
    assert.ok(has(o, 'MOCK-ACC-0002'), 'MOCK-02 holds MOCK-ACC-0002');
    assert.ok(has(byId(await data.listOrders(), 'MOCK-02'), 'MOCK-ACC-0002'));
    const p = await data.startOrder('MOCK-03', { at: loaded, by });
    assert.ok(!has(p, 'MOCK-ACC-'), 'a procedure holds no study');
  });

  test('T2: recordResult on an imaging order in progress: done, with the time; its start kept', async () => {
    const o = await data.recordResult('MOCK-06', {
      doneAt: loaded,
      by,
      result: { findings: 'No intracranial haemorrhage. No mass lesion.', impression: '' },
    });
    assert.equal(o.status, 'done');
    assert.equal(o.doneAt, loaded);
    assert.equal(o.startedAt, minus(loaded, 90));
    assert.ok(has(o, 'No intracranial haemorrhage. No mass lesion.'), 'the order holds its findings');
    assert.equal(byId(await data.listOrders(), 'MOCK-06').status, 'done');
  });

  test('T2: recordResult on a procedure in progress, no complications', async () => {
    const o = await data.recordResult('MOCK-05', {
      doneAt: loaded,
      by,
      result: { procedureNote: '12-lead ECG recorded. Sinus rhythm.', complications: 'none' },
    });
    assert.equal(o.status, 'done');
    assert.equal(o.doneAt, loaded);
    assert.ok(has(o, '12-lead ECG recorded. Sinus rhythm.'));
  });

  test('T3: markNotDone on an ordered order: not done, with the time, who, the reason and the note', async () => {
    const o = await data.markNotDone('MOCK-02', { at: loaded, by, reason: ciel(5622), note: 'Patient left before the study.' });
    assert.equal(o.status, 'notDone');
    assert.equal(o.notDoneAt, loaded);
    assert.ok(has(o, by), 'who');
    assert.ok(has(o, ciel(5622)), 'the reason');
    assert.ok(has(o, 'Patient left before the study.'), 'the note');
    assert.equal(byId(await data.listOrders(), 'MOCK-02').status, 'notDone');
  });

  test('T4: markNotDone on an order in progress keeps its start', async () => {
    const o = await data.markNotDone('MOCK-06', { at: loaded, by, reason: ciel(165400), note: '' });
    assert.equal(o.status, 'notDone');
    assert.equal(o.notDoneAt, loaded);
    assert.equal(o.startedAt, minus(loaded, 90));
  });

  const refusals: [string, string, (id: string) => unknown][] = [
    ['T5', 'startOrder', (id) => data.startOrder(id, { at: loaded, by })],
    ['T5', 'recordResult', (id) => data.recordResult(id, { doneAt: loaded, by, result: { findings: 'x', procedureNote: 'x', complications: 'none' } })],
    ['T5', 'markNotDone', (id) => data.markNotDone(id, { at: loaded, by, reason: ciel(165179), note: '' })],
  ];
  for (const id of ['MOCK-07', 'MOCK-08', 'MOCK-09']) {
    for (const [rule, name, call] of refusals) {
      test(`${rule}: ${name} on ${id} (${table[id]!.status}) is refused, and the order is unchanged`, async () => {
        const before = copy(byId(await data.listOrders(), id));
        await assert.rejects(async () => call(id));
        assert.deepEqual(copy(byId(await data.listOrders(), id)), before);
      });
    }
  }

  for (const id of ['MOCK-01', 'MOCK-03']) {
    test(`T6: recordResult on ${id} (ordered) is refused, and the order is unchanged`, async () => {
      const before = copy(byId(await data.listOrders(), id));
      await assert.rejects(async () => data.recordResult(id, { doneAt: loaded, by, result: { findings: 'x', procedureNote: 'x', complications: 'none' } }));
      assert.deepEqual(copy(byId(await data.listOrders(), id)), before);
    });
  }

  test('an order done on the page is final too: start, record, then not done is refused', async () => {
    await data.startOrder('MOCK-03', { at: loaded, by });
    await data.recordResult('MOCK-03', { doneAt: loaded, by, result: { procedureNote: 'Wound sutured, 4 stitches.', complications: 'none' } });
    await assert.rejects(async () => data.markNotDone('MOCK-03', { at: loaded, by, reason: ciel(5622), note: 'x' }));
    await assert.rejects(async () => data.startOrder('MOCK-03', { at: loaded, by }));
    assert.equal(byId(await data.listOrders(), 'MOCK-03').status, 'done');
  });

  test('an order marked not done on the page is final too', async () => {
    await data.markNotDone('MOCK-01', { at: loaded, by, reason: ciel(165179), note: '' });
    await assert.rejects(async () => data.startOrder('MOCK-01', { at: loaded, by }));
    await assert.rejects(async () => data.recordResult('MOCK-01', { doneAt: loaded, by, result: { findings: 'x' } }));
    assert.equal(byId(await data.listOrders(), 'MOCK-01').status, 'notDone');
  });

  test('resetMock goes back to the starting list after changes', async () => {
    await data.startOrder('MOCK-03', { at: loaded, by });
    await data.markNotDone('MOCK-02', { at: loaded, by, reason: ciel(165179), note: '' });
    await data.recordResult('MOCK-06', { doneAt: loaded, by, result: { findings: 'Normal.' } });
    await data.resetMock();
    const list = await data.listOrders();
    assert.deepEqual([...ids(list)].sort(), all);
    for (const id of all) assert.deepEqual(fields(byId(list, id)), expected(id, loaded), id);
    assert.ok(!has(byId(list, 'MOCK-03'), by));
  });
});
