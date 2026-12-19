#!/usr/bin/env bash
# The trials behind "Backend assumptions, tried" in pharmacy-dispensing.md.
#
# Run against the foundation's Docker test backend only (never a server with real patients):
#   pharmacy-dispensing/specs/try-backend.sh            # http://localhost:8080/openmrs, admin
#   OPENMRS_URL=... OPENMRS_USER=... OPENMRS_PASSWORD=... pharmacy-dispensing/specs/try-backend.sh
# Needs curl and jq. Each run makes a new made-up patient ("Madeup Disptrial<letters>") with a
# visit, an order encounter and drug orders, then tries each assumption and prints one line
# per trial: "T<n> <what was tried> -> <what the backend did>", T0 to T45. It changes nothing else.
set -uo pipefail

U="${OPENMRS_URL:-http://localhost:8080/openmrs}"
AUTH="${OPENMRS_USER:-admin}:${OPENMRS_PASSWORD:-Admin123}"
R="$U/ws/rest/v1"
F="$U/ws/fhir2/R4"
OUT=$(mktemp)
trap 'rm -f "$OUT"' EXIT

# call METHOD URL [JSON] [CONTENT-TYPE] -> prints the HTTP code; the body is left in $OUT
call() {
  local ct="${4:-application/json}"
  if [ -n "${3:-}" ]; then
    curl -s -o "$OUT" -w '%{http_code}' -u "$AUTH" -X "$1" -H "Content-Type: $ct" --data-binary "$3" "$2"
  else
    curl -s -o "$OUT" -w '%{http_code}' -u "$AUTH" -X "$1" "$2"
  fi
}
body() { jq -c "$1" "$OUT" 2>/dev/null || head -c 300 "$OUT"; }
err() { jq -r '.error.message // .issue[0].diagnostics // empty' "$OUT" 2>/dev/null | head -c 200; }
say() { printf '%s\n' "$*"; }

# ---- what the test backend holds (looked up, not assumed) --------------------------------
UNIT=1513AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA            # CIEL 1513 Tablet
ORAL=160240AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA            # CIEL 160240 Oral
DAYS=1072AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA            # CIEL 1072 Days
AMOX=a8355c83-31db-4089-a962-512e35097ef0            # drug "Amoxicillin 500mg" (concept CIEL 71160)
AMOX_OTHER=d879219a-a74d-4a4a-a893-ebeb5594c629      # drug "Amoxycilline Co 500mg" (same concept)
AMOX_250=a8b5bd1d-867a-4159-b585-13fe1bd59dce        # drug "Amoxicillin 250mg" (same concept)
PARA=dfd36a48-1946-454c-bc04-8dc7cada7120            # drug "Acetaminophen 325 mg"
IBU=a116c770-3d2e-4139-b670-45e021fede4e             # drug "Advil 400mg" (Ibuprofen)
call GET "$R/orderfrequency?v=custom:(uuid,display)&limit=50" >/dev/null
TDS=$(jq -r '.results[] | select(.display=="Thrice daily") | .uuid' "$OUT")
call GET "$R/session?v=custom:(currentProvider:(uuid))" >/dev/null
PROVIDER=$(jq -r '.currentProvider.uuid' "$OUT")
call GET "$R/location?q=Outpatient%20Clinic&v=custom:(uuid)" >/dev/null
LOC=$(jq -r '.results[0].uuid' "$OUT")
call GET "$R/location?q=Main%20Pharmacy&v=custom:(uuid)" >/dev/null
PHARMACY=$(jq -r '.results[0].uuid' "$OUT")
ORDER_ET=39da3525-afe4-45ff-8977-c53b7b359158        # encounter type "Order"
OUTPATIENT=6f0c9a92-6f24-11e3-af88-005056821db0      # care setting "Outpatient"
FACILITY_VISIT=7b0f5697-27e3-40c4-8bae-f4049abfb4ed  # visit type "Facility Visit"
DRUG_ORDER=131168f4-15f5-102d-96e4-000c29c2a5d7      # order type "Drug Order"
say "T0 looked up: frequency 'Thrice daily' $TDS, admin's provider $PROVIDER, location $LOC, pharmacy $PHARMACY"

