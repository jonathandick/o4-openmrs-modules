// Rules E1 to E8 (`eventsFromRecords`, `recordLabel` in src/clinical/events.ts), from the spec's
// table "Events from the backend's records", scenario 17's edges, and the pure halves of scenarios
// 12 and 13 on the shapes the data folder hands in. No browser, no backend. Not proven by planted
// faults (a demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  byId,
  encounter,
  eventsFromRecords,
  idSet,
  ids,
  observation,
  order,
  patient,
  recordLabel,
  records,
  users,
  type AuditEvent,
} from './module.mts';

const one = (es: AuditEvent[], id: string): AuditEvent => {
  const e = byId(es, id);
  assert.ok(e, `no event ${id} among ${JSON.stringify(idSet(es))}`);
  return e;
};

describe('E1: created', () => {
  test('a record gives a created event at its date created, by its creator', () => {
    const es = eventsFromRecords(records());
    assert.deepEqual(idSet(es), ['patient:pat-1:created']);
    const e = one(es, 'patient:pat-1:created');
    assert.equal(e.action, 'created');
    assert.equal(e.at, '2026-12-19T09:00:00');
    assert.equal(e.user?.id, users.registrar.id);
    assert.equal(e.user?.name, users.registrar.name);
    assert.equal(e.user?.username, users.registrar.username);
  });

  test('each kind of record gives one', () => {
    const es = eventsFromRecords(
      records({
        encounters: [encounter('enc-1')],
        observations: [observation('obs-1', 'enc-1')],
        orders: [order('ord-1', 'enc-1')],
      }),
    );
    assert.deepEqual(idSet(es), ['encounter:enc-1:created', 'observation:obs-1:created', 'order:ord-1:created', 'patient:pat-1:created']);
    for (const e of es) assert.equal(e.action, 'created');
  });

  test('a record with no date created gives none (scenario 17)', () => {
    const es = eventsFromRecords(
      records({
        patient: patient({ dateCreated: null }),
        encounters: [encounter('enc-1', { dateCreated: null })],
        observations: [observation('obs-1', 'enc-1', { dateCreated: null })],
        orders: [order('ord-1', 'enc-1', { dateCreated: null })],
      }),
    );
    assert.deepEqual(es, []);
  });

  test('a creator missing gives an event with no user (scenario 17)', () => {
    const es = eventsFromRecords(records({ patient: patient({ creator: null }) }));
    assert.equal(es.length, 1);
    assert.equal(es[0]!.user, null);
    assert.equal(es[0]!.at, '2026-12-19T09:00:00');
  });
});

describe('E2: changed', () => {
  test('a record with a date changed gives a changed event at that time, by its changed-by user, with no old or new value', () => {
    const es = eventsFromRecords(records({ patient: patient({ changedBy: users.admin, dateChanged: '2026-12-19T10:15:30' }) }));
    assert.deepEqual(idSet(es), ['patient:pat-1:changed', 'patient:pat-1:created']);
    const e = one(es, 'patient:pat-1:changed');
    assert.equal(e.action, 'changed');
    assert.equal(e.at, '2026-12-19T10:15:30');
    assert.equal(e.user?.id, users.admin.id);
    assert.equal(e.from, null);
    assert.equal(e.to, null);
    assert.equal(e.reason, null);
  });

  test('a changed-by user missing gives a changed event with no user', () => {
    const es = eventsFromRecords(records({ encounters: [encounter('enc-1', { dateChanged: '2026-12-19T10:00:00' })] }));
    const e = one(es, 'encounter:enc-1:changed');
    assert.equal(e.user, null);
  });

  test('no date changed, no changed event, even with a changed-by user', () => {
    const es = eventsFromRecords(records({ patient: patient({ changedBy: users.admin }) }));
    assert.deepEqual(idSet(es), ['patient:pat-1:created']);
  });

  test('a voided record whose date changed equals its date voided to the second gives no changed event (scenario 17)', () => {
    const at = '2026-12-19T11:00:00';
    const es = eventsFromRecords(
      records({ encounters: [encounter('enc-1', { changedBy: users.admin, dateChanged: at, voidedBy: users.admin, dateVoided: at, voidReason: 'Made-up' })] }),
    );
    assert.deepEqual(idSet(es), ['encounter:enc-1:created', 'encounter:enc-1:voided', 'patient:pat-1:created']);
  });

  test('one second apart gives one (scenario 17)', () => {
    const es = eventsFromRecords(
      records({
        encounters: [
          encounter('enc-1', {
            changedBy: users.admin,
            dateChanged: '2026-12-19T10:59:59',
            voidedBy: users.admin,
            dateVoided: '2026-12-19T11:00:00',
            voidReason: 'Made-up',
          }),
        ],
      }),
    );
    assert.deepEqual(idSet(es), ['encounter:enc-1:changed', 'encounter:enc-1:created', 'encounter:enc-1:voided', 'patient:pat-1:created']);
    assert.equal(one(es, 'encounter:enc-1:changed').at, '2026-12-19T10:59:59');
  });
});

