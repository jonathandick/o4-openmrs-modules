// The module's start file. routes.json names what it adds to a site: an entry in the patient
// chart's left menu, the chart it opens in the chart's main area, and the entry form that opens in
// O3's side panel. An O4 module has no start function: its set-up runs when this file is loaded.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { ChartEntry } from './screens/chart-entry.tsx';
import { CriticalCare } from './screens/critical-care.tsx';
import { EntryWorkspace } from './screens/entry-panel.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/critical-care-chart';

defineConfigSchema(moduleName, configSchema);

// The framework asks each module for its translations by file name, for example "./en.json".
export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

const options = { featureName: 'critical-care-chart', moduleName };

/** The entry in the patient chart's left menu. */
export const criticalCareChartEntry = getSyncLifecycle(ChartEntry, options);

/** "Record observations": the form, in the patient chart's side panel. */
export const criticalCareChartEntryWorkspace = getSyncLifecycle(EntryWorkspace, options);

/** The chart, drawn in the chart's main area. The chart hands it the patient. */
export const criticalCareChartRecord = getSyncLifecycle(CriticalCare, options);
