// The module's settings (spec, "Settings"). Every one has a default, so no site sees a missing-settings page.
import { Type } from '@openmrs/esm-framework';
import { DEFAULT_SETTINGS } from './clinical/defaults.ts';

export type { MortuarySettings as Settings } from './clinical/defaults.ts';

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
  compartments: list(
    'The mortuary compartments, in display order, with how many bodies each holds. Placeholders: a site sets its own.',
    {
      id: { _type: Type.String, _description: 'The compartment id.' },
      name: { _type: Type.String, _description: 'The name shown.' },
      capacity: { _type: Type.Number, _description: 'How many bodies it holds, a whole number from 0.' },
    },
    DEFAULT_SETTINGS.compartments,
  ),
  placesOfDeath: list('The places of death offered at admission.', idLabel, DEFAULT_SETTINGS.placesOfDeath),
  relationships: list("The collector's relationship to the deceased, as offered at release.", idLabel, DEFAULT_SETTINGS.relationships),
  otherRelationship: { _type: Type.String, _default: DEFAULT_SETTINGS.otherRelationship, _description: 'The id in relationships that needs words.' },
  requireBurialPermit: { _type: Type.Boolean, _default: DEFAULT_SETTINGS.requireBurialPermit, _description: 'Whether a release needs a burial permit number.' },
};