# ---- a made-up patient with a visit, an order encounter and drug orders ------------------
letters=$(tr -dc 'a-z' </dev/urandom | head -c 6)
call POST "$R/idgen/identifiersource/8549f706-7e85-4c1d-9424-217d50a2988b/identifier" '{}' >/dev/null
ID=$(jq -r '.identifier' "$OUT")
code=$(call POST "$R/patient" "{\"person\":{\"gender\":\"F\",\"birthdate\":\"1975-06-01\",\"names\":[{\"givenName\":\"Madeup\",\"familyName\":\"Disptrial$letters\"}]},\"identifiers\":[{\"identifier\":\"$ID\",\"identifierType\":\"05a29f94-c0ed-11e2-94be-8c13b969e334\",\"location\":\"$LOC\",\"preferred\":true}]}")
PAT=$(jq -r '.uuid' "$OUT")
say "T0 made-up patient Madeup Disptrial$letters ($ID): HTTP $code"
NOW=$(date -u +%Y-%m-%dT%H:%M:%S+00:00)
EARLIER=$(date -u -d '-10 minutes' +%Y-%m-%dT%H:%M:%S+00:00)
call POST "$R/visit" "{\"patient\":\"$PAT\",\"visitType\":\"$FACILITY_VISIT\",\"location\":\"$LOC\",\"startDatetime\":\"$EARLIER\"}" >/dev/null
VISIT=$(jq -r '.uuid' "$OUT")
call POST "$R/encounter" "{\"patient\":\"$PAT\",\"encounterType\":\"$ORDER_ET\",\"location\":\"$LOC\",\"visit\":\"$VISIT\",\"encounterDatetime\":\"$EARLIER\",\"encounterProviders\":[{\"provider\":\"$PROVIDER\",\"encounterRole\":\"a0b03050-c99b-11e0-9572-0800200c9a66\"}]}" >/dev/null
ENC=$(jq -r '.uuid' "$OUT")

order() { # drug quantity refills [extra json]
  call POST "$R/order" "{\"type\":\"drugorder\",\"orderType\":\"$DRUG_ORDER\",\"patient\":\"$PAT\",\"encounter\":\"$ENC\",\"careSetting\":\"$OUTPATIENT\",\"orderer\":\"$PROVIDER\",\"drug\":\"$1\",\"dosingType\":\"org.openmrs.SimpleDosingInstructions\",\"dose\":1,\"doseUnits\":\"$UNIT\",\"route\":\"$ORAL\",\"frequency\":\"$TDS\",\"duration\":7,\"durationUnits\":\"$DAYS\",\"quantity\":$2,\"quantityUnits\":\"$UNIT\",\"numRefills\":$3,\"action\":\"NEW\"${4:-}}"
}
code=$(order "$AMOX" 21 0); O_AMOX=$(jq -r '.uuid' "$OUT"); say "T1 a drug order with quantity, unit and refills (Amoxicillin 500mg, 21 tablets) -> HTTP $code, orderNumber $(body .orderNumber)"
code=$(order "$PARA" 30 1); O_PARA=$(jq -r '.uuid' "$OUT"); say "T1 a second order in the same encounter (Acetaminophen 325 mg, 30, 1 refill) -> HTTP $code"
code=$(order "$IBU" 15 0); O_IBU=$(jq -r '.uuid' "$OUT"); say "T1 a third order (Advil 400mg, 15) -> HTTP $code"
code=$(call POST "$R/order" "{\"type\":\"drugorder\",\"orderType\":\"$DRUG_ORDER\",\"patient\":\"$PAT\",\"encounter\":\"$ENC\",\"careSetting\":\"$OUTPATIENT\",\"orderer\":\"$PROVIDER\",\"drug\":\"$AMOX_250\",\"dosingType\":\"org.openmrs.FreeTextDosingInstructions\",\"dosingInstructions\":\"one tablet when needed\",\"action\":\"NEW\"}")
O_NOQTY=$(jq -r '.uuid // empty' "$OUT"); say "T2 an outpatient drug order with no quantity -> HTTP $code $(err)"

# ---- reading prescriptions through FHIR --------------------------------------------------
code=$(call GET "$F/MedicationRequest?encounter=$ENC&_revinclude=MedicationDispense:prescription&_include=MedicationRequest:encounter")
say "T3 MedicationRequest by encounter, with its encounter and dispenses -> HTTP $code, $(body '[.entry[].resource.resourceType] | group_by(.) | map({(.[0]): length}) | add')"
jq -c --arg id "$O_AMOX" '.entry[].resource | select(.id==$id) | {status, intent, medicationReference, requester:.requester.display, quantity:.dispenseRequest.quantity, refills:.dispenseRequest.numberOfRepeatsAllowed, validity:.dispenseRequest.validityPeriod, dosage:.dosageInstruction[0].text, timing:.dosageInstruction[0].timing.code.text, route:.dosageInstruction[0].route.text, dose:.dosageInstruction[0].doseAndRate[0].doseQuantity, ext:.extension}' "$OUT" | sed 's/^/T3   amoxicillin request: /'
jq -c '.entry[].resource | select(.resourceType=="Encounter") | {period, subject: .subject.display, location: .location[0].location.display}' "$OUT" | sed 's/^/T3   encounter: /'
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&date=ge$(date -u -d '-1 day' +%Y-%m-%d)&status=ACTIVE&_count=100")
say "T4 Encounter?_query=encountersWithMedicationRequests, status ACTIVE, since yesterday -> HTTP $code, total $(body .total), ours included: $(jq --arg e "$ENC" '[.entry[]?.resource | select(.resourceType=="Encounter" and .id==$e)] | length' "$OUT")"
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&patientSearchTerm=Disptrial$letters&_count=100")
say "T4 the same, by patient name -> HTTP $code, total $(body .total), resource types $(body '[.entry[]?.resource.resourceType] | group_by(.) | map({(.[0]): length}) | add')"
code=$(call GET "$F/MedicationRequest?patient=$PAT&_count=100")
say "T5 MedicationRequest by patient -> HTTP $code, total $(body .total)"

