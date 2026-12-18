// The module's own tests of its pure rules, from the spec's tables and numbers. The checks
// written by another session are in ../../checks/.
import { describe, expect, it } from 'vitest';
import { ADMISSION_TABLE, classify } from './classification.ts';
import { ageInMonths, dateRefusal } from './dates.ts';
import { curedCriteria, nutritionStatus, type NutritionRecord } from './episodes.ts';
import { averageGain, suggestedSachets, weightChange } from './growth.ts';
import { measurementRefusal } from './measurements.ts';

describe('classify (K0 to K6)', () => {
  it('has one table line for each of K1 to K6', () => {
    expect(ADMISSION_TABLE.map((l) => l.rule)).toEqual(['K1', 'K2', 'K3', 'K4', 'K5', 'K6']);
  });
  it('K0 until MUAC and oedema are given', () => {
    expect(classify({ muacMm: null, oedema: 'none', appetite: null, complications: null }).rule).toBe('K0');
    expect(classify({ muacMm: 108, oedema: null, appetite: null, complications: null }).rule).toBe('K0');
  });
  it('K1: oedema +++ is inpatient whatever the MUAC, and asks nothing', () => {
    const r = classify({ muacMm: 119, oedema: 'plus3', appetite: null, complications: null });
    expect(r).toMatchObject({ rule: 'K1', care: 'inpatient', admit: false, ask: [] });
  });
  it('K2 to K4 on a SAM MUAC', () => {
    expect(classify({ muacMm: 108, oedema: 'none', appetite: null, complications: null })).toMatchObject({ rule: 'K2', care: null, admit: false });
    expect(classify({ muacMm: 108, oedema: 'none', appetite: 'failed', complications: false })).toMatchObject({ rule: 'K3', care: 'inpatient' });
    expect(classify({ muacMm: 108, oedema: 'none', appetite: 'passed', complications: true })).toMatchObject({ rule: 'K3' });
    expect(classify({ muacMm: 108, oedema: 'none', appetite: 'passed', complications: false })).toMatchObject({
      rule: 'K4',
      care: 'outpatient',
      admit: true,
      criteria: ['muac'],
      ask: ['appetite', 'complications'],
    });
  });
  it('oedema + or ++ is a SAM criterion with a MUAC above 115', () => {
    expect(classify({ muacMm: 121, oedema: 'plus2', appetite: 'passed', complications: false })).toMatchObject({ rule: 'K4', criteria: ['oedema'] });
  });
  it('the edges of 115 and 125', () => {
    expect(classify({ muacMm: 114, oedema: 'none', appetite: null, complications: null }).classification).toBe('sam');
    expect(classify({ muacMm: 115, oedema: 'none', appetite: null, complications: null })).toMatchObject({ rule: 'K5', classification: 'mam', ask: [] });
    expect(classify({ muacMm: 124, oedema: 'none', appetite: null, complications: null }).rule).toBe('K5');
    expect(classify({ muacMm: 125, oedema: 'none', appetite: null, complications: null })).toMatchObject({ rule: 'K6', classification: 'notMalnourished' });
  });
});

describe('growth (W1 to W3)', () => {
  it('weightChange', () => {
    expect(weightChange(8.1, 7.9)).toBe(0.2);
    expect(weightChange(6.3, 6.4)).toBe(-0.1);
    expect(weightChange(7.1, null)).toBeNull();
  });
  it('averageGain, half away from zero', () => {
    expect(averageGain({ weightKg: 6.6, date: '2026-12-11', admissionKg: 6, admissionDate: '2026-11-20' })).toBe(4.8);
    expect(averageGain({ weightKg: 6.3, date: '2026-11-11', admissionKg: 6.4, admissionDate: '2026-10-21' })).toBe(-0.7);
    expect(averageGain({ weightKg: 8.1, date: '2026-12-18', admissionKg: 7.1, admissionDate: '2026-11-20' })).toBe(5);
    expect(averageGain({ weightKg: 7, date: '2026-12-18', admissionKg: 7, admissionDate: '2026-12-18' })).toBeNull();
  });
  it('suggestedSachets', () => {
    const base = { kcalPerKgPerDay: 200, kcalPerSachet: 500, days: 7 };
    expect([5, 7.1, 8.1, 10.6].map((weightKg) => suggestedSachets({ weightKg, ...base }))).toEqual([14, 20, 23, 30]);
    expect(suggestedSachets({ weightKg: 5, ...base, kcalPerKgPerDay: 150 })).toBe(11);
  });
});

