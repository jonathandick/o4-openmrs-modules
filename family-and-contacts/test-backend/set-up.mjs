#!/usr/bin/env node
// Adds to a TEST backend what the family and contacts module needs and the backend lacks, through
// the backend's ordinary REST API: the relationship type "Partner" and CIEL 159427 "Result of HIV
// test" (the entry the HIV testing services module also adds). Test data only: no backend code is
// changed, and a real site points the module's settings at its own metadata.
//
//   node family-and-contacts/test-backend/set-up.mjs
//
// Safe to run twice: it looks first and leaves alone what is there (the backend answers HTTP 500 to
// making a concept twice). The concept is made under its CIEL id (the id padded with "A"s to 36
// characters), with CIEL's name, datatype and class and a SAME-AS mapping to the CIEL number. It adds
// no programme (the backend's "HIV Care and Treatment" is used), person, patient, relationship,
// observation or enrolment.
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

// The relationship types and the programme the module's settings name must be there, apart from "Partner".
const PARTNER = '5e3c8f1a-2b7d-4f60-9c1e-8a4d3b2f6c07';
for (const id of [
  '8d91a210-c2cc-11de-8d13-0010c6dffd0f', // Parent/Child
  '8d91a01c-c2cc-11de-8d13-0010c6dffd0f', // Sibling
  '8d91a3dc-c2cc-11de-8d13-0010c6dffd0f', // Aunt/Uncle
  '057de23f-3d9c-4314-9391-4452970739c6', // Other
]) {
  if ((await get(`/relationshiptype/${id}`)) === undefined) throw new Error(`The backend has no relationship type ${id}`);
}
if ((await get('/program/64f950e6-1b07-4ac0-8e7e-f3e148f3463f')) === undefined) {
  throw new Error('The backend has no programme "HIV Care and Treatment" (64f950e6-1b07-4ac0-8e7e-f3e148f3463f)');
}

let relationshipTypeAdded = false;
if ((await get(`/relationshiptype/${PARTNER}`)) === undefined) {
  await post('/relationshiptype', {
    uuid: PARTNER,
    aIsToB: 'Partner',
    bIsToA: 'Partner',
    description: 'Sexual partner (made up for the O4 test backend)',
  });
  relationshipTypeAdded = true;
  console.log('added relationship type: Partner');
}

const concepts = [{ ciel: 159427, name: 'Result of HIV test', datatype: 'Coded', class: 'Finding', answers: [703, 1138, 664] }];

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
console.log(
  `Family and contacts test set-up: ${added} concepts added, ${alreadyThere} already there; relationship type "Partner" ${relationshipTypeAdded ? 'added' : 'already there'}.`,
);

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

// A contact of the patient: a made-up person recorded as the patient's partner.
{
  const settings = JSON.parse(readFileSync(new URL('./site-settings.json', import.meta.url), 'utf8'))[
    '@o4-modules/family-and-contacts'
  ];
  const patient = await madeUpPatient('Esther', 'Madeupfamily', 'F', '1990-03-15');
  const made = await get(`/relationship?person=${patient}&v=custom:(uuid)`);
  if (made.results.length === 0) {
    const contact = await post('/person', {
      gender: 'M',
      birthdate: '1988-07-20',
      names: [{ givenName: 'Daudi', familyName: 'Madeupcontact' }],
    });
    await post('/relationship', {
      relationshipType: settings.partnerRelationshipTypes[0],
      personA: patient,
      personB: contact.uuid,
    });
  }
}
