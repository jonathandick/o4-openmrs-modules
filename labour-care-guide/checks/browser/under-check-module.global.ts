// The checks read the test site's settings at `labour-care.config.json`, and change them there for some
// scenarios. `check:module` builds the site to read them at `o4-module-site-settings.json`. Before the
// scenarios, this gives the site it built the name the checks use, as `try-it.sh` does by hand. It changes
// only the command's own scratch build (the folder `dist` beside its copy of the module), which is made
// anew on every run. Run by hand, it does nothing.
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const served = 'o4-module-site-settings.json';
const expected = 'labour-care.config.json';

export default function useTheSettingsName(): void {
  const copy = process.env['O4_MODULE_COPY'];
  if (!copy) return;
  const dist = join(copy, '..', 'dist');
  if (!existsSync(join(dist, served))) throw new Error(`No ${served} in ${dist}: check:module has changed how it serves settings`);
  let renamed = 0;
  for (const name of readdirSync(dist).filter((n) => n.endsWith('.js'))) {
    const file = join(dist, name);
    const text = readFileSync(file, 'utf8');
    if (!text.includes(served)) continue;
    writeFileSync(file, text.replaceAll(served, expected));
    renamed += 1;
  }
  if (renamed === 0) throw new Error(`The site built in ${dist} does not name ${served}`);
  copyFileSync(join(dist, served), join(dist, expected));
}
