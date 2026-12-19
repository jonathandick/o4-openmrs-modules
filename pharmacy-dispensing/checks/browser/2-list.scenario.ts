// Scenarios 2, 8, 12 and 13 of the spec: a new prescription listed, searched; a paused prescription;
// an order whose duration has run out; an expired order (not listed; Expired in the chart). Not
// proven by planted faults (a demonstration).
import {
  EMPTY_WORDS,
  RX_STATUS_WORDS,
  TABS,
  TAB_WORDS,
  card,
  drugOrder,
  emptyLine,
  expect,
  expectActions,
  expectAttrs,
  expectOrder,
  findPatient,
  get,
  inZone,
  listTable,
  loosely,
  madeUpPatient,
  moment,
  openChart,
  openPrescription,
  orderEncounter,
  pauseThroughFhir,
  pd,
  pastVisit,
  prescriptionA,
  rxRow,
  rxRows,
  search,
  showTab,
  tab,
  test,
  type Tab,
} from './support.ts';

const noMatch = (text: string): string => `No prescription matches "${text}".`;

test.describe('the list of prescriptions', () => {
  test('scenario 2: a new prescription is listed; searched; no match', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p);
    const enc = await get<{ encounterDatetime: string }>(`encounter/${rx.encounter.uuid}?v=custom:(encounterDatetime)`);
    await findPatient(page, p, { tab: 'toDispense' });

    await expect(tab(page, 'toDispense')).toHaveAttribute('data-count', '1');
    await expect(rxRows(page)).toHaveCount(1);
    const row = rxRow(page, rx.encounter.uuid);
    await expectAttrs(row, {
      'patient-uuid': p.uuid,
      identifier: p.identifier,
      'prescribed-at': inZone(moment(enc.encounterDatetime)),
      status: 'toDispense',
      'to-dispense': '3',
      paused: '0',
      done: '0',
      'last-dispensed-at': '',
    });
    await expect(row).toContainText(p.name);
    await expect(row).toContainText(p.identifier);
    await expect(row).toContainText(loosely('Acetaminophen 325 mg; Advil 400mg; Amoxicillin 500mg'));
    await expect(row).toContainText('Super User');
    await expect(row).toContainText('—');
    await expect(row).toContainText(loosely('3 to dispense'));
    await expect(row).not.toContainText(/0 paused|0 done/);
    await expect(row).toContainText(RX_STATUS_WORDS.toDispense);
    await expect(row.locator('[data-pd-open]')).toContainText('Open');

    await showTab(page, 'paused');
    await expect(tab(page, 'paused')).toHaveAttribute('data-count', '0');
    await expect(emptyLine(page, 'paused')).toContainText(loosely(EMPTY_WORDS.paused('')));
    await expect(emptyLine(page, 'paused')).toHaveAttribute('data-search', p.family);
    await expect(listTable(page)).toHaveCount(0);

    await showTab(page, 'all');
    await expect(tab(page, 'all')).toHaveAttribute('data-count', '1');
    await expect(rxRow(page, rx.encounter.uuid)).toHaveCount(1);

    const none = 'zzz-no-such-patient';
    await search(page, `  ${none} `);
    for (const k of TABS) await expect(tab(page, k), `${k} counts 0`).toHaveAttribute('data-count', '0');
    for (const k of TABS) {
      await showTab(page, k);
      await expect(emptyLine(page, k)).toContainText(loosely(noMatch(none)));
      await expect(emptyLine(page, k)).toHaveAttribute('data-search', none);
      await expect(listTable(page)).toHaveCount(0);
    }
    for (const k of TABS) await expect(tab(page, k)).toContainText(TAB_WORDS[k]);
  });

  test('scenario 8: a paused prescription is under Paused, not under To dispense; orders "1 paused"', async ({ page }) => {
    const p = await madeUpPatient();
    const rx = await prescriptionA(p, ['A3']);
    await pauseThroughFhir(p, rx.A3);
    await findPatient(page, p, { tab: 'toDispense' });
    await expect(tab(page, 'toDispense')).toHaveAttribute('data-count', '0');
    await expect(rxRow(page, rx.encounter.uuid)).toHaveCount(0);
    await expect(emptyLine(page, 'toDispense')).toContainText(loosely(EMPTY_WORDS.toDispense('')));

    await showTab(page, 'paused');
    await expect(tab(page, 'paused')).toHaveAttribute('data-count', '1');
    const row = rxRow(page, rx.encounter.uuid);
    await expectAttrs(row, { status: 'paused', 'to-dispense': '0', paused: '1', done: '0' });
    await expect(row).toContainText(loosely('1 paused'));
    await expect(row).not.toContainText(/to dispense|done/);
    await expect(row).toContainText(RX_STATUS_WORDS.paused);

    await showTab(page, 'all');
    await expect(rxRow(page, rx.encounter.uuid)).toHaveCount(1);
  });

  test('scenario 12: an order whose duration has run out is listed under To dispense and reads Awaiting', async ({ page }) => {
    const p = await madeUpPatient();
    const encounter = await orderEncounter(p, 20 * 24 * 60, null);
    const o = await drugOrder(p, encounter.uuid, { drug: 'Albendazole Co 400mg', dose: 1, duration: 7, quantity: 21, refills: 0, activatedAt: encounter.at });
    await findPatient(page, p, { tab: 'toDispense' });
    await expect(rxRow(page, encounter.uuid)).toHaveCount(1);
    await expectAttrs(rxRow(page, encounter.uuid), { status: 'toDispense', 'to-dispense': '1' });

    const rx = await openPrescription(page, encounter.uuid);
    const c = card(rx, o.uuid);
    await expectOrder(c, { status: 'awaiting', backendStatus: 'stopped', dispensed: 0, left: 2100, authorised: 2100 }, 'the Albendazole order');
    await expectActions(c, true, true, true);
    await expect(c.locator('[data-pd-order-note]')).toHaveCount(0);
  });

  test('scenario 13: an order dated 120 days ago is not listed on any tab; in the chart it is Expired', async ({ page }) => {
    const p = await madeUpPatient();
    const old = Date.now() - 120 * 24 * 3600_000;
    const visit = await pastVisit(p, old, old + 24 * 3600_000);
    const encounter = await orderEncounter(p, 120 * 24 * 60, visit.uuid);
    const o = await drugOrder(p, encounter.uuid, { drug: 'Acetaminophen 325 mg', dose: 1, duration: 7, quantity: 21, refills: 0, activatedAt: encounter.at });

    await findPatient(page, p, { tab: 'toDispense' });
    for (const k of TABS) await expect(tab(page, k), `${k} counts 0`).toHaveAttribute('data-count', '0');
    for (const k of TABS as Tab[]) {
      await showTab(page, k);
      await expect(rxRow(page, encounter.uuid)).toHaveCount(0);
      await expect(emptyLine(page, k)).toContainText(loosely(noMatch(p.family)));
    }
    await openChart(page, p, { logIn: false });
    const row = pd(page).locator(`table[data-pd-list="orders"] tr[data-pd-order-row][data-uuid="${o.uuid}"]`);
    await expectOrder(row, { status: 'expired', dispensed: 0, left: 2100 }, 'the old order');
    await expect(row).toHaveAttribute('data-prescribed-at', inZone(encounter.at));
  });
});