describe('E3: voided', () => {
  test('a record with a date voided gives a voided event at that time, by its voided-by user, with its reason', () => {
    const es = eventsFromRecords(
      records({ patient: patient({ voidedBy: users.admin, dateVoided: '2026-12-19T12:00:01', voidReason: 'Made-up: duplicate' }) }),
    );
    const e = one(es, 'patient:pat-1:voided');
    assert.equal(e.action, 'voided');
    assert.equal(e.at, '2026-12-19T12:00:01');
    assert.equal(e.user?.id, users.admin.id);
    assert.equal(e.reason, 'Made-up: duplicate');
    assert.equal(e.from, null);
    assert.equal(e.to, null);
  });

  test('a voided-by user missing gives no user; a reason missing or empty gives none', () => {
    const es = eventsFromRecords(
      records({
        orders: [
          order('ord-1', null, { dateVoided: '2026-12-19T12:00:00', voidReason: null }),
          order('ord-2', null, { voidedBy: users.admin, dateVoided: '2026-12-19T12:00:00', voidReason: '' }),
        ],
      }),
    );
    const a = one(es, 'order:ord-1:voided');
    assert.equal(a.user, null);
    assert.equal(a.reason, null);
    assert.equal(one(es, 'order:ord-2:voided').reason, null);
  });

  test('created and voided events of a record that never changed', () => {
    const es = eventsFromRecords(records({ observations: [observation('obs-1', 'enc-x', { voidedBy: users.nurse, dateVoided: '2026-12-19T09:30:00', voidReason: 'Made-up' })] }));
    assert.deepEqual(idSet(es), ['observation:obs-1:created', 'observation:obs-1:voided', 'patient:pat-1:created']);
  });
});