# ---- dispensing ------------------------------------------------------------------------
dispense() { # status medicationRef requestId quantity [extra json]
  local q=""; [ -n "${4:-}" ] && q=",\"quantity\":{\"value\":$4,\"code\":\"$UNIT\"}"
  call POST "$F/MedicationDispense" "{\"resourceType\":\"MedicationDispense\",\"status\":\"$1\",\"authorizingPrescription\":[{\"reference\":\"MedicationRequest/$3\"}],\"medicationReference\":{\"reference\":\"Medication/$2\"},\"subject\":{\"reference\":\"Patient/$PAT\"},\"performer\":[{\"actor\":{\"reference\":\"Practitioner/$PROVIDER\"}}],\"location\":{\"reference\":\"Location/$PHARMACY\"},\"whenHandedOver\":\"$NOW\",\"whenPrepared\":\"$NOW\"$q${5:-}}" "application/fhir+json"
}
code=$(dispense completed "$AMOX" "$O_AMOX" 10 ",\"dosageInstruction\":[{\"text\":\"1 tablet thrice daily for 7 days\"}]")
D1=$(jq -r '.id // empty' "$OUT")
say "T6 a part dispense (10 of 21) as MedicationDispense, completed -> HTTP $code, read back $(body '{status, quantity, whenHandedOver, performer: .performer[0].actor.display, location: .location.display, med: .medicationReference.display, rx: .authorizingPrescription[0].reference}')"
code=$(dispense completed "$AMOX_OTHER" "$O_AMOX" 11 ",\"substitution\":{\"wasSubstituted\":true,\"type\":{\"coding\":[{\"code\":\"$(curl -s -u "$AUTH" "$R/concept?source=CIEL&code=167859&v=custom:(setMembers:(uuid,display))" | jq -r '.results[0].setMembers[] | select(.display=="Generic composition substitution") | .uuid')\"}]},\"reason\":[{\"coding\":[{\"code\":\"$(curl -s -u "$AUTH" "$R/concept?source=CIEL&code=167862&v=custom:(setMembers:(uuid,display))" | jq -r '.results[0].setMembers[] | select(.display=="Supplies not available") | .uuid')\"}]}]}")
D2=$(jq -r '.id // empty' "$OUT")
say "T7 the rest (11) as another drug of the same concept, with a substitution type and reason -> HTTP $code, read back $(body '{med: .medicationReference.display, substitution}')"
code=$(dispense completed "$AMOX_OTHER" "$O_AMOX" 1 ",\"substitution\":{\"wasSubstituted\":true}")
say "T8 a substitution with no type and no reason -> HTTP $code $(err)"
code=$(dispense completed "$AMOX_OTHER" "$O_AMOX" 1)
D3=$(jq -r '.id // empty' "$OUT")
say "T8 another drug with no substitution at all -> HTTP $code, read back substitution $(body .substitution)"
code=$(dispense completed "$IBU" "$O_AMOX" 1)
say "T9 a drug of another concept (Advil) against the amoxicillin order -> HTTP $code $(err)"
code=$(dispense completed "$AMOX" "$O_AMOX" 500)
say "T10 a quantity far above what was ordered (500 of 21, after 22 already) -> HTTP $code $(err)"
code=$(dispense completed "$AMOX" "$O_AMOX" 0); say "T10 a quantity of 0 -> HTTP $code $(err)"
code=$(dispense completed "$AMOX" "$O_AMOX" -3); say "T10 a quantity of -3 -> HTTP $code $(err)"
code=$(dispense completed "$AMOX" "$O_AMOX" 2.5); say "T10 a quantity of 2.5 -> HTTP $code, read back $(body .quantity.value)"
code=$(dispense completed "$AMOX" "$O_AMOX" ""); say "T11 a completed dispense with no quantity -> HTTP $code $(err)"
code=$(call POST "$F/MedicationDispense" "{\"resourceType\":\"MedicationDispense\",\"status\":\"completed\",\"authorizingPrescription\":[{\"reference\":\"MedicationRequest/$O_PARA\"}],\"medicationReference\":{\"reference\":\"Medication/$PARA\"},\"subject\":{\"reference\":\"Patient/$PAT\"},\"quantity\":{\"value\":5,\"code\":\"$UNIT\"},\"whenHandedOver\":\"$NOW\"}" "application/fhir+json")
say "T11 a dispense with no performer and no location -> HTTP $code $(err), performer read back $(body .performer)"
FUTURE=$(date -u -d '+3 days' +%Y-%m-%dT%H:%M:%S+00:00)
code=$(call POST "$F/MedicationDispense" "{\"resourceType\":\"MedicationDispense\",\"status\":\"completed\",\"authorizingPrescription\":[{\"reference\":\"MedicationRequest/$O_PARA\"}],\"medicationReference\":{\"reference\":\"Medication/$PARA\"},\"subject\":{\"reference\":\"Patient/$PAT\"},\"quantity\":{\"value\":1,\"code\":\"$UNIT\"},\"whenHandedOver\":\"$FUTURE\"}" "application/fhir+json")
D_FUT=$(jq -r '.id // empty' "$OUT")
say "T12 a dispense handed over 3 days in the future -> HTTP $code $(err)"
[ -n "$D_FUT" ] && call DELETE "$F/MedicationDispense/$D_FUT" >/dev/null && say "T12   (deleted again: HTTP $(call DELETE "$F/MedicationDispense/$D_FUT"))"
code=$(call POST "$F/MedicationDispense" "{\"resourceType\":\"MedicationDispense\",\"status\":\"completed\",\"medicationReference\":{\"reference\":\"Medication/$PARA\"},\"subject\":{\"reference\":\"Patient/$PAT\"},\"quantity\":{\"value\":1,\"code\":\"$UNIT\"},\"whenHandedOver\":\"$NOW\"}" "application/fhir+json")
say "T13 a dispense with no prescription -> HTTP $code $(err)"

