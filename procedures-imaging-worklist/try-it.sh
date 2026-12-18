#!/bin/sh
# Builds the full reference site of the O4 foundation with this module and serves it, for a look
# by hand. Run from anywhere:
#
#   procedures-imaging-worklist/try-it.sh <folder of the O4 foundation's checkout>
#
# Every order on the page is mocked inside the module: the backend is needed only for the login.
# It needs the foundation's checkout with its test backend up (scripts/openmrs-wait.sh there),
# `npm ci` and `npm run site-full:install` done in it. Then open
# http://localhost:4300/openmrs/spa and log in as the test backend's admin; the page is at
# http://localhost:4300/openmrs/spa/procedures-imaging, and "Procedures and imaging" is in the app menu.
set -eu
o4="${1:?give the folder of the O4 foundation checkout}"
here="$(cd "$(dirname "$0")" && pwd)"

# The full site with this module, told to load the module's site settings as well.
cd "$o4"
node packages/assemble/bin/o4-assemble.js build --site sites/reference-48 \
  --o4-package "@o4-modules/procedures-imaging-worklist=$here" \
  --config-url /openmrs/spa/site-config.json \
  --config-url /openmrs/spa/procedures-imaging-worklist.config.json
cp "$here/test-backend/site-settings.json" sites/reference-48/dist/procedures-imaging-worklist.config.json

# Serve it.
PORT="${PORT:-4300}" npm run site-full:serve
