// The module's start file. routes.json names what it adds to a site: the mortuary page of its own (`o4Routes`)
// with its link in the app menu, and "Mortuary" in the patient chart with the page it opens.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { ChartEntry } from './screens/chart-entry.tsx';
import { ChartPage } from './screens/chart-page.tsx';
import { ListPage } from './screens/list-page.tsx';
import { AppMenuLink } from './screens/menu-link.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/morgue';

defineConfigSchema(moduleName, configSchema);

// The framework asks each module for its translations by file name, for example "./en.json".
export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

const options = { featureName: 'morgue', moduleName };

/** The mortuary page, at `/openmrs/spa/mortuary`. */
export const mortuaryPage = ListPage;

export const mortuaryAppMenuLink = getSyncLifecycle(AppMenuLink, options);
export const mortuaryChartEntry = getSyncLifecycle(ChartEntry, options);
export const mortuaryChartPage = getSyncLifecycle(ChartPage, options);
