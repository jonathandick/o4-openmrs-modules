// The made-up starting list (spec, "The made-up starting list"). Every person, order and value is
// invented. Times are the load time minus an offset, so waiting times are the same whatever the day.
import { addDays, shiftMinutes } from '../../clinical/time.ts';
import type { Status } from '../../clinical/status.ts';
import type { Urgency } from '../../clinical/order.ts';
import { study, type Study } from './studies.ts';

export type Kind = 'procedure' | 'imaging';

export interface Result {
  /** Imaging. */
  findings?: string;
  impression?: string;
  /** Procedure. */
  procedureNote?: string;
  /** Procedure: `none`, or `yes` with `complicationsText` saying what they were. */
  complications?: 'none' | 'yes';
  complicationsText?: string;
}

export interface Order {
  id: string;
  number: number;
  kind: Kind;
  /** The order's name (CIEL's name) and its CIEL id. */
  name: string;
  conceptId: number;
  patient: { name: string; id: string; sex: 'F' | 'M'; age: number };
  urgency: Urgency;
  scheduledDate: string | null;
  orderedAt: string;
  orderedBy: string;
  reason: string;
  status: Status;
  startedAt: string | null;
  startedBy: string | null;
  doneAt: string | null;
  doneBy: string | null;
  result: Result | null;
  notDoneAt: string | null;
  notDoneBy: string | null;
  notDoneReason: string | null;
  notDoneNote: string | null;
  study: Study | null;
}

const MIN = 1;
const H = 60;
const D = 1440;

