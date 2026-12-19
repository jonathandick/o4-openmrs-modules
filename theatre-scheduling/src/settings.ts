// The module's settings (spec, "Settings"). Every one has a default, so no site sees a missing-settings page.
import { Type } from '@openmrs/esm-framework';
import { DEFAULT_SETTINGS } from './clinical/defaults.ts';

export type { TheatreSettings as Settings } from './clinical/defaults.ts';

const list = (description: string, elements: Record<string, unknown>, value: unknown) => ({
  _type: Type.Array,
  _elements: elements,
  _default: value,
  _description: description,
});

const idLabel = {
  id: { _type: Type.String, _description: 'The concept id.' },
  label: { _type: Type.String, _description: 'The text shown, since this version makes no call to the backend.' },
};

export const configSchema = {
  theatres: list(
    'The theatres, in display order, with the hours of their elective lists. Placeholders: a site sets its own.',
    {
      id: { _type: Type.String, _description: 'The theatre id.' },
      name: { _type: Type.String, _description: 'The name shown.' },
      opens: { _type: Type.String, _description: 'Opening time, HH:MM.' },
      closes: { _type: Type.String, _description: 'Closing time, HH:MM.' },
    },
    DEFAULT_SETTINGS.theatres,
  ),
  electiveDays: {
    _type: Type.Array,
    _elements: { _type: Type.Number },
    _default: DEFAULT_SETTINGS.electiveDays,
    _description: 'The weekdays of elective lists, 1 (Monday) to 7 (Sunday).',
  },
  lateStartMinutes: {
    _type: Type.Number,
    _default: DEFAULT_SETTINGS.lateStartMinutes,
    _description: 'A booked case is late this many minutes after its start. A placeholder: no source found.',
  },
  minDurationMinutes: { _type: Type.Number, _default: DEFAULT_SETTINGS.minDurationMinutes, _description: 'The shortest expected minutes accepted.' },
  maxDurationMinutes: { _type: Type.Number, _default: DEFAULT_SETTINGS.maxDurationMinutes, _description: 'The longest expected minutes accepted.' },
  defaultDurationMinutes: { _type: Type.Number, _default: DEFAULT_SETTINGS.defaultDurationMinutes, _description: "The booking form's starting expected minutes." },
  procedures: list("The booking form's list of procedures.", idLabel, DEFAULT_SETTINGS.procedures),
  anaesthesiaTypes: list('The kinds of anaesthesia offered.', idLabel, DEFAULT_SETTINGS.anaesthesiaTypes),
  stopReasons: list('The reasons a booking may be postponed or cancelled, in this order.', idLabel, DEFAULT_SETTINGS.stopReasons),
  otherReason: { _type: Type.String, _default: DEFAULT_SETTINGS.otherReason, _description: 'The id in stopReasons that needs a note.' },
};
