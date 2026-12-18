// Amendment 3, scenarios 61 to 65, 70 and 71: saving under existing concepts. Each reads the
// backend afterwards by the settings' names (the site's settings file). Scenarios 66 to 69 are in
// file 11; 72 is a check of the test set-up (../set-up/).
// Planted faults 62 to 70 and 76 to 80 must turn these red.
import type { Page } from '@playwright/test';
import {
  alertItems,
  at,
  backend,
  cellAt,
  col,
  enter,
  field,
  get,
  labourEncounters,
  lc,
  liveObs,
  logIn,
  madeUpPatient,
  open,
  panel,
  post,
  red,
  settings,
  startRecord,
  test,
  expect,
  valueAt,
  type Woman,
} from './support.ts';
import { ALERT_CODES } from '../clinical/answers.mts';
import {
  CODED_ROWS,
  EXPECTED_ANSWERS,
  allLiveObs,
  answerId,
  cancelEntry,
  limitsOf,
  offeredCodes,
  womanWithRecord,
  type CodedKey,
} from './amendment-3.ts';

test.beforeEach(async ({ page }) => logIn(page));

const inTheList = (page: Page, row: number, time: string) =>
  alertItems(page).and(page.locator(`[data-row="${String(row)}"][data-time="${col(time)}"]`));

/** Each code recorded at its time is in the backend under its row with its own answer, and shown as itself. */
async function expectSavedAndShown(page: Page, w: Woman, key: CodedKey, byTime: [string, string][]): Promise<void> {
  const api = await backend();
  const s = await settings(api);
  const row = CODED_ROWS[key];
  const saved = await liveObs(api, w, key);
  expect(saved, `${key}: one observation for each code recorded`).toHaveLength(byTime.length);
  for (const o of saved) expect(answerId(o), `${key}: a coded observation, not text (${JSON.stringify(o.value)})`).toBeTruthy();
  const settingsOfRow = byTime.map(([, code]) => EXPECTED_ANSWERS[key][code]!);
  for (const name of settingsOfRow) expect(s.concepts[name], `the site sets concepts.${name}`).toBeTruthy();
  expect(new Set(settingsOfRow.map((n) => s.concepts[n])).size, `${key}: no two codes share an answer concept`).toBe(settingsOfRow.length);
  for (const [time, code] of byTime) {
    const then = saved.filter((o) => Date.parse(o.obsDatetime) === at(time));
    expect(then, `${key} ${code} at ${time}: one observation`).toHaveLength(1);
    expect(answerId(then[0]!), `${key} ${code} at ${time}: the answer of ${EXPECTED_ANSWERS[key][code]!}`).toBe(
      s.concepts[EXPECTED_ANSWERS[key][code]!],
    );
    const alert = ALERT_CODES[key].includes(code);
    await expect(valueAt(page, row, code, time), `${key} ${code} at ${time} is shown as ${code}`).toHaveCount(1);
    await expect(valueAt(page, row, code, time)).toHaveAttribute('data-alert', String(alert));
    await expect(inTheList(page, row, time), `${key} ${code} at ${time} ${alert ? 'is' : 'is not'} in the list of alerts`).toHaveCount(
      alert ? 1 : 0,
    );
  }
}

test.describe('61. A missing answer setting stops the record', () => {
  for (const missing of ['answerDeclined', 'disposition']) {
    test(`61. concepts.${missing} not set`, async ({ page }) => {
      const api = await backend();
      // A woman whose record was started on the full site, and one with none.
      const started = await madeUpPatient(api);
      await open(page, started, '08:00');
      await startRecord(page, { diagnosedAt: '06:00', dilatation: '5', parity: '1' });
      const fresh = await madeUpPatient(api);

      await page.route(/labour-care\.config\.json$/, async (route) => {
        const response = await route.fetch();
        const all = (await response.json()) as Record<string, { concepts: Record<string, string> }>;
        const mine = all['@o4-modules/labour-care'];
        if (mine) delete mine.concepts[missing];
        await route.fulfill({ response, json: all });
      });
      for (const w of [fresh, started]) {
        await open(page, w, '08:10');
        await expect(lc(page)).toHaveAttribute('data-state', 'settings-missing');
        const named = lc(page).locator(`[data-labour-care-missing-setting="concepts.${missing}"]`);
        await expect(named).toBeVisible();
        await expect(named).toContainText(missing);
        await expect(lc(page).locator('[data-labour-care-start]'), 'no record is offered').toHaveCount(0);
        await expect(lc(page).locator('[data-labour-care-record]'), 'nothing to record').toHaveCount(0);
        await expect(field(lc(page), 'dilatation')).toHaveCount(0);
        const all = await lc(page)
          .locator('[data-labour-care-missing-setting]')
          .evaluateAll((es) => es.map((e) => e.getAttribute('data-labour-care-missing-setting')));
        expect(all, `only concepts.${missing} is named (the site sets every other)`).toEqual([`concepts.${missing}`]);
      }
      // The scenario's site: every setting but this one. The site's own file sets it.
      expect((await settings(api)).concepts[missing], `the test site's own file sets concepts.${missing}`).toBeTruthy();
    });
  }
});

