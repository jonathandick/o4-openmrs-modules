// Amendment 2, part 2: "Record observations" opens in the chart's side panel (rules P1 to P10),
// scenarios 50 to 60. Each scenario makes its own made-up women.
//
// The form is `[data-labour-care-panel]`, inside O3's side panel and not inside `[data-labour-care]`.
// The panel's ✕ and the warning are O3's; the checks find them by what O3 shows (`panelClose`,
// `discardWarning`, `keepEditing`, `discardChanges` in support.ts). Moving around the chart is done
// inside the app, through O3's left menu, its logo link and its patient search, never by loading an
// address afresh, which would reload the browser page and lose the form whatever the module does.
import {
  at,
  backend,
  chartPage,
  col,
  discardChanges,
  discardWarning,
  endRecord,
  expectSamePage,
  field,
  homeLink,
  identifierOf,
  keepEditing,
  labourEncounters,
  lc,
  leftMenu,
  liveObs,
  logIn,
  madeUpMidwife,
  madeUpPatient,
  markPage,
  menuSettled,
  open,
  openEntry,
  panel,
  panelClose,
  record,
  sameTime,
  searchResult,
  settings,
  startRecord,
  test,
  expect,
  timezoneId,
  type,
  values,
  stopWatch,
  disarm,
  visibleText,
  watchMix,
  type Marks,
  type Woman,
} from './support.ts';
import { devices, type Locator, type Page } from '@playwright/test';

let w: Woman;
test.beforeEach(async ({ page }) => {
  await logIn(page);
  w = await madeUpPatient(await backend());
});

async function started(page: Page, now: string, who: Woman = w, diagnosedAt = '06:00', parity = '1'): Promise<void> {
  await open(page, who, now);
  await startRecord(page, { diagnosedAt, dilatation: '5', parity });
}

const fhr = (p: Locator): Locator => field(p, 'baselineFhr');
const chartAddress = (who: Woman): RegExp => new RegExp(`/patient/${who.uuid}/chart`);

/** The labour care observations saved for her beyond the start: every one, by concept and value. */
async function entries(who: Woman): Promise<[string, number][]> {
  const api = await backend();
  const s = await settings(api);
  const byUuid = Object.fromEntries(Object.entries(s.concepts).map(([k, v]) => [v, k]));
  return (await labourEncounters(api, who))
    .filter((e) => !e.obs.some((o) => o.concept.uuid === s.concepts['activeLabourDiagnosed']))
    .flatMap((e) => e.obs)
    .filter((o) => !o.voided)
    .map((o): [string, number] => [byUuid[o.concept.uuid] ?? o.concept.uuid, Number(o.value)])
    .sort();
}

/** Every field of the form is empty, but the time of observation. */
async function expectEmpty(p: Locator): Promise<void> {
  const typed = await p
    .locator('input:not([type=hidden]):not([type=radio]):not([type=checkbox]), textarea, select')
    .evaluateAll((els) =>
      els
        .filter((e) => e.getAttribute('data-labour-care-field') !== 'observedAt' && !e.closest('[data-labour-care-field="observedAt"]'))
        .map((e) => [e.getAttribute('data-labour-care-field') ?? e.getAttribute('name') ?? e.tagName, (e as HTMLInputElement).value])
        .filter(([, v]) => v !== ''),
    );
  expect(typed, 'no field holds a value').toEqual([]);
  await expect(p.locator('input[type=radio]:checked, input[type=checkbox]:checked'), 'no choice is made').toHaveCount(0);
}

/** The element at the centre of `target` is `target` or inside it: nothing covers it. */
async function expectUncovered(page: Page, target: Locator, what: string): Promise<void> {
  await expect(target, `${what} is in view`).toBeInViewport();
  const covered = await target.evaluate((e) => {
    const r = e.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return top === null || !(e === top || e.contains(top)) ? (top?.outerHTML.slice(0, 160) ?? 'nothing') : null;
  });
  expect(covered, `${what} is not covered`).toBeNull();
}

test('50. It opens in the side panel', async ({ page }) => {
  await started(page, '07:10');
  const p = await openEntry(page);
  await expect(lc(page).locator('[data-labour-care-panel]'), 'the form is not inside the record').toHaveCount(0);
  await expect(panelClose(page), 'the form is in O3\'s side panel, with its ✕').toBeVisible();
  await expectEmpty(p);
  await expect(field(p, 'observedAt'), 'its time of observation is now').toHaveValue(col('07:10'));
  // The record beside it, not covered.
  await expectUncovered(page, lc(page).locator('[data-labour-care-header]'), 'the record\'s header');
  await expectUncovered(page, lc(page).locator('[data-labour-care-record]'), '"Record observations"');
  const headings = lc(page).locator('table[data-labour-care-grid] th[data-labour-care-column]');
  await expectUncovered(page, headings.nth(0), 'the grid\'s first column');
  await expectUncovered(page, headings.nth(1), 'the grid\'s second column');
});

