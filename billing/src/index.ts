// The module's start file. routes.json names what it adds to a site: the Cashier page of its own (`o4Routes`) with
// its link in the app menu, and "Bills" in the patient chart with the page it opens.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { CashierPage } from './screens/cashier-page.tsx';
import { ChartEntry } from './screens/chart-entry.tsx';
import { ChartPage } from './screens/chart-page.tsx';
import { AppMenuLink } from './screens/menu-link.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/billing';

defineConfigSchema(moduleName, configSchema);

// The framework asks each module for its translations by file name, for example "./en.json".
export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

const options = { featureName: 'billing', moduleName };

/** The Cashier page, at `/openmrs/spa/cashier`. */
export const cashierPage = CashierPage;

export const cashierAppMenuLink = getSyncLifecycle(AppMenuLink, options);
export const billsChartEntry = getSyncLifecycle(ChartEntry, options);
export const billsChartPage = getSyncLifecycle(ChartPage, options);
