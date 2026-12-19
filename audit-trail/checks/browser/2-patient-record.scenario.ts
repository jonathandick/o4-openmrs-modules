// Scenarios 11 to 15, and scenario 2 with a patient's record and in a failed read: "One patient's
// record", read from the backend. Each makes its own made-up patient and records through the REST
// API, as "Registrar Mock E" (the one made-up user, made once and reused) or as the admin, at the
// real time, reads the times and users back from the backend to compare, and voids what it made
// afterwards. The page is opened with the browser's clock fixed to the real time.
import {
  TEMPERATURE,
  WEIGHT,
  addEncounter,
  addFreeTextOrder,
  adminName,
  adminUserId,
  audit,
  backend,
  chooseAction,
  choosePatient,
  chooseUser,
  clinicTime,
  conceptName,
  dayAfter,
  detail,
  detailField,
  empty,
  expect,
  expectBand,
  expectIds,
  expectedEvent,
  failed,
  filter,
  fromBackend,
  get,
  inL1Order,
  kept,
  list,
  madeUpPatient,
  observationsOf,
  onScreenToMinute,
  open,
  openChart,
  openEvent,
  openTab,
  options,
  patientBox,
  patientChange,
  patientChosen,
  patientGo,
  patientResult,
  patientResults,
  patientSearch,
  post,
  quoted,
  registrar,
  registrarName,
  row,
  rows,
  searchPatient,
  setDate,
  test,
  voidMadeUp,
  voidRecord,
  type Expected,
  type Patient,
} from './support.ts';
import type { Page } from '@playwright/test';

test.afterEach(async () => voidMadeUp());

/** The rows' ids that carry an action. */
const idsWith = (page: Page, action: string): Promise<string[]> =>
  rows(page).evaluateAll((rs, a) => rs.filter((r) => r.getAttribute('data-action') === a).map((r) => r.getAttribute('data-id') ?? ''), action);

/** Each expected event's row, with what it carries. */
async function expectRows(page: Page, p: Patient, expected: Expected[]): Promise<void> {
  await expectIds(page, inL1Order(expected).map((e) => e.id));
  for (const e of expected) {
    const r = row(page, e.id);
    await expect(r, e.id).toHaveAttribute('data-at', e.at);
    await expect(r, e.id).toHaveAttribute('data-user', e.user);
    await expect(r, e.id).toHaveAttribute('data-action', e.action);
    await expect(r, e.id).toHaveAttribute('data-record-kind', e.kind);
    await expect(r, e.id).toHaveAttribute('data-record', e.record);
    await expect(r, e.id).toHaveAttribute('data-patient', p.uuid);
    await expect(r, e.id).toHaveAttribute('data-source', 'backend');
    await expect(r, `${e.id} is not tagged mocked`).not.toContainText(/mocked/i);
  }
}

/** The blue notice of item 7. */
const noticeWords =
  /Read from the backend\. For each record it keeps who created it, who changed it last and who voided it; earlier changes, and what a change to a patient record or encounter was, are not kept\./;

/**
 * Scenario 12's record. As Registrar Mock E: the patient, then an encounter "Vitals" with one
 * observation Weight (kg) 70. As the admin: the observation changed to 72, then the person's
 * birthdate. Gives the patient, the five events the list must hold (times and users read back
 * from the backend), and the ids of the two observations.
 */
