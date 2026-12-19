#!/bin/sh
# Builds the full reference site of the O4 foundation with this module and serves it, for a look by hand.
# Run from anywhere:
#
#   theatre-scheduling/try-it.sh <folder of the O4 foundation's checkout>
#
# It needs the foundation's checkout with its test backend up (scripts/openmrs-wait.sh there; the backend is
# needed for the login and, for the chart page, a patient), `npm ci` and `npm run site-full:install` done in
# it. Nothing is added to the test backend: every booking is mocked inside the module. Then open
# http://localhost:4300/openmrs/spa and log in as the test backend's admin; the theatre list is "Theatre list"
# in the app menu.
set -eu
o4="${1:?give the folder of the O4 foundation checkout}"
here="$(cd "$(dirname "$0")" && pwd)"
test_backend="$here/test-backend"

# 1. The full site with this module, told to load the module's settings as well.
cd "$o4"
node packages/assemble/bin/o4-assemble.js build --site sites/reference-48 \
  --o4-package "@o4-modules/theatre-scheduling=$here" \
  --config-url /openmrs/spa/site-config.json \
  --config-url /openmrs/spa/theatre-scheduling.config.json
cp "$test_backend/site-settings.json" sites/reference-48/dist/theatre-scheduling.config.json

# 2. Serve it.
PORT="${PORT:-4300}" npm run site-full:serve
