// The module's start file. routes.json names what it adds to a site: an entry in the patient
// chart's left menu, the Medication administration page it opens, and the form that records a
// dose in the chart's side panel.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { ChartEntry } from './screens/chart-entry.tsx';
import { MarPage } from './screens/mar-page.tsx';
import { DoseWorkspace } from './screens/dose-workspace.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/medication-administration-record';

defineConfigSchema(moduleName, configSchema);

export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

const options = { featureName: 'medication-administration-record', moduleName };

export const marChartEntry = getSyncLifecycle(ChartEntry, options);
export const marPage = getSyncLifecycle(MarPage, options);
export const marDoseWorkspace = getSyncLifecycle(DoseWorkspace, options);
