import { beforeEach, describe, expect, it } from 'vitest';
import { OTHER_REASON } from '../clinical/defaults.ts';
import { bookTheatre, cancel, intoTheatre, listBookings, outOfTheatre, postpone, rebook, resetMock, type BookingInput } from './theatre.ts';

const NOW = '2026-12-21T10:30';
const by = 'Admin Mock';
const patient = { key: 'NEW-1', uuid: 'u', name: 'Test Mockpatient', identifier: 'NEW-1', sex: 'F' as const, age: 30 };
const input = (more: Partial<BookingInput> = {}): BookingInput => ({
  patient, procedureId: 'p', priority: 'elective', date: '2026-12-22', theatreId: 'T2', start: '10:00', duration: '60', surgeonId: 's', anaesthesiaId: 'a', ...more,
});
const status = async (id: string) => (await listBookings()).find((b) => b.id === id)?.status;
const sign = { identity: true, siteMarked: true, anaesthesiaCheck: true };

beforeEach(async () => {
  await resetMock(NOW);
});

describe('the mock', () => {
  it('starts with the twelve made-up bookings', async () => {
    const all = await listBookings();
    expect(all.map((b) => b.id)).toEqual(Array.from({ length: 12 }, (_, i) => `TB-${String(i + 1).padStart(2, '0')}`));
  });
  it('books with the next id and refuses an overlap', async () => {
    expect((await bookTheatre(input(), { by, now: NOW })).id).toBe('TB-13');
    await expect(bookTheatre(input({ patient: { ...patient, key: 'NEW-2' } }), { by, now: NOW })).rejects.toMatchObject({ name: 'BookingRefused' });
  });
  it('sends a case in and out', async () => {
    await intoTheatre('TB-03', { inAt: NOW, by, signIn: sign, now: NOW });
    expect(await status('TB-03')).toBe('inTheatre');
    await outOfTheatre('TB-03', { outAt: NOW, by, note: '', now: NOW });
    expect(await status('TB-03')).toBe('done');
  });
  it('refuses I1, S5, S7 and R3', async () => {
    await expect(intoTheatre('TB-10', { inAt: NOW, by, signIn: sign, now: NOW })).rejects.toMatchObject({ name: 'TransitionRefused', rule: 'I1' });
    await expect(cancel('TB-02', { by, reasonId: 'x', now: NOW })).rejects.toMatchObject({ rule: 'S5' });
    await expect(outOfTheatre('TB-03', { outAt: NOW, by, now: NOW })).rejects.toMatchObject({ rule: 'S7' });
    await expect(intoTheatre('TB-03', { inAt: '2026-12-21T10:31', by, signIn: sign, now: NOW })).rejects.toMatchObject({ rule: 'R3' });
    await expect(intoTheatre('TB-03', { inAt: NOW, by, signIn: { ...sign, siteMarked: false }, now: NOW })).rejects.toMatchObject({ rule: 'R6' });
  });
  it('needs a note after Other (R5)', async () => {
    await expect(postpone('TB-06', { by, reasonId: OTHER_REASON, note: ' ', now: NOW })).rejects.toMatchObject({ rule: 'R5' });
    expect((await postpone('TB-06', { by, reasonId: OTHER_REASON, note: 'x', now: NOW })).status).toBe('postponed');
  });
  it('rebooks once (RB1)', async () => {
    const created = await rebook('TB-07', input({ patient: (await listBookings())[6].patient, date: '2026-12-22', theatreId: 'T2', start: '10:00' }), { by, now: NOW });
    expect(created).toMatchObject({ id: 'TB-13', rebookedFrom: 'TB-07' });
    expect((await listBookings()).find((b) => b.id === 'TB-07')?.rebookedAs).toBe('TB-13');
    await expect(rebook('TB-07', input({ start: '14:00' }), { by, now: NOW })).rejects.toMatchObject({ rule: 'RB1' });
    await expect(rebook('TB-03', input({ start: '14:00' }), { by, now: NOW })).rejects.toMatchObject({ rule: 'RB1' });
  });
});