async function scenario12Record(): Promise<{ p: Patient; expected: Expected[]; first: string; edit: string; encounter: string; registrarId: string; adminId: string }> {
  const reg = await registrar();
  const adminId = await adminUserId();
  const admin = await backend();
  const p = await madeUpPatient(reg.api);
  const encounter = await addEncounter(reg.api, p, 'Vitals', [{ concept: WEIGHT, value: 70 }]);
  const before = await observationsOf(admin, encounter);
  if (before.length !== 1) throw new Error(`the encounter holds ${String(before.length)} observations, not 1`);
  const first = before[0]!.uuid;
  await post(admin, `obs/${first}`, { value: 72 });
  const edit = (await observationsOf(admin, encounter)).find((o) => o.previousVersion?.uuid === first);
  if (!edit) throw new Error('the backend kept no new version naming the first observation');
  await post(admin, `person/${p.person}`, { birthdate: '1979-03-05' });

  const kp = await kept(admin, 'patient', p.uuid);
  const ke = await kept(admin, 'encounter', encounter);
  const k1 = await kept(admin, 'obs', first);
  const k2 = await kept(admin, 'obs', edit.uuid);
  await admin.dispose();
  const expected = [
    expectedEvent('patient', p.uuid, 'changed', kp.dateChanged, kp.changedBy),
    expectedEvent('observation', edit.uuid, 'changed', k2.dateCreated, k2.creator),
    expectedEvent('encounter', encounter, 'created', ke.dateCreated, ke.creator),
    expectedEvent('observation', first, 'created', k1.dateCreated, k1.creator),
    expectedEvent('patient', p.uuid, 'created', kp.dateCreated, kp.creator),
  ];
  // The backend as the spec tried it; if not, the check says so here rather than on the page.
  expect(kp.creator, 'the patient was made by Registrar Mock E').toBe(reg.id);
  expect(kp.changedBy, 'the patient was changed last by the admin').toBe(adminId);
  expect(k2.creator, 'the new version was made by the admin').toBe(adminId);
  expect(k1.dateVoided, 'the first observation is voided').not.toBeNull();
  expect(k1.dateChanged === null || k1.dateChanged === k1.dateVoided, 'the first observation was changed only by its void (E2)').toBe(true);
  return { p, expected, first, edit: edit.uuid, encounter, registrarId: reg.id, adminId };
}

/** Opens the page at the real time and chooses the patient. */
async function openRecord(page: Page, p: Patient): Promise<void> {
  await open(page, new Date());
  await choosePatient(page, p);
  await expect(patientBox(page)).toHaveAttribute('data-state', 'ready');
}

test('11. Finding a patient, changing patient, no match, and a voided patient not listed', async ({ page }) => {
  const admin = await backend();
  const p = await madeUpPatient(admin);
  const gone = await madeUpPatient(admin);
  await admin.dispose();
  await voidRecord('patient', gone.uuid, 'Made-up: voided by a check');

  await open(page, new Date());
  await openTab(page, 'patient');
  await expect(patientBox(page)).toHaveAttribute('data-state', 'search');
  await expect(patientSearch(page)).toBeVisible();
  await expect(patientGo(page)).toBeVisible();

  await searchPatient(page, p.identifier);
  await expect(patientBox(page)).toHaveAttribute('data-state', 'results');
  await expect(patientResult(page, p.uuid), 'the patient is listed once').toHaveCount(1);
  await expect(patientResult(page, p.uuid)).toContainText(p.name);
  await expect(patientResult(page, p.uuid)).toContainText(p.identifier);
  await patientResult(page, p.uuid).locator('[data-audit-patient-choose]').click();
  await expect(patientBox(page)).toHaveAttribute('data-state', 'ready', { timeout: 60_000 });
  await expect(patientChosen(page)).toHaveAttribute('data-patient', p.uuid);
  await expect(patientChosen(page)).toContainText(p.name);
  await expect(patientChosen(page)).toContainText(p.identifier);
  await expect(patientChange(page)).toBeVisible();
  await expect(audit(page)).toContainText(noticeWords);

  // "Change patient" goes back to the search with its text kept.
  await patientChange(page).click();
  await expect(patientBox(page)).toHaveAttribute('data-state', 'search');
  await expect(patientSearch(page)).toHaveValue(p.identifier);

  // Only spaces: nothing happens.
  await patientSearch(page).fill('   ');
  await patientGo(page).click();
  await expect(patientBox(page)).toHaveAttribute('data-state', 'search');
  await expect(patientResults(page)).toHaveCount(0);

  await searchPatient(page, 'Zzznomatch');
  await expect(patientBox(page)).toHaveAttribute('data-state', 'noMatch');
  await expect(patientBox(page)).toContainText(new RegExp(`No patient matches ${quoted('Zzznomatch')}\\.`));

  // A patient voided before the search is not listed.
  await searchPatient(page, gone.identifier);
  await expect(patientResult(page, gone.uuid)).toHaveCount(0);
  await expect(patientBox(page)).toHaveAttribute('data-state', 'noMatch');
});

