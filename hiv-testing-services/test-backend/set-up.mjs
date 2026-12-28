#!/usr/bin/env node
// Adds to a TEST backend the encounter type and the dictionary entries the HIV testing services
// module needs and the backend lacks, through the backend's ordinary REST API. Test data only: no
// backend code is changed, and a real site points the module's settings at its own dictionary.
//
//   node hiv-testing-services/test-backend/set-up.mjs
//
// Safe to run twice: it looks first and leaves alone what is there (the backend answers HTTP 500 to
// making a concept twice). Each CIEL concept is made under its CIEL id (the id padded with "A"s to
// 36 characters), with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number.
// One concept is this module's own (the reason a positive client was not linked to care): CIEL has
// none that fits, so it has a fixed id of its own and no mapping. It adds no programme, patient,
// encounter or observation. The settings that name these ids for a test site are in
// site-settings.json, beside this file.
//
// The one patient it adds, and that patient's record, are the in O3 check's (made up), at the end of
// this file.
//
// Environment: O4_BACKEND_URL or OPENMRS_BACKEND (default http://localhost:8080), O4_BACKEND_USER
// or OPENMRS_USER (default admin), O4_BACKEND_PASSWORD or OPENMRS_PASSWORD (default Admin123, the
// test backend's published password).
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
const ENCOUNTER_TYPE = 'a8c7e3f0-5b2d-4c1e-9f6a-3d4b2e1c0a01';
const REASON_NOT_LINKED = 'b5d1e2c3-7a8f-4e60-9b1d-2c3e4f5a6b02';

async function get(path) {
  const answer = await fetch(`${rest}${path}`, { headers });
  if (answer.status === 404) return undefined;
  if (!answer.ok) {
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

// 1. The encounter type of a test.
if ((await get(`/encountertype/${ENCOUNTER_TYPE}`)) === undefined) {
  await post('/encountertype', {
    uuid: ENCOUNTER_TYPE,
    name: 'HIV testing',
    description: 'An HIV test: the pre-test details, the rapid tests, the result given and linkage to care.',
  });
  console.log('added encounter type: HIV testing');
}

// 2. CIEL's name, datatype and class for each concept the test site needs and the backend lacks.
const misc = (id, name) => ({ ciel: id, name, datatype: 'N/A', class: 'Misc' });
const concepts = [
  misc(159940, 'Voluntary counseling and testing center'),
  misc(160538, 'Prevention of maternal to child transmission program'),
  misc(159938, 'Home based HIV testing program'),
  {
    ciel: 159936,
    name: 'Point of HIV testing',
    datatype: 'Coded',
    class: 'Finding',
    // CIEL's answers; only those the test backend then has are used.
    answers: [159940, 160542, 5485, 160538, 159938, 5622, 159937, 1459],
    optionalAnswers: true,
  },
  { ciel: 1710, name: 'Informed consent', datatype: 'Boolean', class: 'Question' },
  { ciel: 159427, name: 'Result of HIV test', datatype: 'Coded', class: 'Finding', answers: [703, 1138, 664] },
  { ciel: 164848, name: 'Received HIV test result', datatype: 'Coded', class: 'Question', answers: [1065, 1066, 1067] },
  { ciel: 159811, name: 'Enrolled in HIV care program', datatype: 'Coded', class: 'Finding', answers: [1065, 1066, 1067] },
  { ciel: 160555, name: 'Date enrolled in HIV care', datatype: 'Date', class: 'Finding' },
  misc(160034, 'Died'),
  {
    // This module's own concept (spec, "The concept for every setting"): no mapping.
    uuid: REASON_NOT_LINKED,
    name: 'Reason not linked to HIV care',
    datatype: 'Coded',
    class: 'Question',
    answers: [127750, 160034, 5622],
    own: true,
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
  const uuid = c.uuid ?? uuidOf(c.ciel);
  if ((await get(`/concept/${uuid}`)) !== undefined) {
    alreadyThere += 1;
    if (!c.own && (await mapToCiel(uuid, c.ciel))) console.log(`mapped to CIEL ${c.ciel}: ${c.name}`);
    continue;
  }
  const body = {
    uuid,
    names: [{ name: c.name, locale: 'en', conceptNameType: 'FULLY_SPECIFIED' }],
    datatype: need(datatypes, c.datatype, 'datatype'),
    conceptClass: need(classes, c.class, 'concept class'),
  };
  if (c.answers) {
    const present = [];
    for (const a of c.answers) {
      if ((await get(`/concept/${uuidOf(a)}`)) !== undefined) present.push(uuidOf(a));
      else if (!c.optionalAnswers) throw new Error(`The backend has no concept ${a}, an answer of ${c.name}`);
    }
    body.answers = present;
  }
  await post('/concept', body);
  if (!c.own) await mapToCiel(uuid, c.ciel);
  added += 1;
  console.log(`added concept: ${c.name} (${c.own ? 'this module\'s own' : `CIEL ${c.ciel}`})`);
}
console.log(`HIV testing services test dictionary: ${added} concepts added, ${alreadyThere} already there.`);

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

// One HIV test with a negative result, on 4 March 2025.
{
  const settings = JSON.parse(readFileSync(new URL('./site-settings.json', import.meta.url), 'utf8'))[
    '@o4-modules/hiv-testing-services'
  ];
  const c = settings.concepts;
  const patient = await madeUpPatient('Peris', 'Madeuphivtest', 'F', '1992-09-02');
  const tests = await get(`/encounter?patient=${patient}&encounterType=${settings.encounterTypeUuid}&v=custom:(uuid)`);
  if (tests.results.length === 0) {
    const at = '2025-03-04T09:00:00.000+0000';
    const obs = [
      [c.testingPoint, settings.testingPoints[1]],
      [c.testedBefore, false],
      [c.consent, true],
      [c.screeningTest, c.nonReactive],
      [c.finalResult, c.negative],
      [c.resultGiven, c.yes],
    ].map(([concept, value]) => ({ concept, value, person: patient, obsDatetime: at }));
    await post('/encounter', {
      patient,
      encounterType: settings.encounterTypeUuid,
      encounterDatetime: at,
      location: await locationNamed('Outpatient Clinic'),
      obs,
    });
  }
}