# ---- pausing and closing (declining) ---------------------------------------------------
call GET "$R/concept?source=CIEL&code=168099&v=custom:(setMembers:(uuid,display))" >/dev/null
R_UNAVAIL=$(jq -r '.results[0].setMembers[] | select(.display=="Medications unavailable") | .uuid' "$OUT")
R_CLARIFY=$(jq -r '.results[0].setMembers[] | select(.display=="Prescription/request requires clarification") | .uuid' "$OUT")
code=$(dispense on-hold "$IBU" "$O_IBU" "" ",\"statusReasonCodeableConcept\":{\"coding\":[{\"code\":\"$R_CLARIFY\"}]}")
say "T14 a pause: MedicationDispense on-hold with a reason (CIEL 168099 member) -> HTTP $code, read back $(body '{status, statusReasonCodeableConcept, quantity}')"
code=$(dispense on-hold "$IBU" "$O_IBU" "")
say "T15 a pause with no reason -> HTTP $code $(err)"
code=$(dispense declined "$PARA" "$O_PARA" "" ",\"statusReasonCodeableConcept\":{\"coding\":[{\"code\":\"$R_UNAVAIL\"}]}")
say "T16 a close: MedicationDispense declined with a reason -> HTTP $code, read back $(body '{status, reason: .statusReasonCodeableConcept.coding[0].display}')"
code=$(dispense completed "$PARA" "$O_PARA" 3)
say "T17 a dispense after the order was closed (declined) -> HTTP $code $(err)"
code=$(dispense on-hold "$IBU" "$O_IBU" "" ",\"statusReasonCodeableConcept\":{\"coding\":[{\"code\":\"$DAYS\"}]}")
say "T18 a pause whose reason is not in the value set (CIEL 1072 Days) -> HTTP $code $(err)"

# ---- the order's fulfiller status ------------------------------------------------------
fs() { call PATCH "$F/MedicationRequest/$1" "{\"extension\":[{\"url\":\"http://fhir.openmrs.org/ext/medicationrequest/fulfillerstatus\",\"valueCode\":\"$2\"}]}" "application/merge-patch+json"; }
code=$(fs "$O_IBU" ON_HOLD); say "T19 PATCH the request's fulfiller status to ON_HOLD -> HTTP $code $(err)"
call GET "$F/MedicationRequest/$O_IBU" >/dev/null; say "T19   read back extension $(body .extension) status $(body .status)"
call GET "$R/order/$O_IBU?v=custom:(fulfillerStatus,fulfillerComment)" >/dev/null; say "T19   through REST: $(body .)"
code=$(fs "$O_PARA" DECLINED); say "T19 PATCH fulfiller status DECLINED -> HTTP $code"
code=$(fs "$O_AMOX" COMPLETED); say "T19 PATCH fulfiller status COMPLETED -> HTTP $code"
call GET "$F/MedicationRequest/$O_AMOX" >/dev/null; say "T20   a request with fulfiller status COMPLETED reads status $(body .status)"
code=$(fs "$O_IBU" nonsense); say "T19 PATCH fulfiller status 'nonsense' -> HTTP $code $(err)"
code=$(call GET "$F/MedicationRequest?patient=$PAT&fulfillerStatus=ON_HOLD"); say "T21 MedicationRequest search by fulfillerStatus=ON_HOLD -> HTTP $code, total $(body .total) $(err)"
code=$(call GET "$F/MedicationRequest?patient=$PAT&status=active"); say "T21 MedicationRequest search status=active -> HTTP $code, total $(body .total) $(err)"
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&patientSearchTerm=Disptrial$letters&status=ACTIVE&_count=100")
say "T21 encountersWithMedicationRequests status ACTIVE after one request completed -> HTTP $code, MedicationRequests $(body '[.entry[]?.resource | select(.resourceType=="MedicationRequest")] | length')"

