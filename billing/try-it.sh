#!/bin/sh
# Builds the full reference site of the O4 foundation with this module and serves it, for a look by hand
# against the Docker test backend. Run from anywhere:
#
#   billing/try-it.sh <folder of the O4 foundation's checkout>
#
# It needs the foundation's checkout with its test backend up (scripts/openmrs-wait.sh there), `npm ci` and
# `npm run site-full:install` done in it. It first makes the payment modes and the five made-up services the
# module needs (test-backend/set-up.mjs; safe to run again). Then open http://localhost:4300/openmrs/spa and
# log in as the test backend's admin; the cashier page is "Cashier" in the app menu, and "Bills" is in a
# patient's chart.
set -eu
o4="${1:?give the folder of the O4 foundation checkout}"
here="$(cd "$(dirname "$0")" && pwd)"
test_backend="$here/test-backend"

# 1. The payment modes and services (safe to run again).
node "$test_backend/set-up.mjs"

# 2. The full site with this module, told to load the module's settings as well.
cd "$o4"
node packages/assemble/bin/o4-assemble.js build --site sites/reference-48 \
  --o4-package "@o4-modules/billing=$here" \
  --config-url /openmrs/spa/site-config.json \
  --config-url /openmrs/spa/billing.config.json
cp "$test_backend/site-settings.json" sites/reference-48/dist/billing.config.json

# 3. Serve it.
PORT="${PORT:-4300}" npm run site-full:serve
