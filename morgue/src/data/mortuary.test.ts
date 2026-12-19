import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, OTHER_RELATIONSHIP } from '../clinical/defaults.ts';
import type { AdmissionCandidate, ReleaseCandidate } from '../clinical/types.ts';
import { admit, admitFromChart, bodyOfPatient, listBodies, release, resetMock } from './mortuary.ts';

const NOW = '2026-12-21T10:30';
const options = { by: 'Admin Mock', now: NOW };
const place = DEFAULT_SETTINGS.placesOfDeath[0].id;
const adm = (more: Partial<AdmissionCandidate> = {}): AdmissionCandidate => ({ compartmentId: 'MC-03', admittedAt: NOW, tagNumber: 'T-1204', placeOfDeathId: place, policeCase: false, policeReference: '', note: '', ...more });
const rel = (more: Partial<ReleaseCandidate> = {}): ReleaseCandidate => ({
  releasedAt: NOW, collectorName: 'Zuhura Mockrelative', relationshipId: OTHER_RELATIONSHIP, relationshipOther: 'Cousin', idNumber: 'MOCKID-61203', phone: '0700 000 333', permitNumber: 'BP-MOCK-0102', policeCleared: false, note: '', ...more,
});
const patient = { uuid: 'u-1', name: 'Test Mockpatient', identifier: 'MOCK-9', sex: 'F' as const, birthDate: '1955-12-21' };
const dead = { dead: true, deathAt: '2026-12-18T22:40', cause: 'Made-up cause' };
const name = async (p: Promise<unknown>) => p.then(() => 'ok', (e: Error) => e.name + ((e as { rule?: string }).rule ?? ''));

beforeEach(async () => {
  await resetMock(NOW);
});

describe('the mock', () => {
  it('starts with twelve bodies', async () => {
    expect((await listBodies()).map((b) => b.id)).toEqual(Array.from({ length: 12 }, (_, i) => `MB-${String(i + 1).padStart(2, '0')}`));
  });
  it('admits and releases (scenarios 8, 10)', async () => {
    const b = await admit('MB-01', adm(), options);
    expect([b.status, b.admittedBy, b.tagNumber]).toEqual(['admitted', 'Admin Mock', 'T-1204']);
    const r = await release('MB-03', rel(), options);
    expect([r.status, r.collector?.relationshipOther, r.policeCleared]).toEqual(['released', 'Cousin', null]);
    expect((await listBodies()).find((x) => x.id === 'MB-03')?.status).toBe('released');
  });
  it('rejects (scenario 23)', async () => {
    expect(await name(admit('MB-99', adm(), options))).toBe('NotFound');
    expect(await name(admit('MB-03', {} as AdmissionCandidate, options))).toBe('TransitionRefusedM4');
    expect(await name(admit('MB-11', adm(), options))).toBe('TransitionRefusedM5');
    expect(await name(release('MB-01', {} as ReleaseCandidate, options))).toBe('TransitionRefusedM3');
    expect(await name(release('MB-12', rel(), options))).toBe('TransitionRefusedM5');
    expect(await name(admit('MB-01', adm({ compartmentId: 'MC-04' }), options))).toBe('AdmissionRefused');
    expect(await name(release('MB-03', rel({ phone: '1' }), options))).toBe('ReleaseRefused');
  });
  it('admits from the chart (C4)', async () => {
    expect(await name(admitFromChart(patient, { dead: false, deathAt: null, cause: null }, adm(), options))).toBe('TransitionRefusedD1');
    const b = await admitFromChart(patient, dead, adm({ compartmentId: 'MC-02' }), options);
    expect([b.id, b.status, b.deceased.age, b.notifiedAt]).toEqual(['MB-13', 'admitted', 70, NOW]);
    expect((await bodyOfPatient('u-1'))?.id).toBe('MB-13');
    await release('MB-13', rel(), options);
    expect(await name(admitFromChart(patient, dead, adm(), options))).toBe('TransitionRefusedD2');
  });
  it('keeps no permit when not required', async () => {
    const r = await release('MB-03', rel({ permitNumber: '' }), { ...options, settings: { requireBurialPermit: false } });
    expect(r.permitNumber).toBeNull();
  });
});