test('62. Supportive care is saved as coded answers', async ({ page }) => {
  const w = await womanWithRecord(page, '08:10');
  await enter(page, '08:00', { companion: 'Y', painRelief: 'N', oralFluid: 'D', posture: 'MO' });
  await panel(page).locator('[data-labour-care-save]').click();
  await expect(panel(page)).toBeHidden({ timeout: 30_000 });

  const api = await backend();
  const s = await settings(api);
  for (const [key, code, answer] of [
    ['companion', 'Y', 'answerYes'],
    ['painRelief', 'N', 'answerNo'],
    ['oralFluid', 'D', 'answerDeclined'],
    ['posture', 'MO', 'postureMobile'],
  ] as const) {
    const saved = await liveObs(api, w, key);
    expect(saved, `${key}: one observation`).toHaveLength(1);
    expect(answerId(saved[0]!), `${key} ${code} is saved as the answer of ${answer}, not as text`).toBe(s.concepts[answer]);
    await expect(valueAt(page, CODED_ROWS[key], code, '08:00'), `the grid shows ${code}`).toHaveCount(1);
    await expect(valueAt(page, CODED_ROWS[key], code, '08:00')).toHaveAttribute('data-alert', key === 'painRelief' ? 'true' : 'false');
  }
  const texts = (await allLiveObs(api, w)).filter((o) => typeof o.value === 'string' && ['Y', 'N', 'D', 'MO'].includes(o.value));
  expect(texts, 'no text observation holds a code').toHaveLength(0);
  await expect(valueAt(page, 2, 'N', '08:00')).toHaveCSS('color', red);
  await expect(inTheList(page, 2, '08:00'), 'the N is an alert, as before').toHaveCount(1);
});

/** Scenario 63: every code of each row, one entry after another (06:30, 07:00, ...). */
async function everyCode(page: Page, keys: CodedKey[]): Promise<void> {
  const w = await womanWithRecord(page, '09:40');
  const times = ['06:30', '07:00', '07:30', '08:00', '08:30', '09:00'];
  const codes = Object.fromEntries(keys.map((k) => [k, Object.keys(EXPECTED_ANSWERS[k])])) as Record<CodedKey, string[]>;
  for (const [i, time] of times.entries()) {
    const values = Object.fromEntries(keys.filter((k) => i < codes[k].length).map((k) => [k, codes[k][i]!]));
    if (Object.keys(values).length === 0) continue;
    const p = await enter(page, time, values);
    await p.locator('[data-labour-care-save]').click();
    await expect(p).toBeHidden({ timeout: 30_000 });
  }
  for (const k of keys) await expectSavedAndShown(page, w, k, codes[k].map((c, i) => [times[i]!, c]));
}

test('63. Every code comes back as itself: supportive care (rows 1 to 4)', async ({ page }) => {
  await everyCode(page, ['companion', 'painRelief', 'oralFluid', 'posture']);
});
test('63. Every code comes back as itself: the baby (rows 6 to 10)', async ({ page }) => {
  await everyCode(page, ['fhrDeceleration', 'amnioticFluid', 'fetalPosition', 'caput', 'moulding']);
});
test('63. Every code comes back as itself: urine (rows 15 and 16)', async ({ page }) => {
  await everyCode(page, ['urineProtein', 'urineAcetone']);
});