test('51. It stays while she moves around the chart', async ({ page }) => {
  await started(page, '07:10');
  await markPage(page);
  const p = await openEntry(page);
  await type(p, { baselineFhr: '140', contractionsPer10Min: '4' });

  await chartPage(page, 'Vitals & Biometrics');
  await expect(panel(page)).toBeVisible();
  await expect(fhr(panel(page))).toHaveValue('140');
  await expect(field(panel(page), 'contractionsPer10Min')).toHaveValue('4');

  await chartPage(page, 'Labour care');
  await expect(lc(page)).toHaveAttribute('data-state', 'record', { timeout: 30_000 });
  await expect(panel(page)).toBeVisible();
  await expect(fhr(panel(page))).toHaveValue('140');
  await expect(field(panel(page), 'contractionsPer10Min')).toHaveValue('4');

  await panel(page).locator('[data-labour-care-save]').click();
  await expect(panel(page)).toBeHidden({ timeout: 30_000 });
  expect(await entries(w), 'exactly two new observations').toEqual([['baselineFhr', 140], ['contractionsPer10Min', 4]]);
  await expect(values(page, 5, col('07:00'))).toHaveAttribute('data-labour-care-value', '140');
  await expect(values(page, 17, col('07:00'))).toHaveAttribute('data-labour-care-value', '4');
  await expectSamePage(page);
});

test('52. Saved from another page', async ({ page }) => {
  await started(page, '07:10');
  await markPage(page);
  const p = await openEntry(page);
  await type(p, { baselineFhr: '140' });
  await chartPage(page, 'Vitals & Biometrics');
  await panel(page).locator('[data-labour-care-save]').click();
  await expect(panel(page)).toBeHidden({ timeout: 30_000 });
  expect(await entries(w)).toEqual([['baselineFhr', 140]]);

  await chartPage(page, 'Labour care');
  await expect(lc(page)).toHaveAttribute('data-state', 'record', { timeout: 30_000 });
  await expect(values(page, 5, col('07:00')), 'the grid shows 140 without a reload').toHaveAttribute('data-labour-care-value', '140');
  await expectSamePage(page);
});

test('53. Cancel asks only when there is something to lose', async ({ page }) => {
  await started(page, '07:10');
  // Untouched: closes at once.
  let p = await openEntry(page);
  await p.locator('[data-labour-care-cancel]').click();
  await expect(panel(page)).toBeHidden();
  await expect(discardWarning(page), 'no warning for an untouched form').toHaveCount(0);

  // Touched: "Cancel" asks; "Keep editing" keeps it as it was.
  p = await openEntry(page);
  await type(p, { baselineFhr: '140' });
  await p.locator('[data-labour-care-cancel]').click();
  await expect(discardWarning(page)).toBeVisible();
  await expect(discardWarning(page), 'the warning names the form').toContainText('Record observations');
  await keepEditing(page).click();
  await expect(discardWarning(page)).toHaveCount(0);
  await expect(panel(page)).toBeVisible();
  await expect(fhr(panel(page))).toHaveValue('140');

  // The panel's ✕ asks again; "Discard changes" closes it.
  await panelClose(page).click();
  await expect(discardWarning(page)).toBeVisible();
  await discardChanges(page).click();
  await expect(discardWarning(page)).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
  expect(await entries(w), 'nothing new in the backend').toEqual([]);
});

test('54. Leaving her chart asks first', async ({ page }) => {
  await started(page, '07:10');
  const p = await openEntry(page);
  await type(p, { baselineFhr: '140' });

  await homeLink(page).click();
  await expect(discardWarning(page)).toBeVisible();
  await keepEditing(page).click();
  await expect(discardWarning(page)).toHaveCount(0);
  await expect(page, 'she is on the woman\'s chart').toHaveURL(chartAddress(w));
  await expect(panel(page)).toBeVisible();
  await expect(fhr(panel(page))).toHaveValue('140');

  await homeLink(page).click();
  await expect(discardWarning(page)).toBeVisible();
  await discardChanges(page).click();
  await expect(page).toHaveURL(/\/home(\/|$)/);
  await expect(discardWarning(page)).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
  expect(await entries(w), 'nothing new in the backend').toEqual([]);
});