describe('E4: an observation\'s edit', () => {
  // As the backend keeps an edit (tried): the old observation voided by the editor, a new one
  // naming it, created by the editor.
  const old = observation('obs-old', 'enc-1', {
    voidedBy: users.admin,
    dateVoided: '2026-12-19T10:20:00',
    changedBy: users.admin,
    dateChanged: '2026-12-19T10:20:00',
    voidReason: 'REST web service',
  });
  const edit = observation('obs-new', 'enc-1', { creator: users.admin, dateCreated: '2026-12-19T10:20:00' }, { value: '72', previousVersionId: 'obs-old' });

  test('the new version gives a changed event (not created), with the old value and the new', () => {
    const es = eventsFromRecords(records({ encounters: [encounter('enc-1')], observations: [old, edit] }));
    assert.equal(byId(es, 'observation:obs-new:created'), undefined, 'no created event for the new version');
    const e = one(es, 'observation:obs-new:changed');
    assert.equal(e.action, 'changed');
    assert.equal(e.at, '2026-12-19T10:20:00');
    assert.equal(e.user?.id, users.admin.id);
    assert.equal(e.from, '70');
    assert.equal(e.to, '72');
    assert.equal(e.record?.label, 'Weight (kg): 72');
  });

  test('the previous version\'s voided event is not given; its created event stays', () => {
    const es = eventsFromRecords(records({ encounters: [encounter('enc-1')], observations: [old, edit] }));
    assert.deepEqual(idSet(es), ['encounter:enc-1:created', 'observation:obs-new:changed', 'observation:obs-old:created', 'patient:pat-1:created']);
    const created = one(es, 'observation:obs-old:created');
    assert.equal(created.user?.id, users.registrar.id);
    assert.equal(created.record?.label, 'Weight (kg): 70');
  });

  test('the previous version not handed in: a change with no old value (scenario 17)', () => {
    const es = eventsFromRecords(records({ observations: [edit] }));
    const e = one(es, 'observation:obs-new:changed');
    assert.equal(e.from, null);
    assert.equal(e.to, '72');
    assert.deepEqual(idSet(es), ['observation:obs-new:changed', 'patient:pat-1:created']);
  });

  test('the same value both sides is still a change ("Value unchanged" on screen)', () => {
    const same = observation('obs-same', 'enc-1', { creator: users.admin, dateCreated: '2026-12-19T10:20:00' }, { value: '70', previousVersionId: 'obs-old' });
    const e = one(eventsFromRecords(records({ observations: [old, same] })), 'observation:obs-same:changed');
    assert.equal(e.from, '70');
    assert.equal(e.to, '70');
  });

  test('a chain of edits: each new version is a change from the one it replaced; no replaced version is voided', () => {
    const middle = observation(
      'obs-mid',
      'enc-1',
      { creator: users.admin, dateCreated: '2026-12-19T10:20:00', voidedBy: users.nurse, dateVoided: '2026-12-19T10:40:00', voidReason: 'REST web service' },
      { value: '72', previousVersionId: 'obs-old' },
    );
    const last = observation('obs-last', 'enc-1', { creator: users.nurse, dateCreated: '2026-12-19T10:40:00' }, { value: '71', previousVersionId: 'obs-mid' });
    const es = eventsFromRecords(records({ observations: [last, middle, old] }));
    assert.deepEqual(idSet(es), ['observation:obs-last:changed', 'observation:obs-mid:changed', 'observation:obs-old:created', 'patient:pat-1:created']);
    assert.equal(one(es, 'observation:obs-mid:changed').from, '70');
    assert.equal(one(es, 'observation:obs-mid:changed').to, '72');
    assert.equal(one(es, 'observation:obs-last:changed').from, '72');
    assert.equal(one(es, 'observation:obs-last:changed').to, '71');
  });

  test('an edit later voided keeps its change and gives its own void', () => {
    const voidedEdit = observation(
      'obs-new',
      'enc-1',
      { creator: users.admin, dateCreated: '2026-12-19T10:20:00', voidedBy: users.nurse, dateVoided: '2026-12-19T11:00:00', voidReason: 'Made-up: wrong' },
      { value: '72', previousVersionId: 'obs-old' },
    );
    const es = eventsFromRecords(records({ observations: [old, voidedEdit] }));
    assert.deepEqual(idSet(es), ['observation:obs-new:changed', 'observation:obs-new:voided', 'observation:obs-old:created', 'patient:pat-1:created']);
  });

  test('other observations\' values are left alone: only the version named is the old value', () => {
    const other = observation('obs-other', 'enc-1', {}, { value: '65' });
    const e = one(eventsFromRecords(records({ observations: [other, old, edit] })), 'observation:obs-new:changed');
    assert.equal(e.from, '70');
  });
});

