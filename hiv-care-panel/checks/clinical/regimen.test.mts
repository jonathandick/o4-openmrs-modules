// Current ARVs: `currentArvs(activeOrders, arvConceptIds)` of `src/clinical/regimen.ts` ("Interface
// names"), as the spec's summary field and scenario 17 say: each active order whose drug is in the
// site's set, one line per drug, with the date the earliest of its active orders began. Pure.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ciel, currentArvs, type ArvLine, type Order } from './module.mts';

const lamivudineTenofovir = ciel(161364);
const dolutegravir = ciel(165085);
const efavirenz = ciel(75523);
const aspirin = ciel(71617);
// The test set-up's set: the 11 CIEL members the test backend has, and dolutegravir.
const arvSet = [1652, 75628, 71647, 103166, 75523, 161364, 630, 161361, 80586, 70056, 165606, 165085].map(ciel);

let n = 0;
const order = (concept: string, dateActivated: string): Order => ({
  uuid: `order-${String(++n)}`,
  concept: { uuid: concept },
  dateActivated,
});
const byConcept = (lines: ArvLine[]) => [...lines].sort((a, b) => a.concept.localeCompare(b.concept));
const day = (s: string) => s.slice(0, 10);

describe('Current ARVs (scenario 17)', () => {
  test('one line per drug in the set, each since its earliest active order; others left out', () => {
    // The discontinued efavirenz is not an active order, so it is not given.
    const lines = currentArvs(
      [
        order(lamivudineTenofovir, '2026-01-05'),
        order(dolutegravir, '2026-12-18'),
        order(dolutegravir, '2026-01-05'),
        order(aspirin, '2026-03-01'),
      ],
      arvSet,
    );
    assert.equal(lines.length, 2, 'two lines');
    assert.deepEqual(
      byConcept(lines).map((l) => ({ concept: l.concept, since: day(l.since) })),
      byConcept([
        { concept: lamivudineTenofovir, since: '2026-01-05' },
        { concept: dolutegravir, since: '2026-01-05' },
      ]),
    );
  });

  test('an ARV not in the site\'s set is not listed', () => {
    const lines = currentArvs([order(efavirenz, '2026-01-05'), order(dolutegravir, '2026-01-05')], [dolutegravir]);
    assert.deepEqual(
      lines.map((l) => l.concept),
      [dolutegravir],
    );
  });

  test('no active orders, or none in the set: no lines', () => {
    assert.deepEqual(currentArvs([], arvSet), []);
    assert.deepEqual(currentArvs([order(aspirin, '2026-01-05')], arvSet), []);
  });

  test('the earliest order is found whatever the order given', () => {
    const lines = currentArvs(
      [order(dolutegravir, '2026-06-01'), order(dolutegravir, '2025-11-30'), order(dolutegravir, '2026-12-18')],
      arvSet,
    );
    assert.equal(lines.length, 1);
    assert.equal(day(lines[0]!.since), '2025-11-30');
  });
});
