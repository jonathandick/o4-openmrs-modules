// Scenario 16: the two tabs keep their own state, and a reload starts afresh. Makes one made-up
// patient (as the admin) and voids it afterwards. The browser's clock is fixed to the real time.
import {
  audit,
  backend,
  choosePatient,
  chooseUser,
  expect,
  expectIds,
  expectNoFilter,
  filter,
  madeUpPatient,
  open,
  openTab,
  patientBox,
  patientChosen,
  rows,
  settled,
  tab,
  test,
  voidMadeUp,
} from './support.ts';

test.afterEach(async () => voidMadeUp());

test('16. The two tabs keep their own state; a reload starts on All activity with no filter', async ({ page }) => {
  const admin = await backend();
  const p = await madeUpPatient(admin);
  await admin.dispose();

  await open(page, new Date());
  const clinician = await chooseUser(page, 'Clinician Mock C');
  await expect(rows(page)).toHaveCount(6);

  await openTab(page, 'patient');
  await openTab(page, 'all');
  await expect(filter(page, 'user'), 'Clinician Mock C still chosen').toHaveValue(clinician);
  await expect(rows(page)).toHaveCount(6);

  await choosePatient(page, p);
  await expect(patientChosen(page)).toHaveAttribute('data-patient', p.uuid);
  await openTab(page, 'all');
  await expect(filter(page, 'user')).toHaveValue(clinician);
  await openTab(page, 'patient');
  await expect(patientChosen(page), 'the patient still chosen').toHaveAttribute('data-patient', p.uuid);
  await expect(patientBox(page)).toHaveAttribute('data-state', 'ready');

  await page.reload();
  await settled(page);
  await expect(tab(page, 'all')).toHaveAttribute('aria-selected', 'true');
  await expect(audit(page)).toHaveAttribute('data-tab', 'all');
  await expectNoFilter(page, 'all');
  await expect(rows(page)).toHaveCount(18);
  await openTab(page, 'patient');
  await expect(patientBox(page), 'no patient chosen after a reload').toHaveAttribute('data-state', 'search');
  await expect(patientChosen(page)).toHaveCount(0);
  // Spec item 7: with no patient chosen the patient tab has no filters yet.
  await expect(filter(page, 'user')).toHaveCount(0);
});

test('16. Each tab\'s own filters: a user chosen on All activity is not chosen on the patient tab', async ({ page }) => {
  const admin = await backend();
  const p = await madeUpPatient(admin);
  await admin.dispose();

  await open(page, new Date());
  await chooseUser(page, 'Clinician Mock C');
  await choosePatient(page, p);
  await expect(filter(page, 'user')).toHaveValue('');
  await expect(filter(page, 'patient'), 'only the shown tab\'s filters are in the page').toHaveCount(0);
  await expectIds(page, [`patient:${p.uuid}:created`]);
});