describe('E5: a void that took others with it', () => {
  const at = '2026-12-19T11:00:00';
  const reason = 'Made-up: wrong patient';
  const voided = { voidedBy: users.admin, dateVoided: at, voidReason: reason, changedBy: users.admin, dateChanged: at };
  const enc = encounter('enc-1', voided, { type: 'Consultation' });

  test('scenario 13: one voided event, the encounter\'s, counting two observations and one order; six events in all', () => {
    const es = eventsFromRecords(
      records({
        encounters: [enc],
        observations: [observation('obs-1', 'enc-1', voided), observation('obs-2', 'enc-1', voided, { concept: 'Temperature (c)', value: '37.2' })],
        orders: [order('ord-1', 'enc-1', { voidedBy: users.admin, dateVoided: at, voidReason: reason })],
      }),
    );
    assert.deepEqual(idSet(es), [
      'encounter:enc-1:created',
      'encounter:enc-1:voided',
      'observation:obs-1:created',
      'observation:obs-2:created',
      'order:ord-1:created',
      'patient:pat-1:created',
    ]);
    const e = one(es, 'encounter:enc-1:voided');
    assert.equal(e.foldedObservations, 2);
    assert.equal(e.foldedOrders, 1);
    assert.equal(e.reason, reason);
    assert.equal(e.user?.id, users.admin.id);
    for (const other of es.filter((x) => x.id !== e.id)) {
      assert.equal(other.foldedObservations, 0, other.id);
      assert.equal(other.foldedOrders, 0, other.id);
    }
  });

  test('an encounter voided alone counts nothing', () => {
    const e = one(eventsFromRecords(records({ encounters: [enc] })), 'encounter:enc-1:voided');
    assert.equal(e.foldedObservations, 0);
    assert.equal(e.foldedOrders, 0);
  });

  test('an observation voided one second after its encounter is not folded (scenario 17)', () => {
    const es = eventsFromRecords(
      records({ encounters: [enc], observations: [observation('obs-1', 'enc-1', { ...voided, dateVoided: '2026-12-19T11:00:01' })] }),
    );
    assert.ok(byId(es, 'observation:obs-1:voided'));
    assert.equal(one(es, 'encounter:enc-1:voided').foldedObservations, 0);
  });

  test('an observation voided by another user is not folded (scenario 17)', () => {
    const es = eventsFromRecords(records({ encounters: [enc], observations: [observation('obs-1', 'enc-1', { ...voided, voidedBy: users.nurse })] }));
    assert.equal(one(es, 'observation:obs-1:voided').user?.id, users.nurse.id);
    assert.equal(one(es, 'encounter:enc-1:voided').foldedObservations, 0);
  });

  test('an observation voided with another reason is not folded (scenario 17)', () => {
    const es = eventsFromRecords(
      records({ encounters: [enc], observations: [observation('obs-1', 'enc-1', { ...voided, voidReason: 'Made-up: another reason' })] }),
    );
    assert.equal(one(es, 'observation:obs-1:voided').reason, 'Made-up: another reason');
    assert.equal(one(es, 'encounter:enc-1:voided').foldedObservations, 0);
  });

  test('an order voided one second after, by another user, or with another reason, is not folded', () => {
    const es = eventsFromRecords(
      records({
        encounters: [enc],
        orders: [
          order('ord-1', 'enc-1', { voidedBy: users.admin, dateVoided: '2026-12-19T11:00:01', voidReason: reason }),
          order('ord-2', 'enc-1', { voidedBy: users.nurse, dateVoided: at, voidReason: reason }),
          order('ord-3', 'enc-1', { voidedBy: users.admin, dateVoided: at, voidReason: 'Made-up: other' }),
        ],
      }),
    );
    for (const id of ['ord-1', 'ord-2', 'ord-3']) assert.ok(byId(es, `order:${id}:voided`), id);
    assert.equal(one(es, 'encounter:enc-1:voided').foldedOrders, 0);
  });

  test('an order with no encounter is never folded (scenario 17)', () => {
    const es = eventsFromRecords(records({ encounters: [enc], orders: [order('ord-1', null, { voidedBy: users.admin, dateVoided: at, voidReason: reason })] }));
    assert.ok(byId(es, 'order:ord-1:voided'));
    assert.equal(one(es, 'encounter:enc-1:voided').foldedOrders, 0);
  });

  test('an order or observation whose encounter was not handed in is never folded', () => {
    const es = eventsFromRecords(
      records({
        encounters: [enc],
        observations: [observation('obs-1', 'enc-gone', voided)],
        orders: [order('ord-1', 'enc-gone', { voidedBy: users.admin, dateVoided: at, voidReason: reason })],
      }),
    );
    assert.ok(byId(es, 'observation:obs-1:voided'));
    assert.ok(byId(es, 'order:ord-1:voided'));
    const e = one(es, 'encounter:enc-1:voided');
    assert.equal(e.foldedObservations, 0);
    assert.equal(e.foldedOrders, 0);
  });

  test('an observation of an encounter that is not voided keeps its own void', () => {
    const es = eventsFromRecords(records({ encounters: [encounter('enc-1')], observations: [observation('obs-1', 'enc-1', voided)] }));
    assert.ok(byId(es, 'observation:obs-1:voided'));
  });

  test('folding counts per encounter', () => {
    const enc2 = encounter('enc-2', voided, { type: 'Vitals' });
    const es = eventsFromRecords(
      records({
        encounters: [enc, enc2],
        observations: [observation('obs-1', 'enc-1', voided), observation('obs-2', 'enc-2', voided), observation('obs-3', 'enc-2', voided)],
      }),
    );
    assert.equal(one(es, 'encounter:enc-1:voided').foldedObservations, 1);
    assert.equal(one(es, 'encounter:enc-2:voided').foldedObservations, 2);
    assert.equal(es.filter((e) => e.action === 'voided').length, 2);
  });
});

