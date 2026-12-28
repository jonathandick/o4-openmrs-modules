#!/usr/bin/env node
// Adds to a TEST backend the dictionary entries the HIV care panel needs and the backend lacks,
// through the backend's ordinary REST API. Test data only: no backend code is changed, and a real
// site points the module's settings at its own dictionary instead.
//
//   node hiv-care-panel/test-backend/set-up.mjs
//
// Safe to run twice: it looks first and leaves alone what is there (the backend answers HTTP 500
// to making a concept twice). Each concept is made under its CIEL id (the id padded with "A"s to
// 36 characters), with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number.
// It adds no programme, patient, order or observation. The settings that name these ids for a test
// site are in site-settings.json, beside this file.
//
// The one patient it adds, and that patient's record, are the in O3 check's (made up), at the end of
// this file.
//
// Environment: OPENMRS_BACKEND (default http://localhost:8080), OPENMRS_USER (default admin),
// OPENMRS_PASSWORD (default Admin123, the test backend's published password).
import { readFileSync } from 'node:fs';

const backend = process.env.O4_BACKEND_URL ?? process.env.OPENMRS_BACKEND ?? 'http://localhost:8080';
const user = process.env.O4_BACKEND_USER ?? process.env.OPENMRS_USER ?? 'admin';
const password = process.env.O4_BACKEND_PASSWORD ?? process.env.OPENMRS_PASSWORD ?? 'Admin123';
const rest = `${backend.replace(/\/+$/, '').replace(/\/openmrs$/, '')}/openmrs/ws/rest/v1`;
const headers = {
  Authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`,
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

const uuidOf = (ciel) => String(ciel).padEnd(36, 'A');

async function get(path) {
  const answer = await fetch(`${rest}${path}`, { headers });
  if (answer.status === 404) return undefined;
  if (!answer.ok) {
    // The backend answers a concept it does not hold with a 404 or, for some ids, a 400/500 body.
    const text = await answer.text();
    if (/doesn't exist|not found/i.test(text)) return undefined;
    throw new Error(`GET ${path}: ${answer.status} ${text}`);
  }
  return answer.json();
}

async function post(path, body) {
  const answer = await fetch(`${rest}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!answer.ok) throw new Error(`POST ${path}: ${answer.status} ${await answer.text()}`);
  return answer.json();
}

async function idsByName(resource) {
  const found = await get(`/${resource}?v=custom:(uuid,name)&limit=100`);
  return new Map(found.results.map((entry) => [entry.name, entry.uuid]));
}
const need = (map, name, kind) => {
  const id = map.get(name);
  if (id === undefined) throw new Error(`The backend has no ${kind} called "${name}"`);
  return id;
};

const datatypes = await idsByName('conceptdatatype');
const classes = await idsByName('conceptclass');
const sources = await get('/conceptsource?v=custom:(uuid,name)&limit=100');
const cielSource = sources.results.find((s) => s.name === 'CIEL')?.uuid;
const sameAs = (await get('/conceptmaptype?v=custom:(uuid,name)&limit=100')).results.find(
  (t) => t.name === 'SAME-AS',
)?.uuid;

