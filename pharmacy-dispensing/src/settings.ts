// The module's settings (spec, "Settings"). Every one has a default, so no site sees a missing-settings page.
import { Type } from '@openmrs/esm-framework';
import { DEFAULT_SETTINGS } from './clinical/defaults.ts';

export type { PharmacySettings as Settings } from './clinical/defaults.ts';

const text = (value: string, description: string) => ({ _type: Type.String, _default: value, _description: description });

export const configSchema = {
  expiryDays: {
    _type: Type.Number,
    _default: DEFAULT_SETTINGS.expiryDays,
    _description: 'Days after which a prescribed order is expired and cannot be dispensed. Also the period the Dispensing page lists.',
  },
  pauseReasonSetUuid: text(DEFAULT_SETTINGS.pauseReasonSetUuid, 'The concept set whose members are the reasons for pausing an order.'),
  declineReasonSetUuid: text(DEFAULT_SETTINGS.declineReasonSetUuid, 'The concept set whose members are the reasons for declining an order.'),
  substitutionTypeSetUuid: text(DEFAULT_SETTINGS.substitutionTypeSetUuid, 'The concept set whose members are the types of substitution.'),
  substitutionReasonSetUuid: text(DEFAULT_SETTINGS.substitutionReasonSetUuid, 'The concept set whose members are the reasons for substitution.'),
};