describe('E6: every event carries the patient handed in', () => {
  test('patient id, name and ID on every event', () => {
    const es = eventsFromRecords(
      records({
        patient: patient({ changedBy: users.admin, dateChanged: '2026-12-19T10:00:00' }),
        encounters: [encounter('enc-1')],
        observations: [observation('obs-1', 'enc-1')],
        orders: [order('ord-1', null)],
      }),
    );
    assert.equal(es.length, 5);
    for (const e of es) {
      assert.equal(e.patient?.id, 'pat-1', e.id);
      assert.equal(e.patient?.name, 'Madeup Testpatient', e.id);
      assert.equal(e.patient?.identifier, 'TEST-1001', e.id);
    }
  });

  test('a patient with no ID: identifier null', () => {
    const es = eventsFromRecords(records({ patient: patient({}, { identifier: null }) }));
    assert.equal(es[0]!.patient?.identifier, null);
  });
});

describe('E7: the record\'s label', () => {
  test('patient: the patient\'s name', () => {
    assert.equal(recordLabel('patient', patient()), 'Madeup Testpatient');
  });

  test('encounter: its type and its date and time to the minute', () => {
    assert.equal(recordLabel('encounter', encounter('enc-1', {}, { type: 'Consultation', datetime: '2026-12-19T09:05:42' })), 'Consultation, 2026-12-19T09:05');
  });

  test('encounter: a missing part is left out, with its separator; with both missing, its id', () => {
    assert.equal(recordLabel('encounter', encounter('enc-1', {}, { type: null, datetime: '2026-12-19T09:05:00' })), '2026-12-19T09:05');
    assert.equal(recordLabel('encounter', encounter('enc-1', {}, { type: 'Consultation', datetime: null })), 'Consultation');
    assert.equal(recordLabel('encounter', encounter('enc-7', {}, { type: null, datetime: null })), 'enc-7');
  });

  test('observation: "<concept>: <value>"; a missing part left out; both missing, its id', () => {
    assert.equal(recordLabel('observation', observation('obs-1', 'enc-1')), 'Weight (kg): 70');
    assert.equal(recordLabel('observation', observation('obs-1', 'enc-1', {}, { value: null })), 'Weight (kg)');
    assert.equal(recordLabel('observation', observation('obs-1', 'enc-1', {}, { concept: null })), '70');
    assert.equal(recordLabel('observation', observation('obs-9', 'enc-1', {}, { concept: null, value: null })), 'obs-9');
  });

  test('order: "<order number> <description>"; a missing part left out; both missing, its id', () => {
    assert.equal(recordLabel('order', order('ord-1', null)), 'ORD-901 Made-up drug 10 mg');
    assert.equal(recordLabel('order', order('ord-1', null, {}, { number: null })), 'Made-up drug 10 mg');
    assert.equal(recordLabel('order', order('ord-1', null, {}, { description: null })), 'ORD-901');
    assert.equal(recordLabel('order', order('ord-5', null, {}, { number: null, description: null })), 'ord-5');
  });

  test('each event\'s record: its kind, id and label (E7); for an edit, the new version\'s label', () => {
    const es = eventsFromRecords(
      records({
        encounters: [encounter('enc-1', {}, { type: 'Vitals', datetime: '2026-12-19T09:05:00' })],
        observations: [observation('obs-1', 'enc-1')],
        orders: [order('ord-1', 'enc-1')],
      }),
    );
    assert.deepEqual(one(es, 'patient:pat-1:created').record, { kind: 'patient', id: 'pat-1', label: 'Madeup Testpatient' });
    assert.deepEqual(one(es, 'encounter:enc-1:created').record, { kind: 'encounter', id: 'enc-1', label: 'Vitals, 2026-12-19T09:05' });
    assert.deepEqual(one(es, 'observation:obs-1:created').record, { kind: 'observation', id: 'obs-1', label: 'Weight (kg): 70' });
    assert.deepEqual(one(es, 'order:ord-1:created').record, { kind: 'order', id: 'ord-1', label: 'ORD-901 Made-up drug 10 mg' });
  });
});