test('12. A record\'s history: five events, the edit as a change, nothing mocked', async ({ page }) => {
  const r = await scenario12Record();
  const admin = await backend();
  const weight = await conceptName(admin, WEIGHT);
  const enc = await get<{ encounterDatetime: string }>(admin, `encounter/${r.encounter}?v=custom:(encounterDatetime)`);
  await admin.dispose();

  await openRecord(page, r.p);
  await expectBand(page);
  await expectRows(page, r.p, r.expected);
  expect(await idsWith(page, 'voided'), 'no Voided row for the replaced observation (E4)').toEqual([]);

  const ids = {
    patientChanged: `patient:${r.p.uuid}:changed`,
    edit: `observation:${r.edit}:changed`,
    encounter: `encounter:${r.encounter}:created`,
    first: `observation:${r.first}:created`,
    patientCreated: `patient:${r.p.uuid}:created`,
  };
  await expect(row(page, ids.patientChanged)).toContainText('Changed');
  await expect(row(page, ids.patientChanged)).toContainText('Patient record');
  await expect(row(page, ids.patientChanged)).toContainText(adminName);
  await expect(row(page, ids.edit)).toContainText('Changed');
  await expect(row(page, ids.edit)).toContainText(`${weight}: 72, was 70`);
  await expect(row(page, ids.edit)).toContainText(adminName);
  await expect(row(page, ids.encounter)).toContainText('Created');
  await expect(row(page, ids.encounter)).toContainText(new RegExp(`Vitals, ${onScreenToMinute(fromBackend(enc.encounterDatetime)).source}`));
  await expect(row(page, ids.encounter)).toContainText(registrarName);
  await expect(row(page, ids.first)).toContainText(`${weight}: 70`);
  await expect(row(page, ids.first)).toContainText(registrarName);
  await expect(row(page, ids.patientCreated)).toContainText(r.p.name);
  await expect(row(page, ids.patientCreated)).toContainText(registrarName);

  // The panel of the patient record's change: what changed is not kept.
  await openEvent(page, ids.patientChanged);
  await expectBand(page);
  await expect(detailField(page, 'whatChanged')).toContainText('Not kept by the backend: only who changed it last, and when.');
  await expect(detailField(page, 'source')).toContainText('Read from the backend');
  await expect(detailField(page, 'value')).toHaveCount(0);

  // The panel of the observation's change: 70 → 72, and the patient's chart.
  await openEvent(page, ids.edit);
  await expect(detailField(page, 'value')).toContainText(/70\s*→\s*72/);
  await expect(detailField(page, 'who')).toContainText(adminName);
  await expect(detailField(page, 'source')).toContainText('Read from the backend');
  await expect(detailField(page, 'patient')).toContainText(r.p.name);
  await expect(detailField(page, 'patient')).toContainText(r.p.identifier);
  await expect(openChart(page)).toBeVisible();
  await openChart(page).click();
  await expect(page).toHaveURL(new RegExp(`/openmrs/spa/patient/${r.p.uuid}/chart(/|$)`));
});

test('13. An encounter voided with what it held: one Voided row, counting them', async ({ page }) => {
  const reg = await registrar();
  const adminId = await adminUserId();
  const p = await madeUpPatient(reg.api);
  const encounter = await addEncounter(reg.api, p, 'Consultation', [
    { concept: WEIGHT, value: 70 },
    { concept: TEMPERATURE, value: 37.2 },
  ]);
  const orderId = await addFreeTextOrder(reg.api, p, encounter);
  await voidRecord('encounter', encounter, 'Made-up: wrong patient');

  const admin = await backend();
  const obs = await observationsOf(admin, encounter);
  expect(obs.length, 'two observations').toBe(2);
  const kp = await kept(admin, 'patient', p.uuid);
  const ke = await kept(admin, 'encounter', encounter);
  const ko = await Promise.all(obs.map((o) => kept(admin, 'obs', o.uuid)));
  const kr = await kept(admin, 'order', orderId);
  await admin.dispose();
  // The backend as the spec tried it: the void took the observations and the order with it.
  for (const k of [...ko, kr]) {
    expect(k.dateVoided, 'voided with the encounter, to the second').toBe(ke.dateVoided);
    expect(k.voidedBy, 'by the same user').toBe(ke.voidedBy);
  }
  expect(ke.voidedBy).toBe(adminId);

  const expected = [
    expectedEvent('patient', p.uuid, 'created', kp.dateCreated, kp.creator),
    expectedEvent('encounter', encounter, 'created', ke.dateCreated, ke.creator),
    expectedEvent('encounter', encounter, 'voided', ke.dateVoided, ke.voidedBy),
    ...obs.map((o, i) => expectedEvent('observation', o.uuid, 'created', ko[i]!.dateCreated, ko[i]!.creator)),
    expectedEvent('order', orderId, 'created', kr.dateCreated, kr.creator),
  ];
  expect(expected.length).toBe(6);

  await openRecord(page, p);
  await expectRows(page, p, expected);
  const voidedId = `encounter:${encounter}:voided`;
  expect(await idsWith(page, 'voided'), 'one Voided row, the encounter\'s (E5)').toEqual([voidedId]);
  expect(await idsWith(page, 'changed'), 'no Changed row for the encounter (E2)').toEqual([]);
  const v = row(page, voidedId);
  await expect(v).toHaveAttribute('data-folded-observations', '2');
  await expect(v).toHaveAttribute('data-folded-orders', '1');
  await expect(v).toContainText('Voided');
  await expect(v).toContainText(adminName);
  await expect(v).toContainText('with 2 observations and 1 order');
  await expect(v).not.toContainText('1 orders');

  await openEvent(page, voidedId);
  await expect(detailField(page, 'reason')).toContainText('Made-up: wrong patient');
  await expect(detailField(page, 'folded')).toContainText('2 observations');
  await expect(detailField(page, 'folded')).toContainText(/\b1 order\b/);
  await expect(detailField(page, 'who')).toContainText(adminName);
  await expect(openChart(page)).toBeVisible();
});

