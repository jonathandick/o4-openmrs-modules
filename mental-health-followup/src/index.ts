// The module's start file. routes.json names what it adds to a site: an entry in the patient
// chart's left menu, the Mental health page it opens, and two forms in the chart's side panel.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { ChartEntry } from './screens/chart-entry.tsx';
import { MentalHealth } from './screens/mental-health.tsx';
import { CloseWorkspace, SessionWorkspace } from './screens/workspaces.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/mental-health-followup';

defineConfigSchema(moduleName, configSchema);

export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

const options = { featureName: 'mental-health-followup', moduleName };

export const mentalHealthChartEntry = getSyncLifecycle(ChartEntry, options);
export const mentalHealthPage = getSyncLifecycle(MentalHealth, options);
/** "Start an episode" and "Record a session", told which by their props. */
export const mentalHealthSessionWorkspace = getSyncLifecycle(SessionWorkspace, options);
export const mentalHealthCloseWorkspace = getSyncLifecycle(CloseWorkspace, options);
