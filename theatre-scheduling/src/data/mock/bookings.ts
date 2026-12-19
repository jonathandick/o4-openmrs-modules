// The made-up starting list (spec, "The made-up starting list"). Dated from `load`: "D" is load's date.
// Every patient is made up and is not in any backend.
import { ciel } from '../../clinical/defaults.ts';
import { addDays, formatLocal } from '../../clinical/time.ts';
import type { BookedPatient, Booking, SignIn } from '../../clinical/types.ts';

const ALL: SignIn = { identity: true, siteMarked: true, anaesthesiaCheck: true };
const A = 'MOCK-SURGEON-A';
const B = 'MOCK-SURGEON-B';
const C = 'MOCK-SURGEON-C';
const GENERAL = ciel(161909);
const SPINAL = ciel(160326);
const LOCAL = ciel(161914);
const SEDATION = ciel(164244);

const patient = (n: number, name: string, sex: 'F' | 'M', age: number): BookedPatient => ({
  key: `MOCK-${n}`,
  uuid: null,
  name: `${name} Mockpatient`,
  identifier: `MOCK-${n}`,
  sex,
  age,
});

interface Row {
  n: number;
  day: number;
  theatre: string;
  start: string;
  min: number;
  procedure: number;
  priority: 'elective' | 'emergency';
  anaesthesia: string;
  surgeon: string;
  who: BookedPatient;
  more?: (d: string) => Partial<Booking>;
}

const ROWS: Row[] = [
  { n: 1, day: 0, theatre: 'T1', start: '08:00', min: 90, procedure: 161791, priority: 'elective', anaesthesia: GENERAL, surgeon: A, who: patient(2001, 'Juma', 'M', 52),
    more: (d) => ({ status: 'done', inAt: `${d}T08:05`, inBy: 'Nurse Mock B', signIn: { ...ALL }, outAt: `${d}T09:20`, outBy: 'Nurse Mock B', outNote: 'Mesh repair, no complications.' }) },
  { n: 2, day: 0, theatre: 'T1', start: '09:30', min: 60, procedure: 161789, priority: 'emergency', anaesthesia: GENERAL, surgeon: A, who: patient(2002, 'Baraka', 'M', 34),
    more: (d) => ({ status: 'inTheatre', bookedAt: `${d}T09:10`, inAt: `${d}T09:25`, inBy: 'Nurse Mock B', signIn: { ...ALL } }) },
  { n: 3, day: 0, theatre: 'T1', start: '11:00', min: 120, procedure: 161830, priority: 'elective', anaesthesia: SPINAL, surgeon: B, who: patient(2003, 'Rehema', 'F', 47) },
  { n: 4, day: 0, theatre: 'T1', start: '14:00', min: 90, procedure: 162014, priority: 'elective', anaesthesia: SPINAL, surgeon: C, who: patient(2004, 'Hamisi', 'M', 29) },
  { n: 5, day: 0, theatre: 'T2', start: '06:40', min: 50, procedure: 159739, priority: 'emergency', anaesthesia: SPINAL, surgeon: B, who: patient(2005, 'Zawadi', 'F', 26),
    more: (d) => ({ status: 'done', bookedAt: `${d}T06:20`, inAt: `${d}T06:45`, inBy: 'Nurse Mock C', signIn: { ...ALL }, outAt: `${d}T07:35`, outBy: 'Nurse Mock C', outNote: 'Live baby; uterus closed in two layers.' }) },
  { n: 6, day: 0, theatre: 'T2', start: '09:00', min: 45, procedure: 1472, priority: 'elective', anaesthesia: SPINAL, surgeon: B, who: patient(2006, 'Neema', 'F', 33) },
  { n: 7, day: 0, theatre: 'T2', start: '10:00', min: 60, procedure: 163961, priority: 'elective', anaesthesia: GENERAL, surgeon: C, who: patient(2007, 'Faraji', 'M', 41),
    more: (d) => ({ status: 'postponed', stoppedAt: `${d}T08:40`, stoppedBy: 'Nurse Mock C', reasonId: ciel(165183), stopNote: 'No sterile major set until 14:00.' }) },
  { n: 8, day: 0, theatre: 'T2', start: '13:00', min: 60, procedure: 161768, priority: 'elective', anaesthesia: GENERAL, surgeon: A, who: patient(2008, 'Pendo', 'F', 19),
    more: (d) => ({ status: 'cancelled', stoppedAt: `${d}T09:50`, stoppedBy: 'Clinician Mock A', reasonId: ciel(127750), stopNote: '' }) },
  { n: 9, day: 0, theatre: 'MT', start: '10:45', min: 30, procedure: 159728, priority: 'elective', anaesthesia: SEDATION, surgeon: C, who: patient(2009, 'Amani', 'F', 24) },
  { n: 10, day: 1, theatre: 'T1', start: '08:00', min: 60, procedure: 161865, priority: 'elective', anaesthesia: LOCAL, surgeon: B, who: patient(2010, 'Imani', 'F', 67) },
  { n: 11, day: 1, theatre: 'T1', start: '09:00', min: 90, procedure: 161791, priority: 'elective', anaesthesia: SPINAL, surgeon: A, who: patient(2011, 'Bakari', 'M', 58) },
  { n: 12, day: -3, theatre: 'T2', start: '14:00', min: 60, procedure: 161791, priority: 'elective', anaesthesia: GENERAL, surgeon: A, who: patient(2012, 'Salim', 'M', 63) },
];

/** The starting list, dated from `load` (a `YYYY-MM-DDTHH:MM` text or a Date). */
export function seedBookings(load: string | Date): Booking[] {
  const text = typeof load === 'string' ? load : formatLocal(load);
  const d = text.slice(0, 10);
  const bookedAt = `${addDays(d, -5)}T12:00`;
  return ROWS.map((row): Booking => {
    const date = addDays(d, row.day);
    const base: Booking = {
      id: `TB-${String(row.n).padStart(2, '0')}`,
      number: row.n,
      patient: row.who,
      date,
      theatreId: row.theatre,
      start: row.start,
      durationMinutes: row.min,
      procedureId: ciel(row.procedure),
      priority: row.priority,
      surgeonId: row.surgeon,
      anaesthesiaId: row.anaesthesia,
      note: '',
      status: 'booked',
      bookedAt,
      bookedBy: 'Clinician Mock A',
      inAt: null,
      inBy: null,
      signIn: null,
      outAt: null,
      outBy: null,
      outNote: null,
      stoppedAt: null,
      stoppedBy: null,
      reasonId: null,
      stopNote: null,
      rebookedAs: null,
      rebookedFrom: null,
    };
    return { ...base, ...(row.more ? row.more(d) : {}) };
  });
}
