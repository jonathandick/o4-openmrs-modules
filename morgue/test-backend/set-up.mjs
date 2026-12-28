#!/usr/bin/env node
// Adds to a TEST backend the one patient the in O3 check opens for the mortuary module
// (o4Check.inO3.patient): a made-up person who has died, with a date and a cause of death, through
// the backend's ordinary REST API. Made-up data only: no backend code is changed, and the module
// itself needs no dictionary entry added for this.
//
//   node morgue/test-backend/set-up.mjs
//
// Safe to run twice: the patient is looked for by name, among the dead as well, and the death is
// recorded only when the record does not already hold it.
//
// Environment: O4_BACKEND_URL (default http://localhost:8080; with or without /openmrs at its end), O4_BACKEND_USER (default admin),
// O4_BACKEND_PASSWORD (default Admin123, the test backend's published password).

const backend =
  process.env.O4_BACKEND_URL ?? process.env.OPENMRS_BACKEND ?? 'http://localhost:8080';
const user = process.env.O4_BACKEND_USER ?? process.env.OPENMRS_USER ?? 'admin';
const password = process.env.O4_BACKEND_PASSWORD ?? process.env.OPENMRS_PASSWORD ?? 'Admin123';
const rest = `${backend.replace(/\/+$/, '').replace(/\/openmrs$/, '')}/openmrs/ws/rest/v1`;
const headers = {
  Authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`,
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

/** The cause the module's chart page must show (o4Check.inO3.pieces). Not a dictionary entry. */
const CAUSE = 'Made-up cause of death for the in O3 check';

async function get(path) {
  const answer = await fetch(`${rest}${path}`, { headers });
  if (!answer.ok) throw new Error(`GET ${path}: ${answer.status} ${await answer.text()}`);
  return answer.json();
}

async function post(path, body) {
  const answer = await fetch(`${rest}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!answer.ok) throw new Error(`POST ${path}: ${answer.status} ${await answer.text()}`);
  return answer.json();
}

async function oneNamed(resource, name) {
  const found = await get(`/${resource}?v=custom:(uuid,display)&limit=100`);
  const one = found.results.find((entry) => entry.display === name);
  if (one === undefined) throw new Error(`The backend has no ${resource} called "${name}"`);
  return one.uuid;
}
async function locationNamed(name) {
  const found = await get(`/location?q=${encodeURIComponent(name)}&v=custom:(uuid,display)`);
  const one = found.results.find((entry) => entry.display === name);
  if (one === undefined) throw new Error(`The backend has no location called "${name}"`);
  return one.uuid;
}
async function madeUpPatient(givenName, familyName, gender, birthdate) {
  // includeDead: once the death is recorded, the search would otherwise not find the patient.
  const found = await get(
    `/patient?q=${encodeURIComponent(`${givenName} ${familyName}`)}&includeDead=true&v=custom:(uuid,person:(display))`,
  );
  const same = found.results.find((one) => one.person.display === `${givenName} ${familyName}`);
  if (same !== undefined) return same.uuid;
  const identifierType = await oneNamed('patientidentifiertype', 'OpenMRS ID');
  const sources = await get('/idgen/identifiersource?v=full');
  const source = sources.results.find(
    (one) => one.identifierType.uuid === identifierType && one.retired !== true,
  );
  if (source === undefined) throw new Error('The backend has no source of "OpenMRS ID"');
  const { identifier } = await post(`/idgen/identifiersource/${source.uuid}/identifier`, {});
  const made = await post('/patient', {
    person: { gender, birthdate, names: [{ givenName, familyName }] },
    identifiers: [
      {
        identifier,
        identifierType,
        location: await locationNamed('Outpatient Clinic'),
        preferred: true,
      },
    ],
  });
  return made.uuid;
}

const patient = await madeUpPatient('Naomi', 'Madeupmorgue', 'F', '1948-05-02');
const person = await get(`/person/${patient}?v=custom:(dead,deathDate,causeOfDeathNonCoded)`);
const recorded =
  person.dead === true && Boolean(person.deathDate) && person.causeOfDeathNonCoded === CAUSE;
if (!recorded) {
  await post(`/person/${patient}`, {
    dead: true,
    // A day ago: a time of the backend's past.
    deathDate: new Date(Date.now() - 24 * 60 * 60_000).toISOString(),
    causeOfDeathNonCoded: CAUSE,
  });
}
console.log(
  `Mortuary test set-up: the made-up patient's death ${recorded ? 'already there' : 'recorded'}.`,
);