describe('dates and values (G1, M1, M2)', () => {
  it('ageInMonths', () => {
    expect([ '2026-06-19', '2026-06-18', '2021-12-19', '2021-12-18' ].map((b) => ageInMonths(b, '2026-12-18'))).toEqual([5, 6, 59, 60]);
  });
  const rules = { form: 'admit' as const, today: '2026-12-18', birthDate: '2025-03-12', latestMeasurement: null, latestDischarge: null };
  it('dateRefusal in the spec order', () => {
    expect(dateRefusal('2026-12-19', rules)).toBe('future');
    expect(dateRefusal('2025-03-11', rules)).toBe('beforeBirth');
    expect(dateRefusal('2025-06-01', rules)).toBe('outsideAge');
    expect(dateRefusal('2026-12-18', rules)).toBeNull();
    expect(dateRefusal('2026-12-11', { ...rules, form: 'visit', latestMeasurement: '2026-12-11' })).toBe('notAfterLast');
    expect(dateRefusal('2026-12-10', { ...rules, form: 'discharge', latestMeasurement: '2026-12-11' })).toBe('beforeLast');
    expect(dateRefusal('2026-12-11', { ...rules, form: 'discharge', latestMeasurement: '2026-12-11' })).toBeNull();
    expect(dateRefusal('2026-03-16', { ...rules, latestDischarge: '2026-03-17' })).toBe('beforeLast');
  });
  it('measurementRefusal', () => {
    expect(measurementRefusal('weight', 0.9)).toBe('range');
    expect(measurementRefusal('weight', 30.1)).toBe('range');
    expect(measurementRefusal('weight', 7.15)).toBe('precision');
    expect(measurementRefusal('weight', 1)).toBeNull();
    expect(measurementRefusal('weight', 30)).toBeNull();
    expect(measurementRefusal('height', 44.9)).toBe('range');
    expect(measurementRefusal('muac', 69)).toBe('range');
    expect(measurementRefusal('muac', 201)).toBe('range');
    expect(measurementRefusal('muac', 70)).toBeNull();
    expect(measurementRefusal('sachets', 12.5)).toBe('precision');
    expect(measurementRefusal('sachets', 101)).toBe('range');
  });
});

const rec = (kind: NutritionRecord['kind'], datetime: string, o: Partial<NutritionRecord> = {}): NutritionRecord => ({
  id: `${kind}-${datetime}`,
  kind,
  datetime,
  weightKg: 7,
  heightCm: null,
  muacMm: 110,
  oedema: 'none',
  sachets: 20,
  outcome: null,
  ...o,
});
const settings = { visitIntervalDays: 7, missedVisitDays: 14, nonResponseWeeks: 16 };
const history = [
  rec('admission', '2026-11-20T10:00', { weightKg: 7.1, muacMm: 108 }),
  rec('followUp', '2026-11-27T10:00', { weightKg: 7.3, muacMm: 110 }),
  rec('followUp', '2026-12-04T10:00', { weightKg: 7.6, muacMm: 114 }),
  rec('followUp', '2026-12-11T10:00', { weightKg: 7.9, muacMm: 118 }),
];

