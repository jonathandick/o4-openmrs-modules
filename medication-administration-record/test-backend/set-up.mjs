#!/usr/bin/env node
// Adds to a TEST backend the dictionary entries the medication administration record module needs and the
// backend lacks, through the backend's ordinary REST API. Test data only: no backend code is
// changed, and a real site points the module's settings at its own dictionary.
//
//   node medication-administration-record/test-backend/set-up.mjs
//
// Safe to run twice: it looks first and leaves alone what is there (the backend answers HTTP 500 to
// making a concept twice). Each concept is made under its CIEL id (the id padded with "A"s to 36
// characters), with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number.
// It adds the encounter type "Medication administration" and no care setting, order, patient,
// encounter or observation.
//
// The one patient it adds, and that patient's record, are the in O3 check's (made up), at the end of
// this file.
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
const sameAs = (await get('/conceptmaptype?v=custom:(uuid,name)&limit=100')).results.find((t) => t.name === 'SAME-AS')?.uuid;


const ENCOUNTER_TYPE = '7d3a4c61-2b8e-4f0a-9c55-0e1f6a2b3c4d';
if ((await get(`/encountertype/${ENCOUNTER_TYPE}`)) === undefined) {
  await post('/encountertype', {
    uuid: ENCOUNTER_TYPE,
    name: 'Medication administration',
    description: 'A dose of a medicine given, not given or held (test data).',
  });
  console.log('added encounter type: Medication administration');
}

const answerNames = { 170412: 'Allow nothing by mouth', 168097: 'Surgery planned', 168096: 'Suspected intolerance to drug' };
const concepts = [
  { ciel: 170412, name: 'Allow nothing by mouth', datatype: 'N/A', class: 'Procedure' },
  { ciel: 168097, name: 'Surgery planned', datatype: 'N/A', class: 'Misc' },
  { ciel: 168096, name: 'Suspected intolerance to drug', datatype: 'N/A', class: 'Finding' },
  {
    uuid: '9b1f2e64-5a0c-4d7e-8f31-6c2a7e9d0b15',
    name: 'Medication administration status',
    datatype: 'Coded',
    class: 'Question',
    answers: [1267, 1118, 167154],
  },
  {
    uuid: '3c8e5f20-7b1d-4a96-a2e4-5d0f9c1b7e38',
    name: 'Scheduled date and time of medication dose',
    datatype: 'Datetime',
    class: 'Question',
    loinc: ['90118-1', 'Date and time of scheduled task'],
  },
  {
    uuid: '5e2d7a93-1c4f-4b08-9e6a-8f3b2c0d1a57',
    name: 'Reason medication not given',
    datatype: 'Coded',
    class: 'Question',
    loinc: ['72113-4', 'Reason medication not given NEMSIS'],
    answers: [127750, 1899, 1754, 122983, 170412, 168097, 168096, 5622],
  },
];

/** Gives a concept a SAME-AS mapping to a term of a source, looking first (safe to run twice). */
async function mapTo(uuid, source, code, name) {
  if (!sameAs) return false;
  const have = await get(`/concept/${uuid}?v=custom:(mappings:(display))`);
  if (have.mappings.some((m) => m.display === `${source}: ${code}`)) return false;
  const found = await get(`/conceptreferenceterm?source=${source}&codeOrName=${code}&v=custom:(uuid,code)`);
  const term =
    found?.results.find((t) => t.code === String(code))?.uuid ??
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
console.log(`Medication administration test dictionary: ${added} concepts added, ${alreadyThere} already there.`);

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

// One inpatient drug order with its dosing written as free text.
{
  const settings = JSON.parse(readFileSync(new URL('./site-settings.json', import.meta.url), 'utf8'))[
    '@o4-modules/medication-administration-record'
  ];
  const patient = await madeUpPatient('Joyce', 'Madeupmedication', 'F', '1971-04-02');
  const orders = await get(`/order?patient=${patient}&v=custom:(uuid)`);
  if (orders.results.length === 0) {
    const location = await locationNamed('Inpatient Ward');
    const session = await get('/session?v=custom:(currentProvider:(uuid))');
    const provider = session.currentProvider.uuid;
    const encounter = await post('/encounter', {
      patient,
      location,
      encounterType: await oneNamed('encountertype', 'Order'),
      encounterDatetime: minutesAgo(24 * 60),
      encounterProviders: [{ provider, encounterRole: settings.encounterRoleUuid }],
    });
    const drugs = await get('/drug?q=Aspirin&v=custom:(uuid,name,concept:(uuid))&limit=100');
    const drug = drugs.results.find((one) => one.name === 'Aspirin 325mg');
    if (drug === undefined) throw new Error('The backend has no drug called "Aspirin 325mg"');
    await post('/order', {
      type: 'drugorder',
      action: 'NEW',
      patient,
      encounter: encounter.uuid,
      careSetting: settings.careSettingUuid,
      orderer: provider,
      drug: drug.uuid,
      concept: drug.concept.uuid,
      dateActivated: minutesAgo(23 * 60).replace('Z', '+0000'),
      urgency: 'ROUTINE',
      dosingType: 'org.openmrs.FreeTextDosingInstructions',
      dosingInstructions: 'Made-up instructions for the in O3 check',
    });
  }
}
