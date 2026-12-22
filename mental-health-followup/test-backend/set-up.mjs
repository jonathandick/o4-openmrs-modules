#!/usr/bin/env node
// Adds to a TEST backend the dictionary entries the mental health follow-up module needs and the
// backend lacks, through the backend's ordinary REST API. Test data only: no backend code is
// changed, and a real site points the module's settings at its own dictionary.
//
//   node mental-health-followup/test-backend/set-up.mjs
//
// Safe to run twice: it looks first and leaves alone what is there (the backend answers HTTP 500 to
// making a concept twice). Each concept is made under its CIEL id (the id padded with "A"s to 36
// characters), with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number.
// It adds no encounter type (the backend's "Mental Health Assessment" is used), no programme,
// patient, encounter or observation.
//
// Environment: O4_BACKEND_URL (default http://localhost:8080; with or without /openmrs at its end), O4_BACKEND_USER (default admin),
// O4_BACKEND_PASSWORD (default Admin123, the test backend's published password).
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

// The encounter type the module uses must be there.
if ((await get('/encountertype/36db5123-0ad5-41c0-9037-625b46e0ceef')) === undefined) {
  throw new Error('The backend has no encounter type "Mental Health Assessment" (36db5123-0ad5-41c0-9037-625b46e0ceef)');
}

const misc = (ciel, name) => ({ ciel, name, datatype: 'N/A', class: 'Misc' });
const concepts = [
  misc(159492, 'Transferred out'),
  misc(5240, 'Lost to followup'),
  misc(160034, 'Died'),
  { ciel: 163222, name: 'Clinical Global Impressions Severity Score', datatype: 'Numeric', class: 'Finding', lowAbsolute: 0, hiAbsolute: 7, allowDecimal: false },
  { ciel: 163223, name: 'Clinical Global Impressions Improvement Score', datatype: 'Numeric', class: 'Finding', lowAbsolute: 0, hiAbsolute: 7, allowDecimal: false },
  { ciel: 167839, name: 'Evidence for suicide risk', datatype: 'Coded', class: 'Question', answers: [112412, 125562, 1107] },
  { ciel: 163104, name: 'Treatment plan (text)', datatype: 'Text', class: 'Question' },
  { ciel: 161555, name: 'Reason for discontinuation of program', datatype: 'Coded', class: 'Misc', answers: [1267, 159492, 5240, 127750, 160034, 5622] },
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
    ...(c.lowAbsolute === undefined ? {} : { lowAbsolute: c.lowAbsolute }),
    ...(c.hiAbsolute === undefined ? {} : { hiAbsolute: c.hiAbsolute }),
    ...(c.allowDecimal === undefined ? {} : { allowDecimal: c.allowDecimal }),
  };
  if (c.answers) {
    for (const a of c.answers) {
      if ((await get(`/concept/${uuidOf(a)}`)) === undefined) throw new Error(`The backend has no concept ${a}, an answer of ${c.name}`);
    }
    body.answers = c.answers.map(uuidOf);
  }
  await post('/concept', body);
  await mapToCiel(uuid, c.ciel);
  added += 1;
  console.log(`added concept: ${c.name} (CIEL ${c.ciel})`);
}
console.log(`Mental health follow-up test dictionary: ${added} concepts added, ${alreadyThere} already there.`);
