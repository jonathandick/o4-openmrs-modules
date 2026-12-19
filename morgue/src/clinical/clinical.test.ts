import { describe, expect, it } from 'vitest';
import { admissionRefusals } from './admission.ts';
import { chartActions, chartState } from './chart.ts';
import { occupancy, totals } from './compartments.ts';
import { DEFAULT_SETTINGS, OTHER_RELATIONSHIP } from './defaults.ts';
import { ageInYears } from './identity.ts';
import { admittedList, awaitingList, releasedList } from './lists.ts';
import { isValidPhone, releaseRefusals } from './release.ts';
import { stayBand, daysHeld } from './stay.ts';
import { actionsFor, nextStatus, TRANSITIONS } from './status.ts';
import { daysBetweenDates, formatDuration, minutesBetween } from './time.ts';
import type { AdmissionCandidate, ReleaseCandidate } from './types.ts';
import { seedBodies } from '../data/mock/bodies.ts';

const NOW = '2026-12-21T10:30';
const bodies = seedBodies(NOW);
const get = (id: string) => bodies.find((b) => b.id === id)!;
const comps = DEFAULT_SETTINGS.compartments;
const place = DEFAULT_SETTINGS.placesOfDeath[0].id;

const adm = (more: Partial<AdmissionCandidate> = {}): AdmissionCandidate => ({ compartmentId: 'MC-03', admittedAt: NOW, tagNumber: 'T-1204', placeOfDeathId: place, policeCase: false, policeReference: '', note: '', ...more });
const admReasons = (c: Partial<AdmissionCandidate>, id = 'MB-02') =>
  admissionRefusals(adm(c), { body: { id, deathAt: get(id).deathAt }, bodies, compartments: comps, now: NOW }).map((r) => `${r.field}:${r.reason}${r.with ? `:${r.with}` : ''}`);
const rel = (more: Partial<ReleaseCandidate> = {}): ReleaseCandidate => ({
  releasedAt: NOW, collectorName: 'A B', relationshipId: DEFAULT_SETTINGS.relationships[0].id, relationshipOther: '', idNumber: 'X1', phone: '0700 000 333', permitNumber: 'BP', policeCleared: false, note: '', ...more,
});
const relReasons = (c: Partial<ReleaseCandidate>, police = false, permit = true) =>
  releaseRefusals(rel(c), { body: { admittedAt: '2026-12-20T22:15', policeCase: police }, otherRelationship: OTHER_RELATIONSHIP, requireBurialPermit: permit, now: NOW }).map((r) => `${r.field}:${r.reason}`);

describe('time and identity', () => {
  it('T1, T2, I1', () => {
    expect(minutesBetween('2026-12-21T10:30', '2026-12-21T10:29')).toBe(-1);
    expect(daysBetweenDates('2026-12-20', '2026-12-21')).toBe(1);
    expect([35, 60, 200, 1440].map(formatDuration)).toEqual(['35 min', '1 h 0 min', '3 h 20 min', '1 d 0 h']);
    expect(ageInYears('1955-12-21', '2026-12-21')).toBe(71);
    expect(ageInYears('1955-12-22', '2026-12-21')).toBe(70);
    expect(ageInYears(null, '2026-12-21')).toBeNull();
  });
});

describe('status and stay', () => {
  it('the six transitions', () => {
    expect(TRANSITIONS.map((t) => `${t.rule}${t.from}${t.action}${t.to}`)).toEqual(['M1awaitingadmitadmitted', 'M2admittedreleasereleased', 'M3awaitingreleasenull', 'M4admittedadmitnull', 'M5releasedadmitnull', 'M5releasedreleasenull']);
    expect(nextStatus('released', 'release')).toBeNull();
    expect(actionsFor(get('MB-01'))).toEqual(['admit', 'view']);
    expect(actionsFor(get('MB-04'))).toEqual(['release', 'view']);
    expect(actionsFor(get('MB-11'))).toEqual(['view']);
  });
  it('days held and bands', () => {
    expect(daysHeld('2026-12-21T00:00', '2026-12-21T23:59')).toBe(1);
    expect(daysHeld('2026-12-20T23:59', '2026-12-21T00:00')).toBe(2);
    expect([3, 4, 7, 8].map(stayBand)).toEqual(['short', 'medium', 'medium', 'long']);
  });
});

