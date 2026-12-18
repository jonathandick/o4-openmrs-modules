// Amendment 1, scenarios 26, 28, 29 and 31 on screen (rules M1 to M7): what only a screen shows.
// One value to a line, each wholly visible, the red on the alerting value only, the time and
// initials on pointing and on tapping. Which values a cell holds, their order and which are
// alerts are also checked in ../clinical/grid.test.mts. Planted faults 20, 22 and 23 must turn
// these red (20 by the lines, 22 by the plain value's colour, 23 by the count).
import type { Page } from '@playwright/test';
import {
  alertItems,
  backend,
  cellAt,
  col,
  expectOwnLines,
  initialsOf,
  adminUser,
  adminPassword,
  lc,
  logIn,
  madeUpPatient,
  open,
  pushingBegan,
  record,
  red,
  startRecord,
  test,
  expect,
} from './support.ts';

test.use({ hasTouch: true }); // a tablet's tap, as well as a pointer

test.beforeEach(async ({ page }) => logIn(page));

async function started(page: Page, now: string, diagnosedAt: string): Promise<void> {
  const w = await madeUpPatient(await backend());
  await open(page, w, now);
  await startRecord(page, { diagnosedAt, dilatation: '5', parity: '1' });
}
const valuesIn = (page: Page, row: number, column: string) => cellAt(page, row, column).locator('[data-labour-care-value]');

async function expectCell(page: Page, row: number, column: string, lines: [string, string, boolean][]): Promise<void> {
  const vs = valuesIn(page, row, column);
  await expect(vs, `the ${column} cell of row ${String(row)} holds ${String(lines.length)} values`).toHaveCount(lines.length);
  for (const [i, [value, time, alert]] of lines.entries()) {
    const v = vs.nth(i);
    await expect(v, `line ${String(i + 1)}`).toHaveAttribute('data-labour-care-value', value);
    await expect(v, `line ${String(i + 1)}`).toHaveAttribute('data-time', col(time));
    await expect(v, `line ${String(i + 1)}: ${value} at ${time}`).toHaveAttribute('data-alert', String(alert));
    if (alert) await expect(v, `${value} is red`).toHaveCSS('color', red);
    else await expect(v, `${value} is plain, not red`).not.toHaveCSS('color', red);
  }
  await expectOwnLines(cellAt(page, row, column), vs);
  await expect(cellAt(page, row, column), 'no count or "more" stands in for a value').not.toContainText(/more|\+\s*\d/i);
}

test('26. Two values, one an alert', async ({ page }) => {
  await started(page, '21:55', '21:00');
  await record(page, '21:32', { baselineFhr: '130' });
  await record(page, '21:50', { baselineFhr: '170' });
  await expectCell(page, 5, '21:30', [
    ['130', '21:32', false],
    ['170', '21:50', true],
  ]);
  const listed = alertItems(page).and(page.locator('[data-row="5"]'));
  await expect(listed).toHaveCount(1);
  await expect(listed).toHaveAttribute('data-value', '170');
  await expect(listed).toHaveAttribute('data-time', col('21:50'));
  await expect(listed).toContainText('170');
  await expect(listed).toContainText('21:50');
  await expect(alertItems(page).and(page.locator('[data-value="130"]'))).toHaveCount(0);
});

test('28. An alert is never hidden, whatever comes after it', async ({ page }) => {
  await started(page, '10:55', '10:00');
  for (const [time, fhr] of [['10:31', '104'], ['10:36', '140'], ['10:41', '138'], ['10:46', '142'], ['10:51', '136']] as const) {
    await record(page, time, { baselineFhr: fhr });
  }
  await expectCell(page, 5, '10:30', [
    ['104', '10:31', true],
    ['140', '10:36', false],
    ['138', '10:41', false],
    ['142', '10:46', false],
    ['136', '10:51', false],
  ]);
});

test('29. Equal values are two values', async ({ page }) => {
  await started(page, '22:00', '21:00');
  await record(page, '21:35', { contractionsPer10Min: '5' });
  await record(page, '21:55', { contractionsPer10Min: '5' });
  await expectCell(page, 17, '21:30', [
    ['5', '21:35', false],
    ['5', '21:55', false],
  ]);
  const initials = await initialsOf(adminUser, adminPassword);
  const vs = valuesIn(page, 17, '21:30');
  const detail = page.locator('[data-labour-care-value-detail]:visible');
  const away = lc(page).locator('[data-labour-care-header]');

  // Pointing.
  await vs.nth(0).hover();
  await expect(detail, 'pointing at the first shows one detail').toHaveCount(1);
  await expect(detail).toContainText('21:35');
  await expect(detail).toContainText(initials);
  await away.hover();
  await vs.nth(1).hover();
  await expect(detail).toHaveCount(1);
  await expect(detail).toContainText('21:55');
  await expect(detail).not.toContainText('21:35');

  // Tapping.
  await away.hover();
  await away.tap();
  await vs.nth(0).tap();
  await expect(detail, 'tapping the first shows one detail').toHaveCount(1);
  await expect(detail).toContainText('21:35');
  await expect(detail).toContainText(initials);
  await vs.nth(1).tap();
  await expect(detail).toHaveCount(1);
  await expect(detail).toContainText('21:55');
});

test('31. The second stage', async ({ page }) => {
  await started(page, '12:15', '06:00');
  await pushingBegan(page, '12:00');
  await record(page, '12:01', { baselineFhr: '140' });
  await record(page, '12:06', { baselineFhr: '96' });
  await record(page, '12:11', { baselineFhr: '138' });
  await expect(lc(page).locator(`th[data-labour-care-column="${col('12:00')}"]`)).toHaveAttribute('data-stage', 'second');
  await expect(lc(page).locator(`th[data-labour-care-column="${col('12:15')}"]`), 'the 12:00 column is 15 minutes wide').toHaveCount(1);
  await expectCell(page, 5, '12:00', [
    ['140', '12:01', false],
    ['96', '12:06', true],
    ['138', '12:11', false],
  ]);
});