# ---- a clinician's stop, and a dispense on a stopped order ------------------------------
code=$(call POST "$R/order" "{\"type\":\"drugorder\",\"action\":\"DISCONTINUE\",\"previousOrder\":\"$O_IBU\",\"patient\":\"$PAT\",\"encounter\":\"$ENC\",\"careSetting\":\"$OUTPATIENT\",\"orderer\":\"$PROVIDER\",\"drug\":\"$IBU\",\"concept\":\"77897AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\",\"orderReasonNonCoded\":\"made-up reason for a trial\"}")
O_DC=$(jq -r '.uuid // empty' "$OUT")
say "T22 discontinue the ibuprofen order through REST -> HTTP $code $(err)"
call GET "$F/MedicationRequest/$O_IBU" >/dev/null; say "T22   the stopped order reads status $(body .status)"
[ -n "$O_DC" ] && { call GET "$F/MedicationRequest/$O_DC" >/dev/null; say "T22   its DISCONTINUE order reads as a MedicationRequest: status $(body .status) intent $(body .intent) $(err)"; }
call GET "$F/MedicationRequest?encounter=$ENC" >/dev/null; say "T22   MedicationRequest by encounter now lists $(body '[.entry[]?.resource | {id, status}]')"
code=$(dispense completed "$IBU" "$O_IBU" 5); say "T23 a dispense on the stopped order -> HTTP $code $(err)"

# ---- an old order (expiry) -------------------------------------------------------------
OLD=$(date -u -d '-120 days' +%Y-%m-%dT%H:%M:%S+00:00)
call POST "$R/visit" "{\"patient\":\"$PAT\",\"visitType\":\"$FACILITY_VISIT\",\"location\":\"$LOC\",\"startDatetime\":\"$OLD\",\"stopDatetime\":\"$(date -u -d '-119 days' +%Y-%m-%dT%H:%M:%S+00:00)\"}" >/dev/null
OLDVISIT=$(jq -r '.uuid' "$OUT")
call POST "$R/encounter" "{\"patient\":\"$PAT\",\"encounterType\":\"$ORDER_ET\",\"location\":\"$LOC\",\"visit\":\"$OLDVISIT\",\"encounterDatetime\":\"$OLD\",\"encounterProviders\":[{\"provider\":\"$PROVIDER\",\"encounterRole\":\"a0b03050-c99b-11e0-9572-0800200c9a66\"}]}" >/dev/null
OLDENC=$(jq -r '.uuid' "$OUT")
code=$(call POST "$R/order" "{\"type\":\"drugorder\",\"orderType\":\"$DRUG_ORDER\",\"patient\":\"$PAT\",\"encounter\":\"$OLDENC\",\"careSetting\":\"$OUTPATIENT\",\"orderer\":\"$PROVIDER\",\"drug\":\"$PARA\",\"dosingType\":\"org.openmrs.SimpleDosingInstructions\",\"dose\":1,\"doseUnits\":\"$UNIT\",\"route\":\"$ORAL\",\"frequency\":\"$TDS\",\"duration\":7,\"durationUnits\":\"$DAYS\",\"quantity\":21,\"quantityUnits\":\"$UNIT\",\"numRefills\":0,\"dateActivated\":\"$OLD\",\"action\":\"NEW\"}")
O_OLD=$(jq -r '.uuid // empty' "$OUT")
say "T24 an order dated 120 days ago (dateActivated in the past) -> HTTP $code $(err)"
[ -n "$O_OLD" ] && { call GET "$F/MedicationRequest/$O_OLD" >/dev/null; say "T24   reads status $(body .status), validity $(body .dispenseRequest.validityPeriod), authoredOn $(body .authoredOn)"; }
code=$(dispense completed "$PARA" "${O_OLD:-x}" 3); say "T24 a dispense on that old order -> HTTP $code $(err)"
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&patientSearchTerm=Disptrial$letters&status=ACTIVE&date=ge$(date -u -d '-90 days' +%Y-%m-%d)&_count=100")
say "T24 the list query with date=ge(90 days ago) -> encounters $(body '[.entry[]?.resource | select(.resourceType=="Encounter") | .id]'), old one included: $(jq --arg e "$OLDENC" '[.entry[]?.resource | select(.id==$e)] | length' "$OUT")"