describe('E8 and the event\'s other fields', () => {
  test('the id is <record kind>:<record id>:<action>, and no two events share one', () => {
    const at = '2026-12-19T11:00:00';
    const es = eventsFromRecords(
      records({
        patient: patient({ changedBy: users.admin, dateChanged: '2026-12-19T10:00:00' }),
        encounters: [encounter('enc-1', { changedBy: users.admin, dateChanged: '2026-12-19T10:30:00', voidedBy: users.admin, dateVoided: at, voidReason: 'Made-up' })],
        orders: [order('ord-1', null, { voidedBy: users.admin, dateVoided: at, voidReason: 'Made-up' })],
      }),
    );
    for (const e of es) assert.equal(e.id, `${e.record!.kind}:${e.record!.id}:${e.action}`);
    assert.equal(new Set(ids(es)).size, es.length);
  });

  test('every event: source backend, no location, folded counts numbers', () => {
    const es = eventsFromRecords(records({ encounters: [encounter('enc-1')], observations: [observation('obs-1', 'enc-1')], orders: [order('ord-1', 'enc-1')] }));
    for (const e of es) {
      assert.equal(e.source, 'backend', e.id);
      assert.equal(e.location, null, e.id);
      assert.equal(typeof e.foldedObservations, 'number', e.id);
      assert.equal(typeof e.foldedOrders, 'number', e.id);
      assert.notEqual(e.record, null, e.id);
    }
  });

  test('from and to are null except on an observation\'s edit; reason null except on a void', () => {
    const es = eventsFromRecords(records({ patient: patient({ changedBy: users.admin, dateChanged: '2026-12-19T10:00:00' }), encounters: [encounter('enc-1')] }));
    for (const e of es) {
      assert.equal(e.from, null, e.id);
      assert.equal(e.to, null, e.id);
      assert.equal(e.reason, null, e.id);
    }
  });
});

describe('Scenario 12 on the shapes the data folder hands in', () => {
  test('five events: the patient created and changed, the encounter and the first observation created, the edit as a change', () => {
    const t0 = '2026-12-19T09:00:00';
    const t1 = '2026-12-19T09:00:04';
    const t3 = '2026-12-19T09:00:09';
    const t4 = '2026-12-19T09:00:12';
    const es = eventsFromRecords({
      patient: patient({ creator: users.registrar, dateCreated: t0, changedBy: users.admin, dateChanged: t4 }),
      encounters: [encounter('enc-1', { creator: users.registrar, dateCreated: t1 }, { type: 'Vitals', datetime: t1 })],
      observations: [
        observation('obs-1', 'enc-1', { creator: users.registrar, dateCreated: t1, voidedBy: users.admin, dateVoided: t3, changedBy: users.admin, dateChanged: t3, voidReason: 'REST web service' }),
        observation('obs-2', 'enc-1', { creator: users.admin, dateCreated: t3 }, { value: '72', previousVersionId: 'obs-1' }),
      ],
      orders: [],
    });
    assert.deepEqual(idSet(es), ['encounter:enc-1:created', 'observation:obs-1:created', 'observation:obs-2:changed', 'patient:pat-1:changed', 'patient:pat-1:created']);
    assert.equal(es.filter((e) => e.action === 'voided').length, 0);
    assert.equal(one(es, 'patient:pat-1:changed').user?.id, users.admin.id);
    assert.equal(one(es, 'observation:obs-2:changed').from, '70');
  });
});
