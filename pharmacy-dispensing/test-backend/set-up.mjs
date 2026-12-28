#!/usr/bin/env node
// Adds to a TEST backend the one made-up patient of the in O3 check, with a drug order.
// Made-up data only, through the backend's ordinary REST API: no backend code is changed.
//
//   node pharmacy-dispensing/test-backend/set-up.mjs
//
// Environment: O4_BACKEND_URL (default http://localhost:8080/openmrs), O4_BACKEND_USER (default
// admin), O4_BACKEND_PASSWORD (default Admin123, the test backend's published password).
const backend = process.env.O4_BACKEND_URL ?? 'http://localhost:8080/openmrs';
const user = process.env.O4_BACKEND_USER ?? 'admin';
const password = process.env.O4_BACKEND_PASSWORD ?? 'Admin123';
const rest = `${backend.replace(/\/+$/, '').replace(/\/openmrs$/, '')}/openmrs/ws/rest/v1`;
const headers = {
  Authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`,
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

async function get(path) {
  const answer = await fetch(`${rest}${path}`, { headers });
  if (!answer.ok) throw new Error(`GET ${path}: ${answer.status} ${await answer.text()}`);
  return answer.json();
}

async function post(path, body) {
  const answer = await fetch(`${rest}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!answer.ok) throw new Error(`POST ${path}: ${answer.status} ${await answer.text()}`);
  return answer.json();
}

// ---- The made-up patient of the in O3 check, with a record (o4Check.inO3.patient) ----
// Made-up data only, saved through the same REST calls the module's browser scenarios use. Safe to
// run twice: the patient is looked for by name, and the record is made only when it is not there.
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
  const found = await get(
    `/patient?q=${encodeURIComponent(`${givenName} ${familyName}`)}&v=custom:(uuid,person:(display))`,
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
      { identifier, identifierType, location: await locationNamed('Outpatient Clinic'), preferred: true },
    ],
  });
  return made.uuid;
}
/** A time of the backend's past, this many minutes ago. */
const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();

// An active visit with one outpatient drug order in it: 37 tablets of amoxicillin.
{
  const patient = await madeUpPatient('Lydia', 'Madeupdispensing', 'F', '1975-06-01');
  const orders = await get(`/order?patient=${patient}&v=custom:(uuid)`);
  if (orders.results.length === 0) {
    const location = await locationNamed('Outpatient Clinic');
    const session = await get('/session?v=custom:(currentProvider:(uuid))');
    const provider = session.currentProvider.uuid;
    const visit = await post('/visit', {
      patient,
      visitType: await oneNamed('visittype', 'Facility Visit'),
      location,
      startDatetime: minutesAgo(30),
    });
    const encounter = await post('/encounter', {
      patient,
      visit: visit.uuid,
      location,
      encounterType: await oneNamed('encountertype', 'Order'),
      encounterDatetime: minutesAgo(10),
      encounterProviders: [{ provider, encounterRole: 'a0b03050-c99b-11e0-9572-0800200c9a66' }],
    });
    const drugs = await get('/drug?q=Amoxicillin&v=custom:(uuid,name)&limit=100');
    const drug = drugs.results.find((one) => one.name === 'Amoxicillin 500mg');
    if (drug === undefined) throw new Error('The backend has no drug called "Amoxicillin 500mg"');
    const tablet = '1513AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
    await post('/order', {
      type: 'drugorder',
      orderType: await oneNamed('ordertype', 'Drug Order'),
      patient,
      encounter: encounter.uuid,
      careSetting: await oneNamed('caresetting', 'Outpatient'),
      orderer: provider,
      drug: drug.uuid,
      dosingType: 'org.openmrs.SimpleDosingInstructions',
      dose: 1,
      doseUnits: tablet,
      route: '160240AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      frequency: await oneNamed('orderfrequency', 'Thrice daily'),
      duration: 7,
      durationUnits: '1072AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
      quantity: 37,
      quantityUnits: tablet,
      numRefills: 0,
      action: 'NEW',
    });
  }
}
