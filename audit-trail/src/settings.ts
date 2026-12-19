// The module's settings (spec, "Settings"). One, with a default, so no site sees a missing-settings page.
import { Type } from '@openmrs/esm-framework';

export interface Settings {
  pageSize: number;
}

export const configSchema = {
  pageSize: {
    _type: Type.Number,
    _default: 25,
    _description: 'Events shown to a page (1 to 100; anything else counts as 25).',
  },
};