/** The nine orders of the spec, dated from `load` (`YYYY-MM-DDTHH:MM`). */
export function seedOrders(load: string): Order[] {
  const ago = (minutes: number) => shiftMinutes(load, -minutes);
  const base = {
    scheduledDate: null,
    startedAt: null,
    startedBy: null,
    doneAt: null,
    doneBy: null,
    result: null,
    notDoneAt: null,
    notDoneBy: null,
    notDoneReason: null,
    notDoneNote: null,
    study: null,
  } as const;
  return [
    {
      ...base,
      id: 'MOCK-01',
      number: 1,
      kind: 'imaging',
      name: 'X-ray, chest',
      conceptId: 12,
      patient: { name: 'Amani Mockpatient', id: 'MOCK-1001', sex: 'F', age: 34 },
      urgency: 'STAT',
      orderedAt: ago(80 * MIN),
      orderedBy: 'Clinician Mock A',
      reason: 'Cough and fever for 5 days; suspected pneumonia',
      status: 'ordered',
    },
    {
      ...base,
      id: 'MOCK-02',
      number: 2,
      kind: 'imaging',
      name: 'Ultrasound, abdomen',
      conceptId: 845,
      patient: { name: 'Juma Mockpatient', id: 'MOCK-1002', sex: 'M', age: 52 },
      urgency: 'ROUTINE',
      orderedAt: ago(26 * H + 30),
      orderedBy: 'Clinician Mock D',
      reason: 'Right upper quadrant pain',
      status: 'ordered',
    },
    {
      ...base,
      id: 'MOCK-03',
      number: 3,
      kind: 'procedure',
      name: 'Suture wound with dressing',
      conceptId: 1934,
      patient: { name: 'Neema Mockpatient', id: 'MOCK-1003', sex: 'F', age: 19 },
      urgency: 'ROUTINE',
      orderedAt: ago(25 * MIN),
      orderedBy: 'Clinician Mock A',
      reason: 'Laceration left forearm, 3 cm',
      status: 'ordered',
    },
    {
      ...base,
      id: 'MOCK-04',
      number: 4,
      kind: 'imaging',
      name: 'Obstetric ultrasound',
      conceptId: 159618,
      patient: { name: 'Zawadi Mockpatient', id: 'MOCK-1004', sex: 'F', age: 27 },
      urgency: 'ON_SCHEDULED_DATE',
      scheduledDate: addDays(load.slice(0, 10), 4),
      orderedAt: ago(D + 23 * H + 30),
      orderedBy: 'Clinician Mock D',
      reason: 'Dating scan, 20 weeks by last period',
      status: 'ordered',
    },
    {
      ...base,
      id: 'MOCK-05',
      number: 5,
      kind: 'procedure',
      name: '12-lead electrocardiogram',
      conceptId: 161157,
      patient: { name: 'Baraka Mockpatient', id: 'MOCK-1005', sex: 'M', age: 61 },
      urgency: 'STAT',
      orderedAt: ago(18 * MIN),
      orderedBy: 'Clinician Mock A',
      reason: 'Chest pain',
      status: 'inProgress',
      startedAt: ago(10 * MIN),
      startedBy: 'Nurse Mock B',
    },
    {
      ...base,
      id: 'MOCK-06',
      number: 6,
      kind: 'imaging',
      name: 'Computed tomography scan, head',
      conceptId: 846,
      patient: { name: 'Faraji Mockpatient', id: 'MOCK-1006', sex: 'M', age: 45 },
      urgency: 'ROUTINE',
      orderedAt: ago(18 * H),
      orderedBy: 'Clinician Mock D',
      reason: 'Headache for 2 weeks',
      status: 'inProgress',
      startedAt: ago(90 * MIN),
      startedBy: 'Radiographer Mock C',
      study: study('MOCK-06', 1, 32),
    },
    {
      ...base,
      id: 'MOCK-07',
      number: 7,
      kind: 'procedure',
      name: 'Incision and drainage of abscess of skin',
      conceptId: 161659,
      patient: { name: 'Pendo Mockpatient', id: 'MOCK-1007', sex: 'F', age: 38 },
      urgency: 'ROUTINE',
      orderedAt: ago(21 * H + 30),
      orderedBy: 'Clinician Mock A',
      reason: 'Abscess right axilla',
      status: 'done',
      startedAt: ago(19 * H + 20),
      startedBy: 'Clinician Mock A',
      doneAt: ago(18 * H + 50),
      doneBy: 'Clinician Mock A',
      result: { procedureNote: 'Abscess right axilla drained, about 10 ml pus; cavity packed.', complications: 'none' },
    },
    {
      ...base,
      id: 'MOCK-08',
      number: 8,
      kind: 'imaging',
      name: 'X-ray, chest',
      conceptId: 12,
      patient: { name: 'Hamisi Mockpatient', id: 'MOCK-1008', sex: 'M', age: 8 },
      urgency: 'STAT',
      orderedAt: ago(D + 20 * H + 30),
      orderedBy: 'Clinician Mock D',
      reason: 'Fever and fast breathing',
      status: 'done',
      startedAt: ago(D + 20 * H + 10),
      startedBy: 'Radiographer Mock C',
      doneAt: ago(D + 19 * H + 45),
      doneBy: 'Radiographer Mock C',
      study: study('MOCK-08', 1, 2),
      result: {
        findings: 'Patchy opacity right lower zone. No pleural effusion. Heart size normal.',
        impression: 'Right lower lobe pneumonia.',
      },
    },
    {
      ...base,
      id: 'MOCK-09',
      number: 9,
      kind: 'procedure',
      name: 'Diagnostic lumbar puncture',
      conceptId: 169217,
      patient: { name: 'Rehema Mockpatient', id: 'MOCK-1009', sex: 'F', age: 23 },
      urgency: 'STAT',
      orderedAt: ago(13 * H + 30),
      orderedBy: 'Clinician Mock A',
      reason: 'Headache, fever and neck stiffness',
      status: 'notDone',
      notDoneAt: ago(13 * H),
      notDoneBy: 'Clinician Mock A',
      notDoneReason: 'Equipment not available',
      notDoneNote: 'No spinal needle in stock; referred to the district hospital.',
    },
  ];
}