test('64. Urine as the dipstick shows it', async ({ page }) => {
  const w = await womanWithRecord(page, '10:10');
  const six = ['negative', 'trace', '+', '++', '+++', '++++'];
  const p = await enter(page, '08:00', {});
  for (const key of ['urineProtein', 'urineAcetone']) {
    expect((await offeredCodes(p, key)).sort(), `${key} offers exactly the six`).toEqual([...six].sort());
  }
  await cancelEntry(page, p);
  const entries: [string, string, string][] = [
    ['08:00', 'trace', 'trace'],
    ['09:00', '++', '+'],
    ['10:00', '++++', '+++'],
  ];
  for (const [time, protein, acetone] of entries) {
    const q = await enter(page, time, { urineProtein: protein, urineAcetone: acetone });
    await q.locator('[data-labour-care-save]').click();
    await expect(q).toBeHidden({ timeout: 30_000 });
  }
  const api = await backend();
  const s = await settings(api);
  const expected: Record<string, [string, string, boolean][]> = {
    urineProtein: [['08:00', 'urineTrace', false], ['09:00', 'gradeTwoPlus', true], ['10:00', 'gradeFourPlus', true]],
    urineAcetone: [['08:00', 'urineTrace', false], ['09:00', 'gradeOnePlus', false], ['10:00', 'gradeThreePlus', true]],
  };
  for (const [key, want] of Object.entries(expected)) {
    const saved = await liveObs(api, w, key);
    expect(saved, key).toHaveLength(3);
    for (const [time, answer, alert] of want) {
      const o = saved.find((x) => Date.parse(x.obsDatetime) === at(time));
      expect(o, `${key} at ${time}`).toBeTruthy();
      expect(answerId(o!), `${key} at ${time}: the answer of ${answer}`).toBe(s.concepts[answer]);
      const row = CODED_ROWS[key as CodedKey];
      const code = entries.find(([t]) => t === time)![key === 'urineProtein' ? 1 : 2];
      await expect(valueAt(page, row, code, time), `${key} ${code} at ${time} shown`).toHaveCount(1);
      await expect(valueAt(page, row, code, time)).toHaveAttribute('data-alert', String(alert));
      await expect(inTheList(page, row, time)).toHaveCount(alert ? 1 : 0);
    }
  }
  const printedAt = (row: number) => lc(page).locator(`tr[data-labour-care-row="${String(row)}"] td[data-labour-care-alert-column]`);
  await expect(printedAt(15)).toHaveText('P++');
  await expect(printedAt(16)).toHaveText('A++');
});

test('65. Descent is saved as a number', async ({ page }) => {
  const w = await womanWithRecord(page, '10:10');
  for (const [time, code] of [['08:00', '3/5'], ['09:00', '0/5'], ['10:00', '5/5']] as const) {
    const p = await enter(page, time, { descent: code });
    await p.locator('[data-labour-care-save]').click();
    await expect(p).toBeHidden({ timeout: 30_000 });
  }
  const api = await backend();
  const saved = await liveObs(api, w, 'descent');
  const byTime = (time: string) => saved.find((o) => Date.parse(o.obsDatetime) === at(time));
  for (const [time, n, code] of [['08:00', 3, '3/5'], ['09:00', 0, '0/5'], ['10:00', 5, '5/5']] as const) {
    expect(typeof byTime(time)?.value, `descent at ${time} is a number, not text`).toBe('number');
    expect(byTime(time)?.value, `descent ${code} is saved as ${String(n)}`).toBe(n);
    await expect(valueAt(page, 20, code, time), `the grid shows ${code}`).toHaveCount(1);
    await expect(valueAt(page, 20, code, time)).toHaveAttribute('data-alert', 'false');
  }
  expect(saved, 'three, and no text').toHaveLength(3);
});

