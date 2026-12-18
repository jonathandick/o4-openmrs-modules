// The module's start file. routes.json names what it adds to a site: an entry in the patient
// chart's left menu, and the labour care record that entry opens in the chart's main area. Both
// are pieces handed to O3's framework the way an O3 module hands its own.
//
// An O4 module has no start function: its one-time set-up (declaring its settings) runs when
// this file is first loaded.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { ChartEntry } from './screens/chart-entry.tsx';
import { EntryWorkspace } from './screens/entry-panel.tsx';
import { LabourCare } from './screens/labour-care.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/labour-care';

defineConfigSchema(moduleName, configSchema);

// The framework asks each module for its translations by file name, for example "./en.json".
export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

const options = { featureName: 'labour-care', moduleName };

/** The entry in the patient chart's left menu. The address word is the one in routes.json. */
export const labourCareChartEntry = getSyncLifecycle(ChartEntry, options);

/** "Record observations": the form, in the patient chart's side panel (a workspace of O3's). */
export const labourCareEntryWorkspace = getSyncLifecycle(EntryWorkspace, options);

/** The record, drawn by the chart in its main area. The chart hands it the patient. */
export const labourCareRecord = getSyncLifecycle(LabourCare, options);
