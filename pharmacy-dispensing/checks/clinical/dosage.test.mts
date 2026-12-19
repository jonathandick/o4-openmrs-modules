// Rule T1 of the spec through `src/clinical/dosage.ts`: dosageText (scenario 24: T1's examples, a
// duration of 1 day, asNeeded, a missing route, the code `wk`). Pure. Not proven by planted faults (a
// demonstration).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { dosageFns, simple, type Dosage } from './module.mts';

const { dosageText } = await dosageFns();

describe('dosageText (T1), simple dosing', () => {
  const cases: [string, Dosage, string][] = [
    // the row's examples
    ['A1 of the scenarios', simple(), '1 Tablet · Oral · Thrice daily · for 7 days'],
    ['A2 of the scenarios', simple({ dose: 2, duration: 5 }), '2 Tablet · Oral · Thrice daily · for 5 days'],
    // the dose by Q2 of Q1
    ['the dose 1.0 written "1"', simple({ dose: 1.0 }), '1 Tablet · Oral · Thrice daily · for 7 days'],
    ['the dose 2.5', simple({ dose: 2.5, doseUnit: 'mL' }), '2.5 mL · Oral · Thrice daily · for 7 days'],
    ['the dose 0.125 rounded to 0.13', simple({ dose: 0.125 }), '0.13 Tablet · Oral · Thrice daily · for 7 days'],
    // the duration
    ['a duration of 1 day', simple({ duration: 1 }), '1 Tablet · Oral · Thrice daily · for 1 day'],
    ['no duration', simple({ duration: null, durationUnit: null }), '1 Tablet · Oral · Thrice daily'],
    ['as needed', simple({ asNeeded: true }), '1 Tablet · Oral · Thrice daily · for 7 days · as needed'],
    ['as needed, no duration', simple({ asNeeded: true, duration: null, durationUnit: null }), '1 Tablet · Oral · Thrice daily · as needed'],
    ['a missing route', simple({ route: null }), '1 Tablet · Thrice daily · for 7 days'],
    ['a missing frequency', simple({ frequency: null }), '1 Tablet · Oral · for 7 days'],
    ['a missing route and frequency', simple({ route: null, frequency: null }), '1 Tablet · for 7 days'],
    ['no dose and no dose unit', simple({ dose: null, doseUnit: null }), 'Oral · Thrice daily · for 7 days'],
    // the duration unit's codes
    ['the code wk', simple({ duration: 2, durationUnit: 'wk' }), '1 Tablet · Oral · Thrice daily · for 2 weeks'],
    ['the code wk, 1', simple({ duration: 1, durationUnit: 'wk' }), '1 Tablet · Oral · Thrice daily · for 1 week'],
    ['the code s', simple({ duration: 30, durationUnit: 's' }), '1 Tablet · Oral · Thrice daily · for 30 seconds'],
    ['the code s, 1', simple({ duration: 1, durationUnit: 's' }), '1 Tablet · Oral · Thrice daily · for 1 second'],
    ['the code min', simple({ duration: 10, durationUnit: 'min' }), '1 Tablet · Oral · Thrice daily · for 10 minutes'],
    ['the code min, 1', simple({ duration: 1, durationUnit: 'min' }), '1 Tablet · Oral · Thrice daily · for 1 minute'],
    ['the code h', simple({ duration: 12, durationUnit: 'h' }), '1 Tablet · Oral · Thrice daily · for 12 hours'],
    ['the code h, 1', simple({ duration: 1, durationUnit: 'h' }), '1 Tablet · Oral · Thrice daily · for 1 hour'],
    ['the code mo', simple({ duration: 3, durationUnit: 'mo' }), '1 Tablet · Oral · Thrice daily · for 3 months'],
    ['the code mo, 1', simple({ duration: 1, durationUnit: 'mo' }), '1 Tablet · Oral · Thrice daily · for 1 month'],
    ['the code a', simple({ duration: 2, durationUnit: 'a' }), '1 Tablet · Oral · Thrice daily · for 2 years'],
    ['the code a, 1', simple({ duration: 1, durationUnit: 'a' }), '1 Tablet · Oral · Thrice daily · for 1 year'],
    ['any other code as written', simple({ duration: 4, durationUnit: 'fortnight' }), '1 Tablet · Oral · Thrice daily · for 4 fortnight'],
  ];
  for (const [what, d, want] of cases) test(`${what}: "${want}"`, () => assert.equal(dosageText(d), want));
});

describe('dosageText (T1), free text', () => {
  test('"one tablet when needed"', () => assert.equal(dosageText({ kind: 'freeText', text: 'one tablet when needed' }), 'one tablet when needed'));
  test('the text as it is', () => assert.equal(dosageText({ kind: 'freeText', text: 'Two puffs · morning and night' }), 'Two puffs · morning and night'));
});