describe('compartments, totals, lists', () => {
  it('starting list', () => {
    expect(totals(bodies, comps, '2026-12-21')).toEqual({ awaiting: 2, held: 8, places: 12, free: 4, releasedLast7Days: 1 });
    expect(occupancy(bodies, comps).map((o) => [o.held, o.state, o.bodyIds.join(' ')])).toEqual([
      [2, 'available', 'MB-04 MB-03'], [2, 'available', 'MB-05 MB-07'], [1, 'available', 'MB-06'], [3, 'full', 'MB-08 MB-09 MB-10'],
    ]);
    expect(awaitingList(bodies).map((b) => b.id)).toEqual(['MB-01', 'MB-02']);
    expect(admittedList(bodies, comps).map((b) => b.id)).toEqual(['MB-04', 'MB-03', 'MB-05', 'MB-07', 'MB-06', 'MB-08', 'MB-09', 'MB-10']);
    expect(releasedList(bodies).map((b) => b.id)).toEqual(['MB-11', 'MB-12']);
  });
  it('edges', () => {
    const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ ...get('MB-04'), id: `X${i}`, compartmentId: 'MC-01' }));
    expect(occupancy(mk(4), [{ id: 'MC-01', name: 'a', capacity: 3 }])[0].state).toBe('over');
    expect(occupancy([], [{ id: 'MC-01', name: 'a', capacity: 0 }])[0].state).toBe('full');
    const r = (d: string) => [{ ...get('MB-11'), releasedAt: `${d}T09:00` }];
    expect(totals(r('2026-12-15'), comps, '2026-12-21').releasedLast7Days).toBe(1);
    expect(totals(r('2026-12-14'), comps, '2026-12-21').releasedLast7Days).toBe(0);
  });
});

describe('A2', () => {
  it('refusals', () => {
    expect(admReasons({ compartmentId: null, tagNumber: '' })).toEqual(['compartment:required', 'tagNumber:required']);
    expect(admReasons({ compartmentId: 'MC-04' })).toEqual(['compartment:full']);
    expect(admReasons({ admittedAt: '2026-12-21T09:39' })).toEqual(['admittedAt:beforeDeath']);
    expect(admReasons({ admittedAt: '2026-12-21T09:40' })).toEqual([]);
    expect(admReasons({ admittedAt: '2026-12-21T10:31' })).toEqual(['admittedAt:future']);
    expect(admReasons({ tagNumber: ' t-1203 ' })).toEqual(['tagNumber:duplicate:MB-03']);
    expect(admReasons({ tagNumber: 'T-1190' })).toEqual([]);
    expect(admReasons({ policeCase: true })).toEqual(['policeReference:required']);
    expect(admReasons({ policeCase: true, policeReference: 'OB/120/2026' })).toEqual([]);
    expect(admReasons({ compartmentId: 'NOPE', placeOfDeathId: null, admittedAt: null })).toEqual(['compartment:required', 'admittedAt:required', 'placeOfDeath:required']);
  });
});

describe('R1', () => {
  it('phone', () => {
    for (const ok of ['0700 000 333', '0700000333', '+254700000333']) expect(isValidPhone(ok)).toBe(true);
    for (const bad of ['07000000', '07OO000333', '0700-000-333', '+2547000003331234']) expect(isValidPhone(bad)).toBe(false);
    expect(relReasons({ phone: '' })).toEqual(['phone:required']);
    expect(relReasons({ phone: '07000000' })).toEqual(['phone:invalid']);
  });
  it('refusals', () => {
    expect(relReasons({ releasedAt: '2026-12-20T22:14' })).toEqual(['releasedAt:beforeAdmission']);
    expect(relReasons({ releasedAt: '2026-12-20T22:15' })).toEqual([]);
    expect(relReasons({ releasedAt: '2026-12-21T10:31' })).toEqual(['releasedAt:future']);
    expect(relReasons({ relationshipId: OTHER_RELATIONSHIP })).toEqual(['relationshipOther:required']);
    expect(relReasons({ relationshipId: OTHER_RELATIONSHIP, relationshipOther: 'Cousin' })).toEqual([]);
    expect(relReasons({ permitNumber: '' })).toEqual(['permitNumber:required']);
    expect(relReasons({ permitNumber: '' }, false, false)).toEqual([]);
    expect(relReasons({}, true)).toEqual(['policeCleared:required']);
    expect(relReasons({ collectorName: ' ', relationshipId: null, idNumber: '', phone: '', permitNumber: '', releasedAt: null })).toEqual(['releasedAt:required', 'collectorName:required', 'relationship:required', 'idNumber:required', 'phone:required', 'permitNumber:required']);
  });
});

describe('chart', () => {
  it('C2, C3', () => {
    expect(chartState({ dead: true }, null)).toEqual({ state: 'notInMortuary', deathMismatch: false });
    expect(chartState({ dead: false }, null)).toEqual({ state: 'notDeceased', deathMismatch: false });
    expect(chartState({ dead: false }, get('MB-04'))).toEqual({ state: 'admitted', deathMismatch: true });
    expect(chartActions('notInMortuary')).toEqual(['admitToMortuary']);
    expect(chartActions('awaiting')).toEqual(['admit']);
    expect(chartActions('admitted')).toEqual(['release']);
    expect(chartActions('released')).toEqual([]);
    expect(chartActions('notDeceased')).toEqual([]);
  });
});
