#!/usr/bin/env node
// Adds to a TEST backend the dictionary entries and the "Critical care chart" encounter type this
// module needs, through the backend's ordinary REST API. Test data only: no backend code is
// changed, and a real site points the module's settings at its own dictionary instead.
//
//   node critical-care-chart/test-backend/set-up.mjs
//
// Safe to run twice: each entry has a fixed id (test-dictionary.json, beside this file). It looks
// before it makes, because the backend answers HTTP 500 to making a concept twice; an entry that
// is already there is left as it is. A coded question is made with its whole answer list.
// The settings that name these ids for a test site are in site-settings.json, beside this file.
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

/** The ids the backend gives its own datatypes, classes, sources and map types, by name. */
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
const idOfSetting = new Map(dictionary.concepts.map((c) => [c.setting, c.uuid]));
let added = 0;
let alreadyThere = 0;

/** The reference term of a source and a code, made first if the backend lacks it. */
async function referenceTerm(sourceName, code) {
  const source = need(sources, sourceName, 'concept source');
  const found = await get(
    `/conceptreferenceterm?source=${source}&codeOrName=${encodeURIComponent(code)}&v=custom:(uuid,code)`,
  );
  const same = found?.results.find((term) => term.code === code);
  if (same !== undefined) return same.uuid;
  return (await post('/conceptreferenceterm', { conceptSource: source, code })).uuid;
}

const type = dictionary.encounterType;
if ((await get(`/encountertype/${type.uuid}`)) === undefined) {
  await post('/encountertype', { uuid: type.uuid, name: type.name, description: type.description });
  added += 1;
  console.log(`added encounter type: ${type.name}`);
} else {
  alreadyThere += 1;
}

// The ones the test backend already has must be there, or the settings file names nothing.
for (const [setting, uuid] of Object.entries(dictionary.existing)) {
  const resource = setting.endsWith('EncounterTypeUuid') ? 'encountertype' : 'concept';
  if ((await get(`/${resource}/${uuid}`)) === undefined) {
    throw new Error(`The test backend lacks ${setting} (${uuid}), which this set-up expects it to have`);
  }
}

// Answers are listed before the questions that use them.
for (const concept of dictionary.concepts) {
  if ((await get(`/concept/${concept.uuid}`)) !== undefined) {
    alreadyThere += 1;
    continue;
  }
  const mappings = [];
  for (const [mapType, source, code] of concept.mappings ?? []) {
    mappings.push({
      conceptReferenceTerm: await referenceTerm(source, code),
      conceptMapType: need(mapTypes, mapType, 'map type'),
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
      : { answers: concept.answers.map((setting) => idOfSetting.get(setting)) }),
    ...(mappings.length === 0 ? {} : { mappings }),
  });
  added += 1;
  console.log(`added concept: ${concept.name}`);
}

console.log(`Critical care chart test dictionary: ${added} added, ${alreadyThere} already there.`);