# ---- the record of what was dispensed --------------------------------------------------
code=$(call GET "$F/MedicationDispense?patient=$PAT&_count=100")
say "T25 MedicationDispense by patient -> HTTP $code, total $(body .total), statuses $(body '[.entry[]?.resource.status]')"
jq -c '.entry[0].resource | {id, status, whenHandedOver, recorded: [.extension[]? | select(.url|test("recorded")) | .valueDateTime], performer: .performer[0].actor.display, location: .location.display, med: .medicationReference.display, rx: .authorizingPrescription[0].reference, quantity}' "$OUT" | sed 's/^/T25   first entry: /'
code=$(call GET "$F/MedicationDispense?prescription=$O_AMOX"); say "T25 MedicationDispense by prescription -> HTTP $code, total $(body .total)"
code=$(call GET "$F/MedicationDispense?patient=$PAT&_sort=-whenHandedOver"); say "T25 sorted by whenHandedOver -> HTTP $code $(err)"
code=$(call GET "$R/medicationdispense?patient=$PAT&v=custom:(uuid,status,quantity,drug:(display),dateDispensed)"); say "T26 REST medicationdispense by patient -> HTTP $code, $(body '[.results[]? | .status] | length') records"
code=$(call GET "$F/Medication/$AMOX"); say "T27 FHIR Medication for a drug -> HTTP $code, code $(body '[.code.coding[] | {system, code, display}] | .[0:2]')"
code=$(call GET "$F/Medication?code=71160AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA&_count=100"); say "T27 Medications of the same concept (the formulations a substitution may choose) -> HTTP $code, $(body '[.entry[]?.resource.code.text // .entry[]?.resource.id] | length') found"
[ -n "$D3" ] && { code=$(call PUT "$F/MedicationDispense/$D3" "$(curl -s -u "$AUTH" "$F/MedicationDispense/$D3" | jq -c '.quantity.value=2')" "application/fhir+json"); say "T28 editing a dispense (PUT) -> HTTP $code"; }
[ -n "$D3" ] && { code=$(call DELETE "$F/MedicationDispense/$D3"); say "T28 deleting a dispense -> HTTP $code"; }

# ---- what the prescriptions list returns as orders end -----------------------------------
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&patientSearchTerm=Disptrial$letters&_count=100")
say "T29 the list query after dispenses, no status -> HTTP $code, total $(body .total), resource types $(body '[.entry[]?.resource.resourceType] | group_by(.) | map({(.[0]): length}) | add')"
code=$(fs "$O_PARA" DECLINED); call GET "$F/MedicationRequest/$O_PARA" >/dev/null; say "T30 a request with fulfiller status DECLINED reads status $(body .status)"
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&patientSearchTerm=Disptrial$letters&status=ACTIVE&_count=100")
say "T31 status ACTIVE when the encounter's orders are completed, declined (still reads active) and cancelled -> encounters $(body '[.entry[]?.resource | select(.resourceType=="Encounter") | .id] | length')"
pastorder() { # days-ago drug duration-json; sets PENC (the encounter) and PCODE (the order's HTTP code)
  local d; d=$(date -u -d "-$1 days" +%Y-%m-%dT%H:%M:%S+00:00)
  call POST "$R/encounter" "{\"patient\":\"$PAT\",\"encounterType\":\"$ORDER_ET\",\"location\":\"$LOC\",\"encounterDatetime\":\"$d\",\"encounterProviders\":[{\"provider\":\"$PROVIDER\",\"encounterRole\":\"a0b03050-c99b-11e0-9572-0800200c9a66\"}]}" >/dev/null
  PENC=$(jq -r '.uuid' "$OUT")
  PCODE=$(call POST "$R/order" "{\"type\":\"drugorder\",\"orderType\":\"$DRUG_ORDER\",\"patient\":\"$PAT\",\"encounter\":\"$PENC\",\"careSetting\":\"$OUTPATIENT\",\"orderer\":\"$PROVIDER\",\"drug\":\"$2\",\"dosingType\":\"org.openmrs.SimpleDosingInstructions\",\"dose\":1,\"doseUnits\":\"$UNIT\",\"route\":\"$ORAL\",\"frequency\":\"$TDS\"$3,\"quantity\":21,\"quantityUnits\":\"$UNIT\",\"numRefills\":0,\"dateActivated\":\"$d\",\"action\":\"NEW\"}")
}
pastorder 0 09e58895-e7f0-4649-b7c0-e665c5c08e93 ",\"duration\":7,\"durationUnits\":\"$DAYS\""; say "T31 (an order today, Aspirin 81mg: HTTP $PCODE)"; P0=$(jq -r '.uuid // empty' "$OUT"); E0=$PENC
fs "$P0" COMPLETED >/dev/null
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&patientSearchTerm=Disptrial$letters&status=ACTIVE&_count=100")
say "T31 status ACTIVE leaves out an encounter whose only order is completed: listed $(jq --arg e "$E0" '[.entry[]?.resource | select(.id==$e)] | length' "$OUT") time(s)"
pastorder 20 37302e59-9824-4ec3-a8f7-6b491a5ee183 ",\"duration\":7,\"durationUnits\":\"$DAYS\""; code=$PCODE; P20=$(jq -r '.uuid // empty' "$OUT"); E20=$PENC
call GET "$F/MedicationRequest/$P20" >/dev/null; say "T32 an order dated 20 days ago for 7 days, its end passed (Albendazole 400mg) -> HTTP $code, reads status $(body .status)"
pastorder 20 14af1c0c-decd-41c0-ba07-95059f167ed2 ""; code=$PCODE; P20B=$(jq -r '.uuid // empty' "$OUT"); E20B=$PENC
say "T33 an order dated 20 days ago with no duration (Allegra 180mg) -> HTTP $code $(err)"; call GET "$F/MedicationRequest/$P20B" >/dev/null; say "T33   reads status $(body .status)"
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&patientSearchTerm=Disptrial$letters&status=ACTIVE&date=ge$(date -u -d '-90 days' +%Y-%m-%d)&_count=100")
say "T34 status ACTIVE lists the 20-day-old encounter whose order's end passed: $(jq --arg e "$E20" '[.entry[]?.resource | select(.id==$e)] | length' "$OUT"); the one with no duration: $(jq --arg e "$E20B" '[.entry[]?.resource | select(.id==$e)] | length' "$OUT")"
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&patientSearchTerm=Disptrial$letters&_count=2&_getpagesoffset=0")
say "T35 paging (_count=2) -> HTTP $code, total $(body .total), encounters on the page $(body '[.entry[]?.resource | select(.resourceType=="Encounter") | .period.start]'), next link $(body '[.link[]? | select(.relation=="next") | .url] | length')"
code=$(call POST "$R/order" "{\"type\":\"drugorder\",\"orderType\":\"$DRUG_ORDER\",\"patient\":\"$PAT\",\"encounter\":\"$ENC\",\"careSetting\":\"$OUTPATIENT\",\"orderer\":\"$PROVIDER\",\"concept\":\"71780AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\",\"dosingType\":\"org.openmrs.SimpleDosingInstructions\",\"dose\":1,\"doseUnits\":\"$UNIT\",\"route\":\"$ORAL\",\"frequency\":\"$TDS\",\"duration\":7,\"durationUnits\":\"$DAYS\",\"quantity\":21,\"quantityUnits\":\"$UNIT\",\"numRefills\":0,\"action\":\"NEW\"}")
say "T36 an order for a concept with no drug (Azithromycin) -> HTTP $code $(err)"
code=$(call GET "$F/MedicationDispense?patient=$PAT&_count=100&_include=MedicationDispense:prescription")
say "T37 MedicationDispense by patient with its prescriptions included -> HTTP $code, $(body '[.entry[]?.resource.resourceType] | group_by(.) | map({(.[0]): length}) | add') $(err)"