// Scenario 55, as reworded and approved on 18 Dec 2026: never beside another patient. O3 changes the
// address to the second woman's before it asks, so the address is not what is judged. What is: from
// the move (her click on the second woman in O3's search) until she has answered and the chart she
// is on has settled, no frame the browser draws holds anything of both women at once (`watchMix` in
// support.ts: name, identifier, record; the first woman's form or a field holding 140). And, at the
// moments the scenario names: while the warning shows, the first woman's name and form are on
// screen and nothing of the second; after "Discard changes", the second woman's name, no entry form,
// nothing of the first.
async function twoWomen(page: Page): Promise<{ second: Woman; first: Marks & { typed: string }; other: Marks }> {
  const api = await backend();
  const second = await madeUpPatient(api);
  await started(page, '07:20', second, '07:00', '2');
  await started(page, '07:20');
  await type(await openEntry(page), { baselineFhr: '140' });
  const family = (x: Woman): string => (x.name ?? '').split(' ').pop() ?? '';
  return {
    second,
    first: { family: family(w), identifier: await identifierOf(api, w), diagnosed: col('06:00'), typed: '140' },
    other: { family: family(second), identifier: await identifierOf(api, second), diagnosed: col('07:00') },
  };
}

/** While the warning shows: the first woman's name and her form holding 140, nothing of the second. */
async function expectFirstOnly(page: Page, first: Marks, other: Marks): Promise<void> {
  await expect(discardWarning(page)).toBeVisible();
  const text = await visibleText(page);
  expect(text.includes(first.family), 'while the warning shows, the first woman\'s name is on screen').toBe(true);
  await expect(panel(page), 'and her form').toBeVisible();
  await expect(fhr(panel(page)), 'holding 140').toHaveValue('140');
  expect(text.includes(other.family), 'not the second woman\'s name').toBe(false);
  expect(text.includes(other.identifier), 'not her identifier').toBe(false);
}

test('55. Never beside another patient', async ({ page }) => {
  const { second, first, other } = await twoWomen(page);
  await watchMix(page, second, first, other);

  // She goes to the second woman's chart; "Keep editing".
  await (await searchResult(page, second)).click();
  await expectFirstOnly(page, first, other);
  await keepEditing(page).click();
  await expect(discardWarning(page)).toHaveCount(0);
  await expect(page, 'she is on the first woman\'s chart').toHaveURL(chartAddress(w));
  await expect(panel(page)).toBeVisible();
  await expect(fhr(panel(page)), 'the form holds 140').toHaveValue('140');
  await page.waitForTimeout(2_000);
  await disarm(page);

  // She goes again; "Discard changes".
  await (await searchResult(page, second)).click();
  await expectFirstOnly(page, first, other);
  await discardChanges(page).click();
  await expect(discardWarning(page)).toHaveCount(0);
  await expect(page, 'she goes where she was going').toHaveURL(chartAddress(second));
  await menuSettled(page, second);
  const watched = await stopWatch(page);
  expect.soft(watched.lines, `nothing of the two women on screen at once (${String(watched.frames)} frames looked at)`).toEqual([]);
  expect(watched.frames, 'the watch looked').toBeGreaterThan(0);
  const text = await visibleText(page);
  expect(text.includes(other.family), 'the screen holds the second woman\'s name').toBe(true);
  await expect(panel(page), 'no entry form').toHaveCount(0);
  expect(text.includes(first.family), 'nothing of the first woman: not her name').toBe(false);
  expect(text.includes(first.identifier), 'not her identifier').toBe(false);

  // The second woman's own form is untouched.
  await chartPage(page, 'Labour care');
  await expect(lc(page)).toHaveAttribute('data-state', 'record', { timeout: 30_000 });
  await expect(lc(page).locator('[data-labour-care-header-item="diagnosedAt"]')).toHaveAttribute('data-value', col('07:00'));
  const q = await openEntry(page);
  await expectEmpty(q);
  await q.locator('[data-labour-care-cancel]').click();
  await expect(panel(page)).toBeHidden();
  await expect(discardWarning(page)).toHaveCount(0);

  expect(await entries(w), 'nothing saved for the first woman').toEqual([]);
  expect(await entries(second), 'nothing saved for the second woman').toEqual([]);
});