// CIEL's name, datatype and class for each concept this module's test site needs and the backend lacks.
const stage = (id, name) => ({ ciel: id, name, datatype: 'N/A', class: 'Misc' });
const concepts = [
  { ciel: 159599, name: 'Antiretroviral treatment start date', datatype: 'Date', class: 'Question' },
  stage(1204, 'WHO stage 1 adult'),
  stage(1205, 'WHO stage 2 adult'),
  stage(1206, 'WHO stage 3 adult'),
  stage(1207, 'WHO stage 4 adult'),
  stage(1220, 'WHO stage 1 peds'),
  stage(1221, 'WHO stage 2 peds'),
  stage(1222, 'WHO stage 3 peds'),
  stage(1223, 'WHO stage 4 peds'),
  {
    ciel: 5356,
    name: 'Current WHO HIV stage',
    datatype: 'Coded',
    class: 'Question',
    answers: [1204, 1205, 1206, 1207, 1220, 1221, 1222, 1223, 1067],
  },
  { ciel: 160034, name: 'Died', datatype: 'N/A', class: 'Misc' },
  { ciel: 159492, name: 'Transferred out', datatype: 'N/A', class: 'Misc' },
  {
    // CIEL's set 1085 has 27 members; the test backend holds 11 of them. 165085 "Dolutegravir" is
    // NOT a member in CIEL as read: it is this test site's own addition, because a site on current
    // WHO first-line regimens needs it (spec, "Not found in CIEL's ARV set").
    ciel: 1085,
    name: 'Antiretroviral drugs',
    datatype: 'N/A',
    class: 'MedSet',
    set: true,
    members: [1652, 75628, 71647, 103166, 75523, 161364, 630, 161361, 80586, 70056, 165606, 165085],
  },
];

/** Gives a concept its SAME-AS mapping to the CIEL number, looking first (safe to run twice). */
async function mapToCiel(uuid, code) {
  if (!cielSource || !sameAs) return false;
  const have = await get(`/concept/${uuid}?v=custom:(mappings:(display))`);
  if (have.mappings.some((m) => m.display === `CIEL: ${code}`)) return false;
  const found = await get(`/conceptreferenceterm?source=CIEL&codeOrName=${code}&v=custom:(uuid,code)`);
  const term =
    found.results.find((t) => t.code === String(code))?.uuid ??
    (await post('/conceptreferenceterm', { conceptSource: 'CIEL', code: String(code) })).uuid;
  await post(`/concept/${uuid}`, { mappings: [{ conceptReferenceTerm: term, conceptMapType: sameAs }] });
  return true;
}

let added = 0;
let alreadyThere = 0;
for (const c of concepts) {
  const uuid = uuidOf(c.ciel);
  if ((await get(`/concept/${uuid}`)) !== undefined) {
    alreadyThere += 1;
    if (await mapToCiel(uuid, c.ciel)) console.log(`mapped to CIEL ${c.ciel}: ${c.name}`);
    continue;
  }
  const body = {
    uuid,
    names: [{ name: c.name, locale: 'en', conceptNameType: 'FULLY_SPECIFIED' }],
    datatype: need(datatypes, c.datatype, 'datatype'),
    conceptClass: need(classes, c.class, 'concept class'),
  };
  if (c.answers) body.answers = c.answers.map(uuidOf);
  if (c.members) {
    body.set = true;
    const present = [];
    for (const m of c.members) if ((await get(`/concept/${uuidOf(m)}`)) !== undefined) present.push(uuidOf(m));
    body.setMembers = present;
  }
  await post('/concept', body);
  await mapToCiel(uuid, c.ciel);
  added += 1;
  console.log(`added concept: ${c.name} (CIEL ${c.ciel})`);
}
console.log(`HIV care panel test dictionary: ${added} added, ${alreadyThere} already there.`);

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

// An enrolment in the HIV programme and one CD4 count, of 437.
{
  const settings = JSON.parse(readFileSync(new URL('./site-settings.json', import.meta.url), 'utf8'))[
    '@o4-modules/hiv-care-panel'
  ];
  const patient = await madeUpPatient('Janet', 'Madeuphivcare', 'F', '1990-04-12');
  const enrolments = await get(`/programenrollment?patient=${patient}&v=custom:(uuid)`);
  if (enrolments.results.length === 0) {
    const at = minutesAgo(30 * 24 * 60);
    await post('/obs', { person: patient, concept: settings.concepts.cd4Count, obsDatetime: at, value: 437 });
    await post('/programenrollment', {
      patient,
      program: settings.programUuid,
      dateEnrolled: at,
      location: await locationNamed('Outpatient Clinic'),
    });
  }
}
