// The settings' defaults (spec, "Settings"). Pure data, so the data folder and the tests can use them
// without the framework. Concept ids are CIEL's, padded with "A"s to 36 characters.
import type { Option, Theatre } from './types.ts';

const ciel = (n: number) => String(n).padEnd(36, 'A');

export interface TheatreSettings {
  theatres: Theatre[];
  electiveDays: number[];
  lateStartMinutes: number;
  minDurationMinutes: number;
  maxDurationMinutes: number;
  defaultDurationMinutes: number;
  procedures: Option[];
  anaesthesiaTypes: Option[];
  stopReasons: Option[];
  otherReason: string;
}

export const OTHER_REASON = ciel(5622);

export const DEFAULT_SETTINGS: TheatreSettings = {
  theatres: [
    { id: 'T1', name: 'Theatre 1', opens: '08:00', closes: '17:00' },
    { id: 'T2', name: 'Theatre 2', opens: '08:00', closes: '17:00' },
    { id: 'MT', name: 'Minor theatre', opens: '08:00', closes: '13:00' },
  ],
  electiveDays: [1, 2, 3, 4, 5],
  lateStartMinutes: 30,
  minDurationMinutes: 15,
  maxDurationMinutes: 720,
  defaultDurationMinutes: 60,
  procedures: [
    { id: ciel(161768), label: 'Appendectomy' },
    { id: ciel(1171), label: 'Cesarean section' },
    { id: ciel(163961), label: 'Debridement of skin wound' },
    { id: ciel(159739), label: 'Emergency caesarean section' },
    { id: ciel(161789), label: 'Exploratory laparotomy' },
    { id: ciel(161865), label: 'Extraction of cataract' },
    { id: ciel(159728), label: 'Manual vacuum aspiration' },
    { id: ciel(162014), label: 'Open reduction of fracture of shaft of femur with internal fixation' },
    { id: ciel(161791), label: 'Repair of inguinal hernia' },
    { id: ciel(161830), label: 'Total abdominal hysterectomy' },
    { id: ciel(1472), label: 'Tubal ligation procedure' },
  ],
  anaesthesiaTypes: [
    { id: ciel(161909), label: 'General' },
    { id: ciel(160326), label: 'Spinal' },
    { id: ciel(161912), label: 'Epidural' },
    { id: ciel(161914), label: 'Local' },
    { id: ciel(164244), label: 'Sedation' },
  ],
  stopReasons: [
    { id: ciel(164143), label: 'Patient did not attend' },
    { id: ciel(127750), label: 'Patient declined' },
    { id: ciel(168353), label: 'Patient not fit for surgery' },
    { id: ciel(165386), label: 'Equipment not available' },
    { id: ciel(165183), label: 'Supplies not available' },
    { id: 'THEATRE-TIME-RAN-OUT', label: 'Theatre time ran out' },
    { id: OTHER_REASON, label: 'Other' },
  ],
  otherReason: OTHER_REASON,
};

export { ciel };
