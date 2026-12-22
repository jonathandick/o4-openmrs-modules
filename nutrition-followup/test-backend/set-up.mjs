#!/usr/bin/env node
// Adds to a TEST backend the three encounter types and the dictionary entries the nutrition
// follow-up module needs and the backend lacks, through the backend's ordinary REST API. Test data
// only: no backend code is changed, and a real site points the module's settings at its own
// dictionary (spec, "What production would need").
//
//   node nutrition-followup/test-backend/set-up.mjs
//
// Safe to run twice: it looks first and leaves alone what is there (the backend answers HTTP 500
// to making a concept twice). Each CIEL concept is made under its CIEL id (the id padded with "A"s
// to 36 characters), with a SAME-AS mapping to the CIEL number. The answers added to 160433 follow
// MSF's dictionary's use of it, not CIEL's own list of answers. Three concepts are this module's
// own: CIEL has none that fits (spec, "The concept for every setting"), so each has a fixed id of
// its own and no mapping. It adds no patient, encounter or observation. The settings that name
// these ids for a test site are in site-settings.json, beside this file.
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
const sameAs = (await get('/conceptmaptype?v=custom:(uuid,name)&limit=100')).results.find(
  (t) => t.name === 'SAME-AS',
)?.uuid;

// 1. The three encounter types.
const encounterTypes = [
  ['c54e59d1-506f-49c6-9ea7-a91c21616cd0', 'Nutrition admission', 'Admission of a child to the outpatient therapeutic feeding programme.'],
  ['931a589a-dc9f-4029-9f1f-78cf4300e658', 'Nutrition follow-up', 'A weekly visit of a child in the outpatient therapeutic feeding programme.'],
  ['788a814c-44fb-43b1-af55-c7af49c13d50', 'Nutrition discharge', 'Discharge of a child from the outpatient therapeutic feeding programme, with the outcome.'],
];
for (const [uuid, name, description] of encounterTypes) {
  if ((await get(`/encountertype/${uuid}`)) === undefined) {
    await post('/encountertype', { uuid, name, description });
    console.log(`added encounter type: ${name}`);
  }
}

// 2. The concepts the backend lacks. CIEL's where CIEL has one; three of the module's own.
const misc = (ciel, name, extra = {}) => ({ ciel, name, datatype: 'N/A', class: 'Misc', ...extra });
const concepts = [
  misc(160031, 'Defaulted'),
  misc(159492, 'Transferred out'),
  misc(167387, 'Treatment failure', { class: 'Diagnosis' }),
  // CIEL's own answers of 160433 do not include cured or treatment failure; they are added as
  // MSF's dictionary does.
  {
    ciel: 164494,
    name: 'Oedema grading',
    datatype: 'Coded',
    class: 'Finding',
    answers: [1362, 1363, 1364, 1365],
  },
  {
    ciel: 160433,
    name: 'Patient outcome status',
    datatype: 'Coded',
    class: 'Finding',
    answers: [159791, 160031, 159492, 167387, 159],
  },
  {
    uuid: 'b36849ca-3d20-4974-871b-699ee1238737',
    name: 'Passed appetite test with RUTF',
    datatype: 'Coded',
    class: 'Question',
    answers: [1065, 1066],
    own: true,
  },
  {
    uuid: '03f76bae-dda2-438b-8e77-7b6292ca0e09',
    name: 'Medical complications of acute malnutrition',
    datatype: 'Coded',
    class: 'Question',
    answers: [1065, 1066],
    own: true,
  },
  {
    uuid: '251dbb0d-3dd1-4da1-ba1f-3c98c2b419a3',
    name: 'RUTF sachets given',
    datatype: 'Numeric',
    class: 'Question',
    numeric: { units: 'sachets', allowDecimal: false, lowAbsolute: 0, hiAbsolute: 200 },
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
    ...(c.numeric ?? {}),
  };
  if (c.answers) {
    for (const a of c.answers) {
      if ((await get(`/concept/${uuidOf(a)}`)) === undefined) {
        throw new Error(`The backend has no concept ${a}, an answer of ${c.name}`);
      }
    }
    body.answers = c.answers.map(uuidOf);
  }
  await post('/concept', body);
  if (!c.own) await mapToCiel(uuid, c.ciel);
  added += 1;
  console.log(`added concept: ${c.name} (${c.own ? "this module's own" : `CIEL ${c.ciel}`})`);
}
console.log(`Nutrition follow-up test dictionary: ${added} concepts added, ${alreadyThere} already there.`);
