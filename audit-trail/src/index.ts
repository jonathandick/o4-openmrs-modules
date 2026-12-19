// The module's start file. routes.json names what it adds to a site: a page of its own
// (`o4Routes`) and a link to it in the app menu.
import { defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { AppMenuLink } from './screens/menu-link.tsx';
import { AuditPage } from './screens/page.tsx';
import { configSchema } from './settings.ts';

export const moduleName = '@o4-modules/audit-trail';

defineConfigSchema(moduleName, configSchema);

export function importTranslation(file: string) {
  if (file === './en.json') return import('../translations/en.json');
  return Promise.reject(new Error(`${moduleName} has no translation file ${file}`));
}

/** The page, at `/openmrs/spa/audit-trail`. */
export const auditTrailPage = AuditPage;

/** "Audit trail" in the app menu. */
export const auditTrailAppMenuLink = getSyncLifecycle(AppMenuLink, {
  featureName: 'audit-trail-app-menu-link',
  moduleName,
});
