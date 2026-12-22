#!/usr/bin/env node
// Adds to a TEST backend the dictionary entries and the "Labour care" encounter type this module
// needs, through the backend's ordinary REST API. Test data only: no backend code is changed, and
// a real site points the module's settings at its own dictionary instead.
//
//   node labour-care-guide/test-backend/set-up.mjs
//
// Safe to run twice: each entry has a fixed id (test-dictionary.json, beside this file); one that is
// already there is left as it is. The settings that name these ids for a test site are in
// site-settings.json, beside this file.
//
// Environment: OPENMRS_BACKEND or O4_BACKEND_URL (default http://localhost:8080; with or without
// /openmrs at its end), OPENMRS_USER or O4_BACKEND_USER (default admin), OPENMRS_PASSWORD or
// O4_BACKEND_PASSWORD (default Admin123, the test backend's published password).
import { readFileSync } from 'node:fs';

const backend = (
  process.env.OPENMRS_BACKEND ??
  process.env.O4_BACKEND_URL ??
  'http://localhost:8080'
).replace(/\/(openmrs\/?)?$/, '');
const user = process.env.OPENMRS_USER ?? process.env.O4_BACKEND_USER ?? 'admin';
const password = process.env.OPENMRS_PASSWORD ?? process.env.O4_BACKEND_PASSWORD ?? 'Admin123';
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
const sources = await idsByName('conceptsource');
const mapTypes = await idsByName('conceptmaptype');
// Concepts are named by `key` in the dictionary file: a CIEL concept ("CIEL 1440") or a setting.
const idOfKey = new Map([
  ...(dictionary.existing ?? []).map((c) => [c.key, c.uuid]),
  ...dictionary.concepts.map((c) => [c.key, c.uuid]),
]);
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

/** The reference term of a standard code, made first if the backend has none (the concept comes after). */
async function referenceTerm(sourceName, code) {
  const source = need(sources, sourceName, 'concept source');
  const found = await get(
    `/conceptreferenceterm?source=${source}&codeOrName=${encodeURIComponent(code)}&v=custom:(uuid,code)&limit=20`,
  );
  const same = (found?.results ?? []).find((term) => term.code === code);
  if (same !== undefined) return same.uuid;
  return (await post('/conceptreferenceterm', { code, conceptSource: source })).uuid;
}

// Answers are listed before the questions that use them. The backend answers HTTP 500 to making a
// concept twice, so each is looked for first; and it will not add an answer to a question that
// exists (HTTP 400), so a question gets its whole list of answers when it is made.
for (const concept of dictionary.concepts) {
  if ((await get(`/concept/${concept.uuid}`)) !== undefined) {
    alreadyThere += 1;
    continue;
  }
  const mappings = [];
  for (const map of concept.mappings ?? []) {
    mappings.push({
      conceptReferenceTerm: await referenceTerm(map.source, map.code),
      conceptMapType: need(mapTypes, map.type, 'concept map type'),
    });
  }
  await post('/concept', {
    uuid: concept.uuid,
    names: [{ name: concept.name, locale: 'en', conceptNameType: 'FULLY_SPECIFIED' }],
    datatype: need(datatypes, concept.datatype, 'datatype'),
    conceptClass: need(classes, concept.class, 'concept class'),
    ...(concept.units === undefined ? {} : { units: concept.units }),
    ...(concept.lowAbsolute === undefined ? {} : { lowAbsolute: concept.lowAbsolute }),
    ...(concept.hiAbsolute === undefined ? {} : { hiAbsolute: concept.hiAbsolute }),
    ...(concept.allowDecimal === undefined ? {} : { allowDecimal: concept.allowDecimal }),
    ...(concept.answers === undefined
      ? {}
      : { answers: concept.answers.map((key) => need(idOfKey, key, 'concept')) }),
    ...(mappings.length === 0 ? {} : { mappings }),
  });
  added += 1;
  console.log(`added concept: ${concept.name}`);
}

console.log(`Labour care test dictionary: ${added} added, ${alreadyThere} already there.`);