# ---- shapes the module's reading depends on ----------------------------------------------
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&patientSearchTerm=Disptrial$letters&date=ge$(date -u -d '-7 days' +%Y-%m-%d)&_count=100")
say "T38 the list query with a date and no status -> HTTP $code, encounters $(body '[.entry[]?.resource | select(.resourceType=="Encounter")] | length') (the 20-day-old ones left out: $(jq --arg e "$E20" '[.entry[]?.resource | select(.id==$e)] | length == 0' "$OUT"))"
code=$(call GET "$F/Encounter?_query=encountersWithMedicationRequests&patientSearchTerm=Disptrial$letters&status=ACTIVE&date=ge$(date -u -d '-7 days' +%Y-%m-%d)&_count=100")
say "T38 with status ACTIVE: resource types $(body '[.entry[]?.resource.resourceType] | group_by(.) | map({(.[0]): length}) | add')"
code=$(fs "$O_IBU" ON_HOLD); code=$(call PATCH "$F/MedicationRequest/$O_IBU" '{"extension":[]}' "application/merge-patch+json"); call GET "$F/MedicationRequest/$O_IBU" >/dev/null
say "T39 clearing the fulfiller status with an empty extension list -> HTTP $code, reads $(body .extension)"
code=$(call PATCH "$F/MedicationRequest/$O_IBU" '{"extension":[{"url":"http://fhir.openmrs.org/ext/medicationrequest/fulfillerstatus","valueCode":null}]}' "application/merge-patch+json"); call GET "$F/MedicationRequest/$O_IBU" >/dev/null
say "T39 clearing it with valueCode null -> HTTP $code, reads $(body .extension)"
call GET "$F/MedicationRequest?encounter=$ENC&_count=100" >/dev/null
say "T40 the concept-only order reads $(jq -c '.entry[].resource | select(.medicationReference == null) | {medicationCodeableConcept: {text: .medicationCodeableConcept.text, code: .medicationCodeableConcept.coding[0].code}, status}' "$OUT")"
call GET "$F/Medication?code=71160AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA&_count=100" >/dev/null
say "T41 the formulations of Amoxicillin read $(jq -c '[.entry[].resource | {id, status, display: (.code.text // .code.coding[0].display), ext: ([.extension[]?.extension[]? | {(.url): (.valueString // .valueBoolean)}] | add)}] | .[0:3]' "$OUT")"
code=$(call GET "$F/Medication/$AMOX_OTHER"); say "T41 one formulation by id -> HTTP $code, $(body '{id, status, code: .code.text, ext: [.extension[]?.extension[]? | {(.url): (.valueString // .valueBoolean)}]}')"
code=$(call GET "$F/ValueSet/2462a9d7-61fb-4bf5-9359-aedecb8d03cb"); say "T42 the pause and decline reasons as a FHIR ValueSet -> HTTP $code, $(body '[.compose.include[]? | select(.system == null) | .concept | length]') concepts"
code=$(call GET "$R/concept/2462a9d7-61fb-4bf5-9359-aedecb8d03cb?v=custom:(setMembers:(uuid,display,retired))"); say "T42 the same through REST as set members -> HTTP $code, $(body '.setMembers | length') members"

