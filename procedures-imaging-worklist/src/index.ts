// The module's start file. routes.json names what it adds to a site: a page of its own
// (`o4Routes`) and a link to it in the app menu. An O4 module has no start function: its set-up
// runs when this file is loaded.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { AppMenuLink } from './screens/menu-link.tsx';
import { WorklistPage } from './screens/page.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/procedures-imaging-worklist';

defineConfigSchema(moduleName, configSchema);

// The framework asks each module for its translations by file name, for example "./en.json".
export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

/** The page, at `/openmrs/spa/procedures-imaging`. */
export const proceduresImagingPage = WorklistPage;

/** "Procedures and imaging" in the app menu. */
export const proceduresImagingAppMenuLink = getSyncLifecycle(AppMenuLink, {
  featureName: 'procedures-imaging-worklist-app-menu-link',
  moduleName,
});