test.describe('70. A number the dictionary does not accept', () => {
  test('70. is refused with the reason, and no other', async ({ page }) => {
    const api = await backend();
    const fhr = await limitsOf(api, 'baselineFhr');
    const pulse = await limitsOf(api, 'pulse');
    expect([fhr.low, fhr.high], "the test backend's fetal heart rate accepts 40 to 250").toEqual([40, 250]);
    expect(pulse.high, "the test backend's pulse accepts up to 230").toBe(230);
    const w = await womanWithRecord(page, '09:10');
    const saves = (await allLiveObs(api, w)).length;

    const p = await enter(page, '08:00', { baselineFhr: '35' });
    const error = p.locator('[data-labour-care-field-error="baselineFhr"]');
    await expect(error, '35 is refused as it is typed').toBeVisible();
    await expect(error).toHaveAttribute('data-reason', 'dictionary');
    await expect(error).toHaveAttribute('data-low', String(fhr.low));
    await expect(error).toHaveAttribute('data-high', String(fhr.high));
    await expect(error).toContainText('40');
    await expect(error).toContainText('250');
    await p.locator('[data-labour-care-save]').click().catch(() => undefined);
    await expect(p, 'the form stays').toBeVisible();
    await page.waitForTimeout(1_000);
    expect((await allLiveObs(api, w)).length, '"Save" saved nothing').toBe(saves);

    await field(p, 'baselineFhr').fill('40');
    await expect(error, '40 is accepted').toHaveCount(0);
    await p.locator('[data-labour-care-save]').click();
    await expect(p).toBeHidden({ timeout: 30_000 });
    await expect(valueAt(page, 5, '40', '08:00')).toHaveAttribute('data-alert', 'true');

    const q = await enter(page, '08:30', { baselineFhr: '250' });
    await expect(q.locator('[data-labour-care-field-error="baselineFhr"]'), '250 is accepted').toHaveCount(0);
    await q.locator('[data-labour-care-save]').click();
    await expect(q).toBeHidden({ timeout: 30_000 });
    await expect(valueAt(page, 5, '250', '08:30')).toHaveAttribute('data-alert', 'true');
    expect((await liveObs(api, w, 'baselineFhr')).map((o) => o.value).sort(), 'both saved').toEqual([250, 40]);

    const r = await enter(page, '09:00', { pulse: '240' });
    const pulseError = r.locator('[data-labour-care-field-error="pulse"]');
    await expect(pulseError, 'pulse 240 is refused as it is typed').toBeVisible();
    await expect(pulseError).toHaveAttribute('data-reason', 'dictionary');
    await expect(pulseError).toHaveAttribute('data-high', '230');
    await expect(pulseError).toContainText('230');
    await r.locator('[data-labour-care-save]').click().catch(() => undefined);
    await expect(r).toBeVisible();
    await cancelEntry(page, r);
    expect(await liveObs(api, w, 'pulse'), 'no pulse saved').toHaveLength(0);
  });

  test('70. the reason follows a limit changed in the backend, without a new build', async ({ page }) => {
    const api = await backend();
    const fhr = await limitsOf(api, 'baselineFhr');
    expect(fhr.high).toBe(250);
    await womanWithRecord(page, '09:10');
    const typed = async (value: string) => {
      const p = await enter(page, '08:00', { baselineFhr: value });
      return { p, error: p.locator('[data-labour-care-field-error="baselineFhr"]') };
    };
    let { p, error } = await typed('220');
    await expect(error, '220 is inside 40 to 250').toHaveCount(0);
    await cancelEntry(page, p);
    try {
      await post(api, `concept/${fhr.uuid}`, { hiAbsolute: 200 });
      expect((await limitsOf(api, 'baselineFhr')).high, 'the backend now accepts up to 200').toBe(200);
      ({ p, error } = await typed('220'));
      await expect(error, 'the form opened again follows the new limit').toBeVisible();
      await expect(error).toHaveAttribute('data-reason', 'dictionary');
      await expect(error).toHaveAttribute('data-high', '200');
      await expect(error).toContainText('200');
      await cancelEntry(page, p);
    } finally {
      await post(api, `concept/${fhr.uuid}`, { hiAbsolute: fhr.high });
    }
    expect((await limitsOf(api, 'baselineFhr')).high, 'put back').toBe(250);
    ({ p, error } = await typed('220'));
    await expect(error, 'and follows it back').toHaveCount(0);
    await cancelEntry(page, p);
  });
});

test('71. An answer that is not one of the row\'s values is shown, not guessed', async ({ page }) => {
  const w = await womanWithRecord(page, '11:30');
  for (const [time, code] of [['08:00', '++'], ['09:00', '+']] as const) {
    const p = await enter(page, time, { urineProtein: code });
    await p.locator('[data-labour-care-save]').click();
    await expect(p).toBeHidden({ timeout: 30_000 });
  }
  const api = await backend();
  const s = await settings(api);
  // The dictionary's "Positive", from the urine protein concept's own answers (CIEL 1875's seventh).
  const question = await get<{ answers: { uuid: string; display: string }[] }>(
    api,
    `concept/${s.concepts['urineProtein']!}?v=full`,
  );
  const positive = question.answers.find((a) => /^positive$/i.test(a.display.trim()));
  expect(positive, 'the urine protein concept has the answer "Positive"').toBeTruthy();
  const encounter = (await labourEncounters(api, w))[0]!;
  await post(api, 'obs', {
    person: w.uuid,
    encounter: encounter.uuid,
    concept: s.concepts['urineProtein'],
    value: positive!.uuid,
    obsDatetime: new Date(at('11:00')).toISOString(),
  });

  await open(page, w, '11:30');
  const unknown = cellAt(page, 15, '11:00').locator('span[data-labour-care-value][data-unknown="true"]');
  await expect(unknown, 'shown in its cell').toHaveCount(1);
  await expect(unknown).toHaveAttribute('data-value', positive!.display);
  await expect(unknown).toContainText(positive!.display);
  await expect(unknown, 'not an alert').toHaveAttribute('data-alert', 'false');
  await expect(unknown).not.toHaveCSS('color', red);
  const asCode = await unknown.getAttribute('data-labour-care-value');
  expect(['negative', 'trace', '+', '++', '+++', '++++'], 'not shown as one of the Guide\'s codes').not.toContain(asCode);
  await expect(cellAt(page, 15, '11:00').locator('[data-labour-care-value]'), 'nothing else in that cell').toHaveCount(1);
  await expect(inTheList(page, 15, '11:00'), 'not in the list of alerts').toHaveCount(0);
  await expect(alertItems(page).and(page.locator('[data-row="15"]')), "the row's alerts are as they were").toHaveCount(1);
  await expect(valueAt(page, 15, '++', '08:00')).toHaveAttribute('data-alert', 'true');
  await expect(inTheList(page, 15, '08:00')).toHaveCount(1);
  await expect(valueAt(page, 15, '+', '09:00')).toHaveAttribute('data-alert', 'false');
});
