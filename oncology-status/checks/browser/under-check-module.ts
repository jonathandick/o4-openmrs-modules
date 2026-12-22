// `check:module` serves the site at its own address (O4_MODULE_SITE_URL) and runs these checks from the
// foundation's folder, where the search for the settings file upwards finds nothing. This points them at both.
// It is imported first by playwright.config.ts, before support.ts reads the names. Run by hand, it does nothing.
import { fileURLToPath } from 'node:url';

const site = process.env['O4_MODULE_SITE_URL'];
if (site) {
  process.env['ONC_SITE_URL'] ??= site;
  process.env['ONC_SETTINGS'] ??= fileURLToPath(new URL('../../test-backend/site-settings.json', import.meta.url));
}
