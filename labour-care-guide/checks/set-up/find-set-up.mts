// Where the check of the test set-up (scenario 72) finds the set-up and the test site's settings: the
// module's own test-backend/ folder. Imported by ../clinical/answers.mts, so it is read before the check
// looks for LCG_SETUP_DIR. A folder named in LCG_SETUP_DIR still wins.
import { fileURLToPath } from 'node:url';

process.env['LCG_SETUP_DIR'] ??= fileURLToPath(new URL('../../test-backend', import.meta.url));
