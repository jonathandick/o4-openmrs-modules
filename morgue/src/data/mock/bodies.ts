// The made-up starting list (spec, "The made-up starting list"). Dated from `load`: "D" is load's date.
// Every deceased person is made up, belongs to no one and is not in any backend.
import { ciel } from '../../clinical/defaults.ts';
import { addDays } from '../../clinical/time.ts';
import type { Body, Sex } from '../../clinical/types.ts';

const H = ciel(1589);
const B = ciel(142934);
const HM = ciel(1536);
const NURSE = 'Nurse Mock B';
const CLINICIAN = 'Clinician Mock A';
const ATTENDANT = 'Attendant Mock C';

interface Row {
  n: number;
  name: string;
  sex: Sex;
  age: number;
  died: [number, string];
  place: string;
  cause: string | null;
  notified: [number, string];
  by: string;
  admitted?: [number, string];
  compartment?: string;
  tag?: string;
  police?: string;
}

const ROWS: Row[] = [
  { n: 1, name: 'Asha', sex: 'F', age: 71, died: [0, '06:50'], place: H, cause: 'Congestive heart failure', notified: [0, '07:10'], by: NURSE },
  { n: 2, name: 'Kassim', sex: 'M', age: 38, died: [0, '09:40'], place: B, cause: null, notified: [0, '09:55'], by: CLINICIAN },
  { n: 3, name: 'Fatuma', sex: 'F', age: 84, died: [-1, '20:30'], place: H, cause: 'Pneumonia', notified: [-1, '20:45'], by: NURSE, admitted: [-1, '22:15'], compartment: 'MC-01', tag: 'T-1203' },
  { n: 4, name: 'Joseph', sex: 'M', age: 59, died: [-2, '11:05'], place: H, cause: 'Stroke', notified: [-2, '11:20'], by: NURSE, admitted: [-2, '12:40'], compartment: 'MC-01', tag: 'T-1198' },
  { n: 5, name: 'Grace', sex: 'F', age: 45, died: [-5, '03:20'], place: H, cause: 'Cervical cancer', notified: [-5, '03:40'], by: NURSE, admitted: [-5, '05:00'], compartment: 'MC-02', tag: 'T-1187' },
  { n: 6, name: 'Daudi', sex: 'M', age: 27, died: [-9, '23:10'], place: B, cause: null, notified: [-9, '23:30'], by: CLINICIAN, admitted: [-8, '00:30'], compartment: 'MC-03', tag: 'T-1160', police: 'OB/112/2026' },
  { n: 7, name: 'Halima', sex: 'F', age: 63, died: [-3, '16:00'], place: HM, cause: null, notified: [-3, '17:30'], by: CLINICIAN, admitted: [-3, '18:20'], compartment: 'MC-02', tag: 'T-1195' },
  { n: 8, name: 'Peter', sex: 'M', age: 70, died: [-1, '02:15'], place: H, cause: 'Chronic kidney disease', notified: [-1, '02:30'], by: NURSE, admitted: [-1, '04:00'], compartment: 'MC-04', tag: 'T-1200' },
  { n: 9, name: 'Mary', sex: 'F', age: 52, died: [-1, '13:30'], place: H, cause: 'Sepsis', notified: [-1, '13:50'], by: NURSE, admitted: [-1, '15:00'], compartment: 'MC-04', tag: 'T-1201' },
  { n: 10, name: 'Omari', sex: 'M', age: 66, died: [0, '01:40'], place: H, cause: 'Myocardial infarction', notified: [0, '01:55'], by: NURSE, admitted: [0, '03:10'], compartment: 'MC-04', tag: 'T-1202' },
  { n: 11, name: 'Rose', sex: 'F', age: 77, died: [-4, '08:00'], place: H, cause: 'Breast cancer', notified: [-4, '08:15'], by: NURSE, admitted: [-4, '09:30'], compartment: 'MC-03', tag: 'T-1190' },
  { n: 12, name: 'Samuel', sex: 'M', age: 48, died: [-12, '19:00'], place: HM, cause: null, notified: [-12, '20:00'], by: CLINICIAN, admitted: [-12, '21:00'], compartment: 'MC-01', tag: 'T-1150', police: 'OB/098/2026' },
];

/** The starting list, dated from `load` (`YYYY-MM-DDTHH:MM`). */
export function seedBodies(load: string): Body[] {
  const day = load.slice(0, 10);
  const at = ([offset, time]: [number, string]) => `${addDays(day, offset)}T${time}`;
  return ROWS.map((r): Body => {
    const identifier = `MOCK-${3000 + r.n}`;
    const body: Body = {
      id: `MB-${String(r.n).padStart(2, '0')}`,
      number: r.n,
      deceased: { key: identifier, uuid: null, name: `${r.name} Mockpatient`, identifier, sex: r.sex, age: r.age },
      deathAt: at(r.died),
      cause: r.cause,
      placeOfDeathId: r.place,
      notifiedAt: at(r.notified),
      notifiedBy: r.by,
      status: r.admitted ? 'admitted' : 'awaiting',
      admittedAt: r.admitted ? at(r.admitted) : null,
      admittedBy: r.admitted ? ATTENDANT : null,
      compartmentId: r.compartment ?? null,
      tagNumber: r.tag ?? null,
      policeCase: r.police !== undefined,
      policeReference: r.police ?? null,
      admissionNote: null,
      releasedAt: null,
      releasedBy: null,
      collector: null,
      permitNumber: null,
      policeCleared: null,
      releaseNote: null,
    };
    if (r.n === 11) {
      return {
        ...body,
        status: 'released',
        releasedAt: at([-1, '14:00']),
        releasedBy: ATTENDANT,
        collector: { name: 'Mwajuma Mockrelative', relationshipId: ciel(1528), relationshipOther: null, idNumber: 'MOCKID-55012', phone: '0700 000 111' },
        permitNumber: 'BP-MOCK-0091',
      };
    }
    if (r.n === 12) {
      return {
        ...body,
        status: 'released',
        releasedAt: at([-8, '10:00']),
        releasedBy: ATTENDANT,
        collector: { name: 'Esther Mockrelative', relationshipId: ciel(5617), relationshipOther: null, idNumber: 'MOCKID-40877', phone: '+254700000222' },
        permitNumber: 'BP-MOCK-0088',
        policeCleared: true,
        releaseNote: 'Police inquiry closed.',
      };
    }
    return body;
  });
}
