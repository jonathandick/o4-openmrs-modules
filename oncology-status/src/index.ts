// The module's start file. routes.json names what it adds to a site: an entry in the patient
// chart's left menu, the Oncology status page it opens, and the four forms in the chart's side panel.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { ChartEntry } from './screens/chart-entry.tsx';
import { OncologyPage } from './screens/page.tsx';
import { CycleWorkspace, DiagnosisWorkspace, PlanWorkspace, StatusWorkspace } from './screens/workspaces.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/oncology-status';

defineConfigSchema(moduleName, configSchema);

export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

const options = { featureName: 'oncology-status', moduleName };

export const oncChartEntry = getSyncLifecycle(ChartEntry, options);
export const oncPage = getSyncLifecycle(OncologyPage, options);
export const oncDiagnosisWorkspace = getSyncLifecycle(DiagnosisWorkspace, options);
export const oncPlanWorkspace = getSyncLifecycle(PlanWorkspace, options);
export const oncCycleWorkspace = getSyncLifecycle(CycleWorkspace, options);
export const oncStatusWorkspace = getSyncLifecycle(StatusWorkspace, options);
