// The module's start file. routes.json names what it adds to a site: an entry in the patient
// chart's left menu, the Nutrition page that entry opens in the chart's main area, and three forms
// in the chart's side panel. All are pieces handed to O3's framework the way an O3 module hands
// its own.
//
// An O4 module has no start function: its one-time set-up (declaring its settings) runs when this
// file is first loaded.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { ChartEntry } from './screens/chart-entry.tsx';
import { Nutrition } from './screens/nutrition.tsx';
import { AdmitWorkspace, DischargeWorkspace, VisitWorkspace } from './screens/workspaces.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/nutrition-followup';

defineConfigSchema(moduleName, configSchema);

// The framework asks each module for its translations by file name, for example "./en.json".
export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

const options = { featureName: 'nutrition-followup', moduleName };

/** The entry in the patient chart's left menu. The address word is the one in routes.json. */
export const nutritionChartEntry = getSyncLifecycle(ChartEntry, options);

/** The page, drawn by the chart in its main area. The chart hands it the patient. */
export const nutritionPage = getSyncLifecycle(Nutrition, options);

/** "Admit", "Record a visit" and "Discharge", in the patient chart's side panel. */
export const nutritionAdmitWorkspace = getSyncLifecycle(AdmitWorkspace, options);
export const nutritionVisitWorkspace = getSyncLifecycle(VisitWorkspace, options);
export const nutritionDischargeWorkspace = getSyncLifecycle(DischargeWorkspace, options);
