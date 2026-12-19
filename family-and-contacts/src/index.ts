// The module's start file. routes.json names what it adds to a site: an entry in the patient
// chart's left menu, the Family and contacts page it opens, and two forms in the chart's side panel.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { ChartEntry } from './screens/chart-entry.tsx';
import { FamilyAndContacts } from './screens/family-and-contacts.tsx';
import { AddWorkspace, EndWorkspace } from './screens/workspaces.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/family-and-contacts';

defineConfigSchema(moduleName, configSchema);

export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

const options = { featureName: 'family-and-contacts', moduleName };

export const familyAndContactsChartEntry = getSyncLifecycle(ChartEntry, options);
export const familyAndContactsPage = getSyncLifecycle(FamilyAndContacts, options);
/** "Add a contact" and "End a relationship", told which relationship by their props. */
export const familyAndContactsAddWorkspace = getSyncLifecycle(AddWorkspace, options);
export const familyAndContactsEndWorkspace = getSyncLifecycle(EndWorkspace, options);
