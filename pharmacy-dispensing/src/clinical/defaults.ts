// The module's settings and their defaults (spec, "Settings"). The uuids are the test backend's.
import type { Settings } from './types.ts';

export interface PharmacySettings extends Settings {
  pauseReasonSetUuid: string;
  declineReasonSetUuid: string;
  substitutionTypeSetUuid: string;
  substitutionReasonSetUuid: string;
}

export const DEFAULT_SETTINGS: PharmacySettings = {
  expiryDays: 90,
  pauseReasonSetUuid: '2462a9d7-61fb-4bf5-9359-aedecb8d03cb',
  declineReasonSetUuid: '2462a9d7-61fb-4bf5-9359-aedecb8d03cb',
  substitutionTypeSetUuid: 'b9c5bca0-d026-4245-a4d2-e4c0a8999082',
  substitutionReasonSetUuid: '2de6e1be-f2dd-4ba0-9516-8a611aa2af9b',
};