call GET "$F/MedicationRequest?encounter=$ENC&_count=100" >/dev/null
O_CONCEPT=$(jq -r '.entry[].resource | select(.medicationReference == null) | .id' "$OUT" | head -1)
if [ -n "$O_CONCEPT" ]; then
  code=$(call POST "$F/MedicationDispense" "{\"resourceType\":\"MedicationDispense\",\"status\":\"on-hold\",\"authorizingPrescription\":[{\"reference\":\"MedicationRequest/$O_CONCEPT\"}],\"medicationCodeableConcept\":{\"coding\":[{\"code\":\"71780AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\"}]},\"subject\":{\"reference\":\"Patient/$PAT\"},\"performer\":[{\"actor\":{\"reference\":\"Practitioner/$PROVIDER\"}}],\"whenHandedOver\":\"$NOW\",\"statusReasonCodeableConcept\":{\"coding\":[{\"code\":\"$R_CLARIFY\"}]}}" "application/fhir+json")
  say "T43 a pause of the concept-only order, with the order's concept as medicationCodeableConcept -> HTTP $code $(err), read back $(body '{medicationCodeableConcept: .medicationCodeableConcept.text, medicationReference}')"
  code=$(call POST "$F/MedicationDispense" "{\"resourceType\":\"MedicationDispense\",\"status\":\"completed\",\"authorizingPrescription\":[{\"reference\":\"MedicationRequest/$O_CONCEPT\"}],\"medicationReference\":{\"reference\":\"Medication/dd87f758-a49b-44ac-841b-16b61c176244\"},\"subject\":{\"reference\":\"Patient/$PAT\"},\"performer\":[{\"actor\":{\"reference\":\"Practitioner/$PROVIDER\"}}],\"quantity\":{\"value\":3,\"code\":\"$UNIT\"},\"whenHandedOver\":\"$NOW\"}" "application/fhir+json")
  say "T43 a dispense of the concept-only order as a drug of that concept (Azithromycin) -> HTTP $code $(err), read back $(body '{med: .medicationReference.display, mcc: .medicationCodeableConcept.text}')"
fi

code=$(call GET "$F/AllergyIntolerance?patient=$PAT"); say "T44 allergies through FHIR, none recorded -> HTTP $code, total $(body .total)"
code=$(call POST "$R/patient/$PAT/allergy" '{"allergen":{"allergenType":"DRUG","codedAllergen":{"uuid":"162297AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}},"severity":{"uuid":"1500AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"},"reactions":[{"reaction":{"uuid":"512AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}}]}')
say "T44 a drug allergy (CIEL 162297 Penicillins, severe, rash) through REST -> HTTP $code $(err)"
code=$(call GET "$F/AllergyIntolerance?patient=$PAT"); say "T44 read back through FHIR -> HTTP $code, $(body '[.entry[]?.resource | {code: .code.text, category, criticality, severity: .reaction[0].severity, reaction: [.reaction[0].manifestation[]?.text], status: .clinicalStatus.coding[0].code}]')"

BOX=162396AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA            # CIEL 162396 Box, a dispensing unit
code=$(call POST "$F/MedicationDispense" "{\"resourceType\":\"MedicationDispense\",\"status\":\"completed\",\"authorizingPrescription\":[{\"reference\":\"MedicationRequest/$O_PARA\"}],\"medicationReference\":{\"reference\":\"Medication/$PARA\"},\"subject\":{\"reference\":\"Patient/$PAT\"},\"quantity\":{\"value\":1,\"code\":\"$BOX\"},\"whenHandedOver\":\"$NOW\"}" "application/fhir+json")
say "T45 a dispense in another unit than the order's (Box for an order in Tablet) -> HTTP $code $(err), read back $(body .quantity)"

say "done: patient $PAT, encounter $ENC"
