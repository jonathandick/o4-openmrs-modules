#!/usr/bin/env node
// Adds to a TEST backend the dictionary entries and the "Labour care" encounter type this module
// needs, through the backend's ordinary REST API. Test data only: no backend code is changed, and
// a real site points the module's settings at its own dictionary instead.
//
//   node test-backend/labour-care-guide/set-up.mjs
//
// Safe to run twice: each entry has a fixed id (test-dictionary.json, beside this file); one that is
// already there is left as it is. The settings that name these ids for a test site are in
// site-settings.json, beside this file.
//
// Environment: OPENMRS_BACKEND (default http://localhost:8080), OPENMRS_USER (default admin),
// OPENMRS_PASSWORD (default Admin123, the test backend's published password).
import { readFileSync } from 'node:fs';

const backend = process.env.OPENMRS_BACKEND ?? 'http://localhost:8080';
const user = process.env.OPENMRS_USER ?? 'admin';
const password = process.env.OPENMRS_PASSWORD ?? 'Admin123';
const rest = `${backend}/openmrs/ws/rest/v1`;
const headers = {
  Authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`,
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

const dictionary = JSON.parse(
  readFileSync(new URL('./test-dictionary.json', import.meta.url), 'utf8'),
);

async function get(path) {
  const answer = await fetch(`${rest}${path}`, { headers });
  if (answer.status === 404) return undefined;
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

/** The ids the backend gives its own datatypes and classes, by name. */
async function idsByName(resource) {
  const found = await get(`/${resource}?v=custom:(uuid,name)&limit=100`);
  return new Map(found.results.map((entry) => [entry.name, entry.uuid]));
}

function need(map, name, kind) {
  const id = map.get(name);
  if (id === undefined) throw new Error(`The backend has no ${kind} called "${name}"`);
  return id;
}

const datatypes = await idsByName('conceptdatatype');
const classes = await idsByName('conceptclass');
const idOfSetting = new Map(dictionary.concepts.map((c) => [c.setting, c.uuid]));
let added = 0;
let alreadyThere = 0;

for (const type of [dictionary.encounterType, ...(dictionary.otherEncounterTypes ?? [])]) {
  if ((await get(`/encountertype/${type.uuid}`)) === undefined) {
    await post('/encountertype', {
      uuid: type.uuid,
      name: type.name,
      description: type.description,
    });
    added += 1;
    console.log(`added encounter type: ${type.name}`);
  } else {
    alreadyThere += 1;
  }
}

// Answers are listed before the questions that use them.
for (const concept of dictionary.concepts) {
  if ((await get(`/concept/${concept.uuid}`)) !== undefined) {
    alreadyThere += 1;
    continue;
  }
  await post('/concept', {
    uuid: concept.uuid,
    names: [{ name: concept.name, locale: 'en', conceptNameType: 'FULLY_SPECIFIED' }],
    datatype: need(datatypes, concept.datatype, 'datatype'),
    conceptClass: need(classes, concept.class, 'concept class'),
    ...(concept.units === undefined ? {} : { units: concept.units }),
    ...(concept.answers === undefined
      ? {}
      : { answers: concept.answers.map((setting) => idOfSetting.get(setting)) }),
  });
  added += 1;
  console.log(`added concept: ${concept.name}`);
}

console.log(`Labour care test dictionary: ${added} added, ${alreadyThere} already there.`);