/**
 * Tries to press the entry form's "Save" while the warning shows, by every means a user has, and
 * says what each did. The keyboard: Tab, up to 40 times, through whatever it reaches; on the
 * form's "Save", Enter; in one of the form's fields, Enter (a form's own submit). Nothing in the
 * warning is pressed. Then the pointer: a click where "Save" is drawn, whatever is on top there.
 */
async function trySave(page: Page): Promise<string[]> {
  const tried: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || !a.closest('[data-labour-care-panel]')) return null;
      return a.matches('[data-labour-care-save]') ? 'save' : a.matches('input, select, textarea') ? 'field' : 'other';
    });
    if (at === 'save' || at === 'field') {
      await page.keyboard.press('Enter');
      tried.push(at === 'save' ? 'the keyboard reached "Save" and pressed Enter' : 'the keyboard reached a field of the form and pressed Enter');
      await page.waitForTimeout(1_000);
      if (at === 'save') break;
    }
  }
  if (tried.length === 0) tried.push('the keyboard did not reach the form');
  const save = panel(page).locator('[data-labour-care-save]');
  const box = (await save.count()) > 0 && (await save.isVisible()) ? await save.boundingBox() : null;
  const view = page.viewportSize();
  if (box && view && box.x + box.width / 2 < view.width && box.y + box.height / 2 < view.height && box.x >= 0 && box.y >= 0) {
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const top = await page.evaluate(([x, y]) => {
      const e = document.elementFromPoint(x!, y!);
      return e ? (e.closest('[data-labour-care-save]') ? '"Save" itself' : `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 60)}`) : 'nothing';
    }, [x, y]);
    await page.mouse.click(x, y);
    tried.push(`the pointer clicked where "Save" is drawn (on top there: ${top})`);
    await page.waitForTimeout(1_000);
  } else {
    tried.push('"Save" is not drawn in view, so the pointer cannot reach it');
  }
  return tried;
}

test('55. A save pressed while the warning shows is the first woman\'s or none', async ({ page }) => {
  const { second, first, other } = await twoWomen(page);
  await watchMix(page, second, first, other);
  await (await searchResult(page, second)).click();
  await expectFirstOnly(page, first, other);

  const tried = await trySave(page);
  test.info().annotations.push({ type: 'save tried', description: tried.join('; ') });

  // Whatever that did, she then answers "Discard changes" if she is still asked, and the chart she
  // is on settles; the watch runs through it.
  if ((await discardWarning(page).count()) > 0) {
    await discardChanges(page).click();
    await expect(discardWarning(page)).toHaveCount(0);
  }
  await page.waitForTimeout(3_000);
  await expect(leftMenu(page).getByRole('link', { name: 'Vitals & Biometrics', exact: true })).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3_000);
  const watched = await stopWatch(page);
  expect.soft(watched.lines, 'nothing of the two women on screen at once').toEqual([]);

  expect(await entries(second), `never saved for the second woman (${tried.join('; ')})`).toEqual([]);
  expect([[], [['baselineFhr', 140]]], `saved for the first woman or not at all (${tried.join('; ')})`).toContainEqual(await entries(w));
});

test('56. The button twice', async ({ page }) => {
  await started(page, '07:10');
  const p = await openEntry(page);
  await type(p, { baselineFhr: '140' });
  await lc(page).locator('[data-labour-care-record]').click();
  await page.waitForTimeout(1_000);
  await expect(discardWarning(page), 'no warning').toHaveCount(0);
  await expect(panel(page), 'one form').toHaveCount(1);
  await expect(fhr(panel(page))).toHaveValue('140');
});

// Scenario 57 moves the browser's clock without reloading the page (a reload would lose the form).
// How soon the form's time follows the clock is not stated; the check allows a minute.
const followsWithin = 65_000;

test('57. The time of observation is when she started, not when the form opened', async ({ page }) => {
  test.setTimeout(8 * 60_000);
  await started(page, '08:42');
  const p = await openEntry(page);
  await expect(field(p, 'observedAt')).toHaveValue(col('08:42'));
  await page.clock.setFixedTime(new Date(at('08:55')));
  await expect(field(p, 'observedAt'), 'untouched, it follows the clock').toHaveValue(col('08:55'), { timeout: followsWithin });
  await type(p, { baselineFhr: '140' });
  await page.clock.setFixedTime(new Date(at('09:10')));
  await page.waitForTimeout(followsWithin);
  await expect(field(p, 'observedAt'), 'once a value is typed, it stays').toHaveValue(col('08:55'));
  await p.locator('[data-labour-care-save]').click();
  await expect(panel(page)).toBeHidden({ timeout: 30_000 });
  const saved = await liveObs(await backend(), w, 'baselineFhr');
  expect(saved.map((o) => Number(o.value))).toEqual([140]);
  expect(sameTime(saved[0]!.obsDatetime, '08:55'), `saved with 08:55 as its time (${saved[0]!.obsDatetime})`).toBe(true);
  await expect(values(page, 5, col('08:30')), 'in the 08:30 column').toHaveAttribute('data-time', col('08:55'));
});

