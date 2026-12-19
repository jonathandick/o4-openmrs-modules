#!/bin/sh
# Builds the full reference site of the O4 foundation with this module and serves it, for a look by hand
# against the Docker test backend. Run from anywhere:
#
#   pharmacy-dispensing/try-it.sh <folder of the O4 foundation's checkout>
#
# It needs the foundation's checkout with its test backend up (scripts/openmrs-wait.sh there), `npm ci` and
# `npm run site-full:install` done in it. The module needs nothing added to the test backend. Then open
# http://localhost:4300/openmrs/spa and log in as the test backend's admin; the page is "Dispensing" in the app
# menu, and "Dispensing" is in a patient's chart. The prescriptions to dispense are those of patients with drug
# orders: `specs/try-backend.sh` makes one made-up patient with several (run it first for something to see).
set -eu
o4="${1:?give the folder of the O4 foundation checkout}"
here="$(cd "$(dirname "$0")" && pwd)"

# The full site with this module, told to load the module's settings as well.
cd "$o4"
node packages/assemble/bin/o4-assemble.js build --site sites/reference-48 \
  --o4-package "@o4-modules/pharmacy-dispensing=$here" \
  --config-url /openmrs/spa/site-config.json \
  --config-url /openmrs/spa/pharmacy-dispensing.config.json
cp "$here/test-backend/site-settings.json" sites/reference-48/dist/pharmacy-dispensing.config.json

PORT="${PORT:-4300}" npm run site-full:serve
