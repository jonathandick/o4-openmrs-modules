// The module's settings (spec, "Settings"). Every one has a default, so no site sees a
// missing-settings page.
import { Type } from '@openmrs/esm-framework';

/** CIEL concept `n` in an OpenMRS dictionary: its id padded with "A"s to 36 characters. */
const ciel = (n: number) => String(n).padEnd(36, 'A');

export interface NotDoneReason {
  id: string;
  label: string;
}

export interface Settings {
  statWaitMinutes: number;
  routineWaitHours: number;
  notDoneReasons: NotDoneReason[];
  otherReason: string;
}

/** N1: CIEL's answers to 167262 less "Unknown", with 127750 added before "Other". The module's own default; not verified. */
export const DEFAULT_REASONS: NotDoneReason[] = [
  { id: ciel(165179), label: 'Equipment failure' },
  { id: ciel(165386), label: 'Equipment not available' },
  { id: ciel(165400), label: 'Technician not available' },
  { id: ciel(127750), label: 'Refusal of treatment by patient' },
  { id: ciel(5622), label: 'Other' },
];

export const DEFAULT_SETTINGS: Settings = {
  statWaitMinutes: 60,
  routineWaitHours: 24,
  notDoneReasons: DEFAULT_REASONS,
  otherReason: ciel(5622),
};

export const configSchema = {
  statWaitMinutes: {
    _type: Type.Number,
    _default: DEFAULT_SETTINGS.statWaitMinutes,
    _description: 'A Stat order not started after this many minutes is flagged. A placeholder: a physician should set it.',
  },
  routineWaitHours: {
    _type: Type.Number,
    _default: DEFAULT_SETTINGS.routineWaitHours,
    _description:
      'A Routine order (or a Scheduled one once due) not started after this many hours is flagged. A placeholder: a physician should set it.',
  },
  notDoneReasons: {
    _type: Type.Array,
    _elements: {
      id: { _type: Type.String, _description: 'The concept id of the reason.' },
      label: { _type: Type.String, _description: 'The text shown, since this version makes no call to the backend.' },
    },
    _default: DEFAULT_REASONS,
    _description: 'The reasons an order may be marked not done, in this order.',
  },
  otherReason: {
    _type: Type.String,
    _default: DEFAULT_SETTINGS.otherReason,
    _description: 'The id in notDoneReasons that needs a note.',
  },
};