test('57. A time set by hand is never moved', async ({ page }) => {
  test.setTimeout(8 * 60_000);
  await started(page, '08:30');
  const p = await openEntry(page);
  await field(p, 'observedAt').fill(col('08:20'));
  await page.clock.setFixedTime(new Date(at('08:40')));
  await page.waitForTimeout(followsWithin);
  await expect(field(p, 'observedAt')).toHaveValue(col('08:20'));
});

test('58. A failed save on another page loses nothing', async ({ page }) => {
  await started(page, '07:10');
  await page.route(/\/ws\/rest\/v1\/encounter$/, (route) =>
    route.request().method() === 'POST' ? route.fulfill({ status: 500, json: { error: { message: 'refused by the check' } } }) : route.continue(),
  );
  const p = await openEntry(page);
  await type(p, { baselineFhr: '140' });
  await chartPage(page, 'Vitals & Biometrics');
  await panel(page).locator('[data-labour-care-save]').click();
  await expect(panel(page).locator('[data-labour-care-save-failed]')).toBeVisible();
  await expect(panel(page)).toBeVisible();
  await expect(fhr(panel(page))).toHaveValue('140');
  await expect(page).toHaveURL(/\/chart\/vitals-and-biometrics(?:[/?#]|$)/);
  expect(await entries(w), 'nothing in the backend').toEqual([]);
});

test('59. The record was ended meanwhile', async ({ page, browser }) => {
  await started(page, '09:10');
  const p = await openEntry(page);
  await type(p, { baselineFhr: '140' });

  // A second user, in a second browser, ends the record.
  const midwife = await madeUpMidwife(await backend());
  const other = await browser.newContext({
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    timezoneId,
    locale: 'en-GB',
    serviceWorkers: 'block',
  });
  try {
    const page2 = await other.newPage();
    await logIn(page2, midwife.username, midwife.password);
    await open(page2, w, '09:15');
    await endRecord(page2, 'spontaneousVaginalBirth', { at: '09:12' });
  } finally {
    await other.close();
  }

  await p.locator('[data-labour-care-save]').click();
  await expect(p.locator('[data-labour-care-save-ended]'), 'the panel says the record has ended').toBeVisible({ timeout: 30_000 });
  await expect(fhr(p), 'what she typed stays on screen').toHaveValue('140');
  expect(await liveObs(await backend(), w, 'baselineFhr'), 'nothing added to the backend').toEqual([]);
});

test('60. Another form beside it', async ({ page }) => {
  await started(page, '10:40');
  await record(page, '10:30', { baselineFhr: '104' }); // an alert, so there is something to answer
  const p = await openEntry(page);
  await type(p, { baselineFhr: '140' });

  await lc(page).locator('[data-labour-care-plan]').click();
  const plan = page.locator('[data-labour-care-plan-form]');
  await expect(plan).toBeVisible();
  for (const [name, text] of [
    ['assessment', 'Made-up assessment for the check.'],
    ['plan', 'Made-up plan for the check.'],
  ] as const) {
    await expectUncovered(page, field(plan, name), `the plan's "${name}" box`);
    await field(plan, name).click();
    await page.keyboard.type(text);
    await expect(field(plan, name)).toHaveValue(text);
  }
  await plan.locator('[data-labour-care-plan-save]').scrollIntoViewIfNeeded();
  await expectUncovered(page, plan.locator('[data-labour-care-plan-save]'), 'the plan\'s "Save"');
  await expect(plan.locator('[data-labour-care-plan-save]')).toBeEnabled();

  await expect(fhr(p), 'the entry form still holds 140').toHaveValue('140');
  await p.locator('[data-labour-care-save]').scrollIntoViewIfNeeded();
  await expectUncovered(page, p.locator('[data-labour-care-save]'), 'the entry form\'s "Save"');
  await expect(p.locator('[data-labour-care-save]')).toBeEnabled();
});
