#!/usr/bin/env node
// Adds to a TEST backend what the oncology status module needs and the backend lacks, through the backend's
// ordinary REST API: the dictionary entries, the encounter type "Oncology", the programme "Oncology
// programme" with its workflow and five states. Test data only: no backend code is changed, and a real site
// points the module's settings at its own programme and dictionary.
//
//   node oncology-status/test-backend/set-up.mjs
//
// Safe to run twice: it looks first and leaves alone what is there (the backend answers HTTP 500 to making a
// concept twice). A CIEL concept is made under its CIEL id (the id padded with "A"s to 36 characters), with
// CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number; one that the backend already holds
// under an id of its own is found by its mapping and used as it is. The one patient, enrolment and records it adds are those of
// the in O3 check, at the end of this file.
//
// Environment: O4_BACKEND_URL (default http://localhost:8080; with or without /openmrs at its end), O4_BACKEND_USER (default admin),
// O4_BACKEND_PASSWORD (default Admin123, the test backend's published password).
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

/** The id of the concept that has a SAME-AS mapping to a CIEL number, whatever its id: the backend may hold it under its own. */
const found = new Map();
async function idOfCiel(code, name) {
  if (found.has(code)) return found.get(code);
  let uuid = uuidOf(code);
  if ((await get(`/concept/${uuid}`)) === undefined) {
    const hits = await get(`/concept?q=${encodeURIComponent(name)}&v=custom:(uuid,mappings:(display))`);
    uuid = hits?.results.find((c) => c.mappings.some((m) => m.display === `CIEL: ${code}`))?.uuid ?? uuid;
  }
  found.set(code, uuid);
  return uuid;
}

