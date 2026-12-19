// The module's start file. routes.json names what it adds to a site: the Dispensing page of its own (`o4Routes`) with
// its link in the app menu, and "Dispensing" in the patient chart with the page it opens.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { ChartEntry } from './screens/chart-entry.tsx';
import { ChartPage } from './screens/chart-page.tsx';
import { DispensingPage } from './screens/dispensing-page.tsx';
import { AppMenuLink } from './screens/menu-link.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/pharmacy-dispensing';

defineConfigSchema(moduleName, configSchema);

// The framework asks each module for its translations by file name, for example "./en.json".
export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

const options = { featureName: 'pharmacy-dispensing', moduleName };

/** The Dispensing page, at `/openmrs/spa/pharmacy-dispensing`. */
export const dispensingPage = DispensingPage;

export const dispensingAppMenuLink = getSyncLifecycle(AppMenuLink, options);
export const dispensingChartEntry = getSyncLifecycle(ChartEntry, options);
export const dispensingChartPage = getSyncLifecycle(ChartPage, options);