test('14. Filters on a patient\'s record', async ({ page }) => {
  const r = await scenario12Record();
  await openRecord(page, r.p);
  await expectIds(page, inL1Order(r.expected).map((e) => e.id));

  const users = await options(page, 'user');
  expect(users.map((u) => u.value), 'All users, then Registrar Mock E, then Super User (U1)').toEqual(['', r.registrarId, r.adminId]);
  expect(users[1]?.text.startsWith(registrarName), users[1]?.text).toBe(true);
  expect(users[2]?.text.startsWith(adminName), users[2]?.text).toBe(true);

  const actions = (await options(page, 'action')).map((o) => o.value);
  expect(actions, 'only Created, Changed and Voided').toEqual(['', 'created', 'changed', 'voided']);
  await expect(filter(page, 'patient'), 'no patient box').toHaveCount(0);

  const created = inL1Order(r.expected.filter((e) => e.action === 'created')).map((e) => e.id);
  const changed = inL1Order(r.expected.filter((e) => e.action === 'changed')).map((e) => e.id);
  await chooseUser(page, registrarName);
  await expectIds(page, created);
  await chooseUser(page, '');
  await chooseAction(page, 'changed');
  await expectIds(page, changed);
  await chooseAction(page, '');

  const tomorrow = dayAfter(clinicTime(new Date()).slice(0, 10));
  await setDate(page, 'from', tomorrow);
  await setDate(page, 'to', tomorrow);
  await expect(empty(page)).toBeVisible();
  await expect(empty(page)).toHaveText(/No event matches these filters\./);
  await expect(list(page)).toHaveCount(0);
});

test('15. A read that fails: nothing shown, and All activity still lists its 18', async ({ page }) => {
  const admin = await backend();
  const p = await madeUpPatient(admin);
  await addEncounter(admin, p, 'Vitals', [{ concept: WEIGHT, value: 64 }]);
  await admin.dispose();

  await open(page, new Date());
  await page.route(/\/ws\/rest\/v1\/encounter(\/|\?|$)/, (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Made-up: refused by a check' } }) }),
  );
  await choosePatient(page, p);
  await expect(patientBox(page)).toHaveAttribute('data-state', 'failed');
  await expect(failed(page)).toBeVisible();
  await expect(failed(page)).toHaveAttribute('data-read', 'record');
  await expect(failed(page)).toContainText('The record could not be read from the backend.');
  await expect(rows(page), 'no event').toHaveCount(0);
  await expect(list(page)).toHaveCount(0);
  await expectBand(page);

  await openTab(page, 'all');
  await expect(rows(page)).toHaveCount(18);
  await expectBand(page);
});

test('2. The band with a patient\'s record shown and in a failed patient search', async ({ page }) => {
  const admin = await backend();
  const p = await madeUpPatient(admin);
  await admin.dispose();

  await openRecord(page, p);
  await expectBand(page);

  await patientChange(page).click();
  await page.route(/\/ws\/rest\/v1\/patient\?/, (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { message: 'Made-up: refused by a check' } }) }),
  );
  await searchPatient(page, p.identifier);
  await expect(patientBox(page)).toHaveAttribute('data-state', 'failed');
  await expect(failed(page)).toHaveAttribute('data-read', 'search');
  await expect(failed(page)).toContainText('The patient search failed.');
  await expect(patientResults(page)).toHaveCount(0);
  await expect(rows(page)).toHaveCount(0);
  await expectBand(page);
  await expect(detail(page)).toHaveCount(0);
});
