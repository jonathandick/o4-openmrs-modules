// `check:module` serves the site at its own address (O4_MODULE_SITE_URL). This points the checks at it.
// It is imported first by playwright.config.ts, before support.ts reads the name. Run by hand, it does nothing.
const site = process.env['O4_MODULE_SITE_URL'];
if (site) process.env['LCG_SITE_URL'] ??= site;