describe('episodes, status and flags (E, S, F, D)', () => {
  it('S2: in the programme, week 5, next visit 25 Dec after a visit today', () => {
    const records = [...history, rec('followUp', '2026-12-18T09:00', { weightKg: 8.1, muacMm: 121 })];
    const { status, episodes } = nutritionStatus({ records, today: '2026-12-18', settings });
    expect(status).toMatchObject({ status: 'inProgramme', admittedOn: '2026-11-20', week: 5, nextVisit: '2026-12-25', overdue: false, curedMet: false, flags: [] });
    expect(episodes[0]?.visits).toHaveLength(4);
  });
  it('F3 and its edge', () => {
    const records = history.slice(0, 3);
    const on18 = nutritionStatus({ records, today: '2026-12-18', settings }).status;
    expect(on18).toMatchObject({ overdue: true, nextVisit: '2026-12-11', flags: [{ flag: 'missedVisit', days: 14 }] });
    expect(nutritionStatus({ records, today: '2026-12-17', settings }).status).toMatchObject({ flags: [] });
  });
  it('F1: two losses in a row; an equal weight is not a loss', () => {
    const base = [rec('admission', '2026-10-21T10:00', { weightKg: 6.4 }), rec('followUp', '2026-10-28T10:00', { weightKg: 6.6 }), rec('followUp', '2026-11-04T10:00', { weightKg: 6.5 })];
    const lost = nutritionStatus({ records: [...base, rec('followUp', '2026-11-11T10:00', { weightKg: 6.3 })], today: '2026-11-12', settings }).status;
    expect(lost).toMatchObject({ flags: [{ flag: 'weightLoss', dates: ['2026-11-04', '2026-11-11'] }] });
    const equal = nutritionStatus({ records: [...base, rec('followUp', '2026-11-11T10:00', { weightKg: 6.5 })], today: '2026-11-12', settings }).status;
    expect(equal).toMatchObject({ flags: [] });
  });
  it('F2: +++ at the latest visit', () => {
    const status = nutritionStatus({ records: [...history, rec('followUp', '2026-12-15T10:00', { oedema: 'plus3' })], today: '2026-12-18', settings }).status;
    expect(status).toMatchObject({ flags: [{ flag: 'severeOedema', date: '2026-12-15' }] });
  });
  it('F4 and its edge', () => {
    const on = (admitted: string) => nutritionStatus({ records: [rec('admission', `${admitted}T10:00`), rec('followUp', '2026-12-15T10:00')], today: '2026-12-18', settings }).status;
    expect(on('2026-08-28')).toMatchObject({ flags: [{ flag: 'slowResponse', weeks: 16 }] });
    expect(on('2026-08-29')).toMatchObject({ flags: [] });
  });
  it('D1: the two latest measurements', () => {
    const episode = (muacs: number[], oedema: NutritionRecord['oedema'] = 'none') =>
      nutritionStatus({
        records: muacs.map((m, i) => (i === 0 ? rec('admission', '2026-11-01T10:00', { muacMm: m }) : rec('followUp', `2026-11-${String(i * 7 + 1).padStart(2, '0')}T10:00`, { muacMm: m, oedema: i === muacs.length - 1 ? oedema : 'none' }))),
        today: '2026-12-18',
        settings,
      }).episodes[0] as ReturnType<typeof nutritionStatus>['episodes'][number];
    expect(curedCriteria(episode([110, 124, 126])).met).toBe(false);
    expect(curedCriteria(episode([110, 125, 125])).met).toBe(true);
    expect(curedCriteria(episode([110, 126, 128], 'plus1')).met).toBe(false);
    expect(curedCriteria(episode([110, 130])).met).toBe(false);
  });
  it('S3, E3 and E4', () => {
    const records = [
      rec('admission', '2026-02-03T10:00'),
      rec('followUp', '2026-02-10T10:00'),
      rec('discharge', '2026-03-17T10:00', { outcome: 'defaulted', weightKg: null, muacMm: null, oedema: null, sachets: null }),
      rec('admission', '2026-12-18T09:00'),
      rec('followUp', '2026-12-01T10:00'),
    ];
    const { episodes, status } = nutritionStatus({ records, today: '2026-12-18', settings });
    expect(status).toMatchObject({ status: 'inProgramme', admittedOn: '2026-12-18', week: 1 });
    expect(episodes.map((e) => e.outcome)).toEqual([null, 'defaulted']);
    const orphan = nutritionStatus({ records: [rec('followUp', '2026-12-01T10:00')], today: '2026-12-18', settings });
    expect(orphan.status).toEqual({ status: 'notEnrolled' });
    expect(orphan.outside).toHaveLength(1);
    const readmitted = nutritionStatus({ records: [rec('admission', '2026-01-01T10:00'), rec('admission', '2026-02-01T10:00')], today: '2026-02-02', settings });
    expect(readmitted.episodes.map((e) => e.outcome)).toEqual([null, 'notRecorded']);
    const closed = nutritionStatus({ records: [rec('admission', '2026-09-04T10:00'), rec('discharge', '2026-12-18T09:00', { outcome: 'cured' })], today: '2026-12-18', settings });
    expect(closed.status).toEqual({ status: 'discharged', admittedOn: '2026-09-04', dischargedOn: '2026-12-18', outcome: 'cured', weeks: 15 });
  });
});