async function idsByName(resource) {
  const all = await get(`/${resource}?v=custom:(uuid,name)&limit=100`);
  return new Map(all.results.map((entry) => [entry.name, entry.uuid]));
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
const sameAs = (await get('/conceptmaptype?v=custom:(uuid,name)&limit=100')).results.find((t) => t.name === 'SAME-AS')?.uuid;

// ---- The encounter type ----
const ENCOUNTER_TYPE = '50b86211-6e66-4911-934b-438af7b3ab03';
if ((await get(`/encountertype/${ENCOUNTER_TYPE}`)) === undefined) {
  await post('/encountertype', { uuid: ENCOUNTER_TYPE, name: 'Oncology', description: 'A diagnosis, a treatment plan or a chemotherapy cycle (test data).' });
  console.log('added encounter type: Oncology');
}

// ---- The dictionary ----
// Answers named for the search by name when the backend holds one under an id of its own.
const answerNames = {
  160771: 'Stage I', 160774: 'Stage II', 160778: 'Stage III', 160782: 'Stage IV',
  160847: 'Radical treatment intent', 160849: 'Palliative treatment intent',
  1065: 'Yes', 1066: 'No', 1067: 'Unknown', 5622: 'Other', 112406: 'Thrombocytopaenia',
  1754: 'Medications unavailable', 127750: 'Refusal of treatment by patient', 133069: 'Neutropaenia',
};
const concepts = [
  // Answers first.
  { ciel: 160771, name: 'Stage I', datatype: 'N/A', class: 'Misc' },
  { ciel: 160774, name: 'Stage II', datatype: 'N/A', class: 'Misc' },
  { ciel: 160778, name: 'Stage III', datatype: 'N/A', class: 'Misc' },
  { ciel: 160782, name: 'Stage IV', datatype: 'N/A', class: 'Misc' },
  { ciel: 160847, name: 'Radical treatment intent', datatype: 'N/A', class: 'Misc' },
  { ciel: 160849, name: 'Palliative treatment intent', datatype: 'N/A', class: 'Misc' },
  { ciel: 133069, name: 'Neutropaenia', datatype: 'N/A', class: 'Diagnosis' },
  { ciel: 116026, name: 'Malignant neoplasm of breast', datatype: 'N/A', class: 'Diagnosis' },
  { ciel: 160037, name: 'Still on treatment', datatype: 'N/A', class: 'State' },
  { ciel: 160035, name: 'Treatment complete', datatype: 'N/A', class: 'State' },
  { ciel: 160034, name: 'Died', datatype: 'N/A', class: 'State' },
  { ciel: 5240, name: 'Lost to followup', datatype: 'Boolean', class: 'Question' },
  { ciel: 163105, name: 'General treatment status', datatype: 'Coded', class: 'Finding' },
  { ciel: 160786, name: 'Overall cancer stage group', datatype: 'Coded', class: 'Finding', answers: [160771, 160774, 160778, 160782] },
  { ciel: 160846, name: 'Indication/intent of therapy', datatype: 'Coded', class: 'Question', answers: [160847, 160849] },
  { ciel: 167875, name: 'Total number of planned chemotherapy cycles', datatype: 'Numeric', class: 'Question' },
  { ciel: 166665, name: 'Treatment given', datatype: 'Coded', class: 'Question', answers: [1065, 1066, 1067] },
  {
    ciel: 160379,
    name: 'ECOG Performance Status',
    datatype: 'Numeric',
    class: 'Question',
    numeric: { lowAbsolute: 0, hiAbsolute: 5, allowDecimal: false },
    loinc: ['89247-1', 'ECOG Performance Status score'],
  },
  // New: none found in CIEL (the spec's table says where it looked).
  { uuid: '4fe5dab8-edcf-4052-980d-f2c76b0866e4', name: 'Oncology programme', datatype: 'N/A', class: 'Program' },
  { uuid: 'c211572f-e4d7-4a3b-9cff-dbc0ac9004be', name: 'Palliative care only', datatype: 'N/A', class: 'State' },
  { uuid: '65dc2ebb-40f2-4e18-adc9-3b1aac163505', name: 'Oncology treatment plan name', datatype: 'Text', class: 'Question' },
  {
    uuid: 'd881ada1-9ccd-468b-ab39-b26781ddfc8f',
    name: 'Chemotherapy cycle length in days',
    datatype: 'Numeric',
    class: 'Question',
    numeric: { lowAbsolute: 1, hiAbsolute: 365, allowDecimal: false, units: 'days' },
  },
  {
    uuid: 'a665877a-4512-4485-b68b-cece5bbd3655',
    name: 'Reason chemotherapy cycle deferred',
    datatype: 'Coded',
    class: 'Question',
    answers: [133069, 112406, 1754, 127750, 5622],
  },
];

/** Gives a concept a SAME-AS mapping to a term of a source, looking first (safe to run twice). */
async function mapTo(uuid, source, code, name) {
  if (!sameAs) return false;
  const have = await get(`/concept/${uuid}?v=custom:(mappings:(display))`);
  if (have.mappings.some((m) => m.display === `${source}: ${code}`)) return false;
  const hits = await get(`/conceptreferenceterm?source=${source}&codeOrName=${code}&v=custom:(uuid,code)`);
  const term =
    hits?.results.find((t) => t.code === String(code))?.uuid ??
    (await post('/conceptreferenceterm', { conceptSource: source, code: String(code), ...(name ? { name } : {}) })).uuid;
  await post(`/concept/${uuid}`, { mappings: [{ conceptReferenceTerm: term, conceptMapType: sameAs }] });
  return true;
}

let added = 0;
let alreadyThere = 0;
for (const c of concepts) {
  const uuid = c.uuid ?? (await idOfCiel(c.ciel, c.name));
  const mapIt = async () => {
    if (c.ciel && cielSource) await mapTo(uuid, 'CIEL', c.ciel);
    if (c.loinc) await mapTo(uuid, 'LOINC', c.loinc[0], c.loinc[1]);
  };
  if ((await get(`/concept/${uuid}`)) !== undefined) {
    alreadyThere += 1;
    await mapIt();
    continue;
  }
  const body = {
    uuid,
    names: [{ name: c.name, locale: 'en', conceptNameType: 'FULLY_SPECIFIED' }],
    datatype: need(datatypes, c.datatype, 'datatype'),
    conceptClass: need(classes, c.class, 'concept class'),
    ...(c.numeric ?? {}),
  };
  if (c.answers) {
    for (const a of c.answers) {
      if ((await get(`/concept/${await idOfCiel(a, answerNames[a] ?? '')}`)) === undefined) throw new Error(`The backend has no concept ${a}, an answer of ${c.name}`);
    }
    body.answers = await Promise.all(c.answers.map((a) => idOfCiel(a, answerNames[a] ?? '')));
  }
  await post('/concept', body);
  await mapIt();
  added += 1;
  console.log(`added concept: ${c.name}`);
}
console.log(`Oncology status test dictionary: ${added} concepts added, ${alreadyThere} already there.`);

// ---- The programme, its workflow and its states ----
const PROGRAM = '74982b69-eb10-4bc0-9904-47710cb0cba5';
const WORKFLOW = 'c9560635-c4d7-44b5-a56d-7002de3bcc92';
const states = [
  { uuid: 'ab8a0c17-b027-439a-9799-4b38891d320f', concept: await idOfCiel(160037, 'Still on treatment'), initial: true },
  { uuid: '8fe5b552-5855-4647-b208-084db9b5b747', concept: await idOfCiel(160035, 'Treatment complete') },
  { uuid: 'f1852036-5b7a-4b8e-957a-a654f4aa1c17', concept: 'c211572f-e4d7-4a3b-9cff-dbc0ac9004be' },
  { uuid: '5ebcdb32-9751-4a5a-8ed4-d217c940594c', concept: await idOfCiel(5240, 'Lost to followup') },
  { uuid: '2c9c24e4-87e4-48c0-b9a2-819d729cddd3', concept: await idOfCiel(160034, 'Died'), terminal: true },
];
if ((await get(`/program/${PROGRAM}`)) === undefined) {
  await post('/program', {
    uuid: PROGRAM,
    name: 'Oncology programme',
    description: 'Patients in oncology care (test data).',
    concept: '4fe5dab8-edcf-4052-980d-f2c76b0866e4',
  });
  console.log('added programme: Oncology programme');
}
if ((await get(`/workflow/${WORKFLOW}`)) === undefined) {
  await post('/workflow', { uuid: WORKFLOW, program: PROGRAM, concept: await idOfCiel(163105, 'General treatment status') });
  console.log('added workflow: General treatment status');
}
for (const s of states) {
  const there = await get(`/workflow/${WORKFLOW}/state/${s.uuid}`);
  if (there !== undefined) continue;
  await post(`/workflow/${WORKFLOW}/state`, { uuid: s.uuid, concept: s.concept, initial: s.initial === true, terminal: s.terminal === true });
  console.log(`added state: ${s.uuid}`);
}
console.log('Oncology status test programme in place.');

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

// An enrolment in the programme, on treatment, with a diagnosis and a treatment plan.
{
  const settings = JSON.parse(readFileSync(new URL('./site-settings.json', import.meta.url), 'utf8'))[
    '@o4-modules/oncology-status'
  ];
  const c = settings.concepts;
  const patient = await madeUpPatient('Miriam', 'Madeuponcology', 'F', '1971-03-08');
  const enrolments = await get(`/programenrollment?patient=${patient}&v=custom:(uuid)`);
  if (enrolments.results.length === 0) {
    const at = minutesAgo(14 * 24 * 60);
    const day = at.slice(0, 10);
    const location = await locationNamed('Outpatient Clinic');
    const record = (obs) =>
      post('/encounter', {
        patient,
        encounterType: settings.encounterTypeUuid,
        encounterDatetime: at,
        location,
        obs: obs.map(([concept, value]) => ({ concept, value, person: patient, obsDatetime: at })),
      });
    await record([
      [c.diagnosis, '116026AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'],
      [c.diagnosisDate, day],
    ]);
    await record([
      [c.planName, 'Made-up plan for the in O3 check'],
      [c.intent, c.curative],
      [c.plannedCycles, 6],
      [c.cycleLength, 21],
    ]);
    await post('/programenrollment', {
      patient,
      program: settings.programUuid,
      dateEnrolled: day,
      states: [{ state: settings.states.onTreatment, startDate: day }],
    });
  }
}
