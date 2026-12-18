// Scenarios 7 to 10: the summary read with its dates, and how each viral load is read (rules V1).
import { addObs, backend, cielConcept, enrol, expect, field, grouped, hc, logIn, madeUpPatient, notice, open, qualitativeAnswer, settings, shown, test } from './support.ts';

test.beforeEach(async ({ page }) => logIn(page));

test('7. The summary is read with its dates', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await addObs(api, p, 'hivDiagnosisDate', '2024-02-20', '2024-02-20');
  await addObs(api, p, 'artStartDate', '2024-03-12', '2024-03-12');
  const stage2 = await cielConcept(api, 1205); // "WHO stage 2 adult", added by the test set-up
  await addObs(api, p, 'whoStage', stage2.uuid, '2024-03-12');
  await addObs(api, p, 'cd4Count', 380, '2025-03-01');
  await addObs(api, p, 'cd4Count', 540, '2025-09-03');
  await open(page, p);

  const s = hc(page);
  await expect(field(s, 'diagnosisDate')).toHaveAttribute('data-value', '2024-02-20');
  await expect(field(s, 'diagnosisDate')).toContainText(shown('2024-02-20'));
  await expect(field(s, 'artStartDate')).toHaveAttribute('data-value', '2024-03-12');
  await expect(field(s, 'artStartDate')).toContainText(shown('2024-03-12'));
  await expect(field(s, 'whoStage')).toHaveAttribute('data-value', stage2.display);
  await expect(field(s, 'whoStage')).toHaveAttribute('data-date', '2024-03-12');
  await expect(field(s, 'whoStage')).toContainText(stage2.display);
  await expect(field(s, 'whoStage')).toContainText(shown('2024-03-12'));
  await expect(field(s, 'cd4')).toHaveAttribute('data-value', '540');
  await expect(field(s, 'cd4')).toHaveAttribute('data-date', '2025-09-03');
  await expect(field(s, 'cd4')).toContainText(shown('2025-09-03'));
  const cd4 = (await (await api.get(`concept/${settings().concepts['cd4Count']!}?v=full`)).json()) as {
    units?: string;
  };
  if (cd4.units) await expect(field(s, 'cd4'), 'CD4 with the concept\'s units').toContainText(cd4.units);
  await expect(field(s, 'cd4')).not.toContainText('380');
});

test('8. Suppressed, and the boundary', async ({ page }) => {
  const api = await backend();
  const at1000 = await madeUpPatient(api);
  await addObs(api, at1000, 'viralLoad', 5000, '2026-05-02');
  await addObs(api, at1000, 'viralLoad', 1000, '2026-11-02');
  await open(page, at1000);
  await expect(field(hc(page), 'viralLoad')).toHaveAttribute('data-value', '1000');
  await expect(field(hc(page), 'viralLoad')).toHaveAttribute('data-reading', 'suppressed');
  await expect(field(hc(page), 'viralLoad')).toContainText('Suppressed');
  await expect(notice(page, 'notSuppressed')).toHaveCount(0);

  const at1001 = await madeUpPatient(api);
  await addObs(api, at1001, 'viralLoad', 1001, '2026-11-02');
  await open(page, at1001);
  await expect(field(hc(page), 'viralLoad')).toHaveAttribute('data-reading', 'notSuppressed');
  await expect(field(hc(page), 'viralLoad')).toContainText('Not suppressed');
  await expect(notice(page, 'notSuppressed')).toBeVisible();
  await expect(notice(page, 'notSuppressed')).toContainText(grouped(1001));
  await expect(notice(page, 'notSuppressed')).toContainText(shown('2026-11-02'));
});

test('9. Undetectable', async ({ page }) => {
  const api = await backend();
  for (const name of ['Not detected', 'Beyond detectable limit']) {
    const p = await madeUpPatient(api);
    await addObs(api, p, 'viralLoad', 400, '2026-05-02');
    await addObs(api, p, 'viralLoadQualitative', (await qualitativeAnswer(api, name)).uuid, '2026-11-02');
    await open(page, p);
    await expect(field(hc(page), 'viralLoad'), name).toHaveAttribute('data-reading', 'undetectable');
    await expect(field(hc(page), 'viralLoad')).toContainText('Undetectable');
  }
  const zero = await madeUpPatient(api);
  await addObs(api, zero, 'viralLoad', 0, '2026-11-02');
  await open(page, zero);
  await expect(field(hc(page), 'viralLoad'), 'a number is never read as undetectable').toHaveAttribute('data-reading', 'suppressed');
  await expect(field(hc(page), 'viralLoad')).toHaveAttribute('data-value', '0');
});

test('10. A coded result with no reading', async ({ page }) => {
  const api = await backend();
  const p = await madeUpPatient(api);
  await enrol(api, p, '2025-06-01');
  await addObs(api, p, 'artStartDate', '2025-06-01', '2025-06-01');
  await addObs(api, p, 'viralLoad', 400, '2025-12-01');
  const poor = await qualitativeAnswer(api, 'Poor sample quality');
  await addObs(api, p, 'viralLoadQualitative', poor.uuid, '2026-06-01');
  await open(page, p);

  const vl = field(hc(page), 'viralLoad');
  await expect(vl).toHaveAttribute('data-value', poor.display);
  await expect(vl).toHaveAttribute('data-reading', 'unread');
  await expect(vl).toContainText(poor.display);
  for (const words of ['Undetectable', 'Not suppressed']) await expect(vl).not.toContainText(words);
  await expect(vl).not.toContainText(/\bSuppressed\b/);
  // The latest read result (6 months on ART) decides: due 12 months after ART start (V2b). Had the
  // unread one counted, it would be 1 Jun 2027 (V2c).
  await expect(field(hc(page), 'viralLoadDue')).toHaveAttribute('data-value', '2026-06-01');
  await expect(notice(page, 'notSuppressed')).toHaveCount(0);
  await expect(hc(page).locator('[data-hiv-care-notice]').filter({ hasText: poor.display })).toHaveCount(0);
});
