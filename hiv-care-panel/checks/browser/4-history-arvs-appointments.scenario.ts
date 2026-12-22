// Scenarios 16 to 18: the viral load history, current ARVs and the next appointment.
import {
  addObs,
  backend,
  bookAppointment,
  cancelAppointment,
  cielConcept,
  discontinueOrder,
  drugOrder,
  encounter,
  expect,
  field,
  hc,
  logIn,
  madeUpPatient,
  open,
  qualitativeAnswer,
  shown,
  test,
} from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));

test('16. The history', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const notDetected = await qualitativeAnswer(api, 'Not detected');
  const beyond = await qualitativeAnswer(api, 'Beyond detectable limit');
  const detected = await qualitativeAnswer(api, 'Detected');
  // Seven results, oldest first, numeric and coded.
  const seven: [string, number | { uuid: string; display: string }, string][] = [
    ['2024-01-10', 300, 'suppressed'],
    ['2024-07-10', notDetected, 'undetectable'],
    ['2025-01-10', 500, 'suppressed'],
    ['2025-07-10', 1500, 'notSuppressed'],
    ['2026-01-10', beyond, 'undetectable'],
    ['2026-07-10', 800, 'suppressed'],
    ['2026-11-10', detected, 'unread'],
  ];
  for (const [date, value] of seven) {
    if (typeof value === 'number') await addObs(api, p, 'viralLoad', value, date);
    else await addObs(api, p, 'viralLoadQualitative', value.uuid, date);
  }
  await open(page, p);

  const rows = hc(page).locator('table[data-hiv-care-vl-history] tr[data-hiv-care-vl-row]');
  await expect(rows).toHaveCount(5);
  const newestFive = seven.slice(2).reverse();
  for (const [i, [date, value, reading]] of newestFive.entries()) {
    const row = rows.nth(i);
    await expect(row, `row ${String(i + 1)}`).toHaveAttribute('data-date', `${date}T09:00`);
    await expect(row).toHaveAttribute('data-value', typeof value === 'number' ? String(value) : value.display);
    await expect(row).toHaveAttribute('data-reading', reading);
    await expect(row).toContainText(shown(date));
  }
  await expect(hc(page).locator('[data-hiv-care-vl-count]')).toHaveAttribute('data-value', '7');
  await expect(hc(page).locator('[data-hiv-care-vl-count]')).toContainText('7');
  // What the screen says of the rules it reads with: not verified.
  await expect(hc(page)).toContainText('Thresholds: WHO 2021 and 2023, not verified by the project owner.');

  // A numeric and a coded result at the same time: the numeric one is "Latest"; both are in the table.
  const same = await madeUpPatient(api);
  await addObs(api, same, 'viralLoadQualitative', detected.uuid, '2026-11-10');
  await addObs(api, same, 'viralLoad', 200, '2026-11-10');
  await open(page, same);
  await expect(field(hc(page), 'viralLoad')).toHaveAttribute('data-value', '200');
  await expect(field(hc(page), 'viralLoad')).toHaveAttribute('data-date', '2026-11-10');
  const both = hc(page).locator('tr[data-hiv-care-vl-row][data-date="2026-11-10T09:00"]');
  await expect(both).toHaveCount(2);
  await expect(both.and(hc(page).locator('[data-value="200"]'))).toHaveCount(1);
  await expect(both.and(hc(page).locator(`[data-value="${detected.display}"]`))).toHaveCount(1);
});

test('17. Current ARVs', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const lamivudineTenofovir = await cielConcept(api, 161364);
  const dolutegravir = await cielConcept(api, 165085);
  const aspirin = await cielConcept(api, 71617);
  const efavirenz = await cielConcept(api, 75523);
  const enc = await encounter(api, p, '2026-01-05');
  await drugOrder(api, p, enc, lamivudineTenofovir.uuid, '2026-01-05');
  await drugOrder(api, p, enc, dolutegravir.uuid, '2026-01-05');
  await drugOrder(api, p, enc, dolutegravir.uuid, '2026-12-18', true);
  await drugOrder(api, p, enc, aspirin.uuid, '2026-01-05');
  const efv = await drugOrder(api, p, enc, efavirenz.uuid, '2026-01-05');
  await discontinueOrder(api, p, enc, efv, efavirenz.uuid, '2026-06-01');
  await open(page, p);

  const lines = field(hc(page), 'regimen').locator('[data-hiv-care-arv]');
  await expect(lines).toHaveCount(2);
  for (const drug of [lamivudineTenofovir, dolutegravir]) {
    const line = lines.and(hc(page).locator(`[data-concept="${drug.uuid}"]`));
    await expect(line, drug.display).toHaveCount(1);
    await expect(line).toHaveAttribute('data-since', '2026-01-05');
    await expect(line).toContainText(shown('2026-01-05'));
  }
  for (const drug of [aspirin, efavirenz]) {
    await expect(lines.and(hc(page).locator(`[data-concept="${drug.uuid}"]`)), `${drug.display} is not listed`).toHaveCount(0);
  }
});

test('18. Next appointment', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  const booked = await bookAppointment(api, p, '2027-01-15');
  await addObs(api, p, 'returnVisitDate', '2027-02-03', '2026-12-17');
  await open(page, p);
  const next = field(hc(page), 'nextAppointment');
  await expect(next).toHaveAttribute('data-source', 'appointment');
  await expect(next).toContainText(shown('2027-01-15'));
  await expect(next).toContainText(booked.service);

  await cancelAppointment(api, booked);
  await open(page, p);
  await expect(next).toHaveAttribute('data-source', 'returnVisitDate');
  await expect(next).toContainText(shown('2027-02-03'));
  await expect(next).toContainText(/return visit/i);

  // A return visit date in the past is not shown.
  const past = await madeUpPatient(api);
  await addObs(api, past, 'returnVisitDate', '2026-12-01', '2026-11-01');
  await open(page, past);
  await expect(field(hc(page), 'nextAppointment')).toHaveAttribute('data-empty', 'true');
  await expect(field(hc(page), 'nextAppointment')).toContainText('None booked');
});
