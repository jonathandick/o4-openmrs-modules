// Amendment 3, scenario 72: the test set-up uses existing concepts. A script-level check of the
// test set-up (`test-backend/labour-care-guide/set-up.mjs` and the test site's settings file beside
// it) against a FRESH test backend, with no browser (the amendment's check plan). It runs the
// set-up twice itself, so it must be given a backend on which the set-up has not been run: in the
// foundation, `harness/reset.sh` (or `docker compose down -v` and up) first.
//
//   node --test labour-care-guide/checks/set-up/*.test.mts
//
// OPENMRS_URL (default http://localhost:8080/openmrs), OPENMRS_USER, OPENMRS_PASSWORD as for the
// browser scenarios; LCG_SETUP_DIR, the set-up's folder (default this repository's own).
// Fault 81 (a CIEL concept made under an id of its own, or with no mapping) must turn it red.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CIEL_OF_SETTING, NEW_SETTINGS, OLD_SETTINGS, idOfCiel } from '../clinical/answers.mts';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const setUpDir = resolve(process.env['LCG_SETUP_DIR'] ?? join(repo, 'test-backend', 'labour-care-guide'));
const openmrs = process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
const user = process.env['OPENMRS_USER'] ?? 'admin';
const password = process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
const rest = `${openmrs}/ws/rest/v1`;
const headers = { Authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`, Accept: 'application/json' };

async function get<T>(path: string): Promise<T | undefined> {
  const r = await fetch(`${rest}/${path}`, { headers });
  if (r.status === 404) return undefined;
  if (!r.ok) throw new Error(`GET ${path}: ${String(r.status)} ${(await r.text()).slice(0, 300)}`);
  return (await r.json()) as T;
}

interface Concept {
  uuid: string;
  datatype: { display: string };
  answers?: { uuid: string }[];
  mappings?: { display?: string; conceptMapType?: { display?: string }; conceptReferenceTerm?: { code?: string; display?: string; conceptSource?: { display?: string } } }[];
}
const concept = (uuid: string) =>
  get<Concept>(
    `concept/${uuid}?v=custom:(uuid,datatype:(display),answers:(uuid),mappings:(conceptMapType:(display),conceptReferenceTerm:(code,display,conceptSource:(display))))`,
  );
const hasMap = (c: Concept, type: RegExp, source: RegExp, code: string): boolean =>
  (c.mappings ?? []).some(
    (m) =>
      type.test(m.conceptMapType?.display ?? '') &&
      source.test(m.conceptReferenceTerm?.conceptSource?.display ?? '') &&
      m.conceptReferenceTerm?.code === code,
  );

// "The test set-up": the 27 CIEL concepts it adds. The datatype is CIEL's, as the amendment or
// docs/concepts.md states it; `undefined` where neither states it (not checked; see the README).
const CIEL_ADDED: Record<number, string | undefined> = {
  1053: 'Numeric', 1440: 'Numeric', 5599: 'Datetime', 5630: 'Coded', 1170: 'Coded', 1171: 'N/A',
  118159: 'N/A', 127244: 'N/A', 159488: 'Coded', 159492: 'N/A', 159495: 'Text', 160649: 'Date',
  160710: 'Datetime', 162261: 'Numeric', 163104: 'Text', 163446: 'Coded', 164148: undefined,
  164899: 'N/A', 164900: 'Coded', 166527: 'Coded', 166528: 'Numeric', 166529: 'Numeric',
  167151: undefined, 168727: undefined, 168728: undefined, 168729: undefined, 170029: 'Text',
};
// The answers the set-up adds whose datatype and class the amendment states (read from CIEL on Open
// Concept Lab, just above "Tried against the Docker test backend"): each datatype N/A, class Finding.
const CIEL_ANSWER_KIND: Record<number, [datatype: string, conceptClass: string]> = {
  164148: ['N/A', 'Finding'], 167151: ['N/A', 'Finding'], 168727: ['N/A', 'Finding'],
  168728: ['N/A', 'Finding'], 168729: ['N/A', 'Finding'],
};
// The answer lists the set-up gives the coded questions it adds (the module's lists).
const ANSWERS_OF: Record<number, number[]> = {
  5630: [1170, 118159, 1171],
  159488: [159492],
  163446: [164899, 1115, 168727, 168728, 168729, 155311],
  164900: [127244, 164899, 1067],
  166527: [1107, 1362, 1363, 1364],
};
// Used as the test backend already has them (15).
const CIEL_THERE = [1065, 1066, 1067, 167156, 1107, 1362, 1363, 1364, 1365, 664, 1874, 1115, 155311, 1875, 161442];

// The 16 concepts of the module's own that are mapped, by setting: map type, source, code.
const SAME = /^SAME[- ]AS$/i;
const NARROWER = /^NARROWER[- ]THAN$/i;
const RELATED = /^Associated with$/i; // "Related mapping" on the test backend (the amendment).
const SNOMED = /SNOMED/i;
const MAPPED_OWN: Record<string, [RegExp, RegExp, string][]> = {
  activeLabourDiagnosed: [[NARROWER, /^CIEL$/, '163444']],
  labourOnsetSpontaneous: [[SAME, SNOMED, '84457005']],
  labourOnsetInduced: [[SAME, SNOMED, '112070001'], [RELATED, /^CIEL$/, '151750']],
  postureSupine: [[SAME, SNOMED, '40199007']],
  postureMobile: [[SAME, SNOMED, '160680006']],
  fhrDeceleration: [[SAME, SNOMED, '364364001']],
  decelerationEarly: [[SAME, SNOMED, '251674005']],
  decelerationVariable: [[SAME, SNOMED, '789258006']],
  fetalPositionPosterior: [[SAME, SNOMED, '37235006']],
  contractionDuration: [[SAME, SNOMED, '364274001']],
  pushingBegan: [[SAME, SNOMED, '249163006']],
  fetalPosition: [[SAME, /LOINC/i, '11874-5']],
  caput: [[NARROWER, SNOMED, '82729001']],
  painRelief: [[RELATED, SNOMED, '397955000']],
  oralFluid: [[RELATED, SNOMED, '225579004']],
  riskFactors: [[RELATED, /^CIEL$/, '160079']],
};
// The 5 of the module's own with no standard code.
const UNMAPPED_OWN = ['labourOnset', 'companion', 'voidedObservation', 'posture', 'fetalPositionTransverse'];

// The 39 made-up ids of the set-up before amendment 3 (test-dictionary.json at e9aca44).
const MADE_UP = [
  '1c4a6203-1312-4737-9337-ce53bf3abc64', '32d7aa5b-bd7c-4e7f-90ba-e7c9afb4b303', 'e91421fc-d1c6-49b6-a9d6-7f0b0637f4eb',
  '1a7d8ec8-6276-410b-817b-12132a70ed71', '3420f3ef-3153-4edc-b12c-1abb75a7b26e', '235db6dc-322d-4a85-845f-774ed1021b88',
  '9901e4d1-cd8b-4f0d-a923-ccfc97f2b89d', '4e8c3d1c-20d7-4c19-82e5-e448a6ffb170', '05acdaf0-1c38-4bad-99d2-f766d942810f',
  'e6bf877c-d3d4-4558-85db-3b9215def9a3', 'c7a011a2-cdb9-4bb9-ba69-4e696f4e31d6', '65483a66-46ae-4ba5-a5d2-0b90a475d3c9',
  '20fbe41b-9c12-43cd-9509-db10471de9d6', 'f690b37a-6ad5-4edc-962c-387c018a3598', '2cbc352c-06db-5277-9867-d441e77b4264',
  '7147c76a-7001-565f-a029-95580bf721bd', 'e8954eed-cbd8-58ab-a0bb-ab9992d81c2a', 'fb3b8c93-5ebc-56f7-88b1-105846f0d901',
  'ef867a71-73c0-5cc5-a0b9-7e51cdec290a', '6d68eaa3-02d5-59da-a78a-d3bb87747fdf', 'd6407221-97a7-59d6-8c32-243e671906ba',
  '748e4593-5ae1-50f6-94d0-31a09c5cd694', '85030a8c-52e8-5e7b-913d-35ebae5ca23e', '83aaa40d-578a-5e5c-8402-bfd3e744a341',
  'dfb08e4f-3be2-5962-99be-be548e42fb7d', '4febdb74-3e37-52b5-a115-f44e21572e89', 'f656d59a-f92a-5a30-8273-3b5707162b9e',
  '6ad73321-4224-5d00-a013-3c36cdbcb07a', '5aaad43d-965f-5905-a1b5-b474a33bcf91', 'ef4b8b7b-b93b-5a5a-b923-bb70b318e7e3',
  '8e6e7098-3851-5ca4-aa2b-0e41d125a953', 'e967c98c-076d-55ab-8cb7-ff6741f400fd', 'd5e6257b-c156-57d4-9b98-d4c3f870bfdb',
  '6dc225e9-a5a8-547b-a816-e1f17d96c606', '9f1a632c-1469-55e2-a808-290ffc210eb5', '89f0bfe8-da91-59e6-a50c-2861e0fe6802',
  '2dfc75f9-51e6-5c32-a7a2-793174de7724', 'e3637581-d452-58a0-ae2f-3854dbb497c6', 'f9bea9cf-06b4-508f-a724-e5900b9ed16c',
];
// The encounter types stay.
const ENCOUNTER_TYPES = ['e7124724-ccd2-4aab-b029-5c58463c65c8', 'b5f965a7-ee49-5cae-a2ec-383d820e17c7'];

function runSetUp(): { status: number | null; out: string; last: string } {
  const backend = openmrs.replace(/\/openmrs\/?$/, '');
  const r = spawnSync(process.execPath, [join(setUpDir, 'set-up.mjs')], {
    env: { ...process.env, OPENMRS_BACKEND: backend, OPENMRS_USER: user, OPENMRS_PASSWORD: password },
    encoding: 'utf8',
    timeout: 10 * 60_000,
  });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  const lines = (r.stdout ?? '').trim().split('\n');
  return { status: r.status, out, last: lines[lines.length - 1] ?? '' };
}
const lastLine = /^Labour care test dictionary: (\d+) added, (\d+) already there\.$/;

const siteSettings = (): { encounterTypeUuid?: string; concepts: Record<string, string> } =>
  (JSON.parse(readFileSync(join(setUpDir, 'site-settings.json'), 'utf8')) as Record<string, never>)['@o4-modules/labour-care'];

describe('72. The test set-up uses existing concepts', { concurrency: false }, () => {
  test('the backend is fresh: none of the 39 made-up ids, none of the 27 CIEL concepts the set-up adds', async () => {
    const there: string[] = [];
    for (const id of MADE_UP) if (await get(`concept/${id}`)) there.push(id);
    for (const n of Object.keys(CIEL_ADDED)) if (await get(`concept/${idOfCiel(Number(n))}`)) there.push(`CIEL ${n}`);
    assert.deepEqual(there, [], 'not a fresh test backend: reset it (harness/reset.sh in the foundation) and run again');
  });

  let first: ReturnType<typeof runSetUp>;
  test('the set-up runs', () => {
    first = runSetUp();
    assert.equal(first.status, 0, `the set-up failed:\n${first.out}`);
    assert.match(first.last, lastLine, 'its last line, words unchanged');
  });

  test('each of the 27 CIEL concepts is there under its CIEL id, with its CIEL datatype and a SAME-AS mapping, found by that mapping', async () => {
    const problems: string[] = [];
    for (const [n, datatype] of Object.entries(CIEL_ADDED)) {
      const id = idOfCiel(Number(n));
      const c = await concept(id);
      if (!c) {
        problems.push(`CIEL ${n}: no concept under ${id}`);
        continue;
      }
      if (datatype !== undefined && c.datatype.display !== datatype) problems.push(`CIEL ${n}: datatype ${c.datatype.display}, not ${datatype}`);
      if (!hasMap(c, SAME, /^CIEL$/, n)) problems.push(`CIEL ${n}: no SAME-AS mapping to CIEL ${n}`);
      const found = await get<{ results: { uuid: string }[] }>(`concept?source=CIEL&code=${n}`);
      if (!(found?.results ?? []).some((r) => r.uuid === id)) problems.push(`CIEL ${n}: not found by its mapping (?source=CIEL&code=${n})`);
    }
    assert.deepEqual(problems, []);
  });

  test('CIEL 164148, 167151, 168727, 168728 and 168729 are each made with datatype N/A and class Finding', async () => {
    const problems: string[] = [];
    for (const [n, [datatype, conceptClass]] of Object.entries(CIEL_ANSWER_KIND)) {
      const id = idOfCiel(Number(n));
      const c = await get<{ datatype: { display: string }; conceptClass: { display: string } }>(
        `concept/${id}?v=custom:(datatype:(display),conceptClass:(display))`,
      );
      if (!c) {
        problems.push(`CIEL ${n}: no concept under ${id}`);
        continue;
      }
      if (c.datatype.display !== datatype) problems.push(`CIEL ${n}: datatype ${c.datatype.display}, not ${datatype}`);
      if (c.conceptClass.display !== conceptClass) problems.push(`CIEL ${n}: class ${c.conceptClass.display}, not ${conceptClass}`);
    }
    assert.deepEqual(problems, []);
  });

  test('the coded CIEL questions it adds hold the module\'s answers', async () => {
    const problems: string[] = [];
    for (const [n, answers] of Object.entries(ANSWERS_OF)) {
      const c = await concept(idOfCiel(Number(n)));
      const held = new Set((c?.answers ?? []).map((a) => a.uuid));
      for (const a of answers) if (!held.has(idOfCiel(a))) problems.push(`CIEL ${n} lacks the answer CIEL ${String(a)}`);
    }
    assert.deepEqual(problems, []);
  });

  test('the 15 CIEL concepts it uses as the test backend has them are there', async () => {
    const missing: number[] = [];
    for (const n of CIEL_THERE) if (!(await get(`concept/${idOfCiel(n)}`))) missing.push(n);
    assert.deepEqual(missing, []);
  });

  test('the test site\'s settings file names the 69 concept settings, each a concept that exists', async () => {
    const s = siteSettings();
    assert.deepEqual(Object.keys(s.concepts).sort(), [...OLD_SETTINGS, ...NEW_SETTINGS].sort(), 'exactly the 69 settings');
    const missing: string[] = [];
    for (const [name, id] of Object.entries(s.concepts)) if (!(await get(`concept/${id}`))) missing.push(`${name} (${id})`);
    assert.deepEqual(missing, [], 'settings that name no concept');
  });

  test('each setting the amendment points at a CIEL concept names that CIEL concept', () => {
    const s = siteSettings();
    const wrong = Object.entries(CIEL_OF_SETTING)
      .filter(([name, n]) => s.concepts[name] !== idOfCiel(n))
      .map(([name, n]) => `${name}: ${String(s.concepts[name])}, not CIEL ${String(n)} (${idOfCiel(n)})`);
    assert.deepEqual(wrong, []);
  });

  test('each of the 16 mapped concepts of the module\'s own holds its mapping', async () => {
    const s = siteSettings();
    const problems: string[] = [];
    for (const [name, maps] of Object.entries(MAPPED_OWN)) {
      const id = s.concepts[name];
      const c = id ? await concept(id) : undefined;
      if (!c) {
        problems.push(`${name}: no concept`);
        continue;
      }
      if (/^\d+A+$/.test(c.uuid)) problems.push(`${name}: under a CIEL-style id, not one of its own`);
      for (const [type, source, code] of maps) if (!hasMap(c, type, source, code)) problems.push(`${name}: no ${String(type)} mapping to ${String(source)} ${code}`);
    }
    for (const name of UNMAPPED_OWN) if (!s.concepts[name] || !(await get(`concept/${s.concepts[name]}`))) problems.push(`${name}: no concept`);
    assert.deepEqual(problems, []);
  });

  test('none of the 39 made-up ids exists; the two encounter types do', async () => {
    const there: string[] = [];
    for (const id of MADE_UP) if (await get(`concept/${id}`)) there.push(id);
    assert.deepEqual(there, [], 'made-up concepts still made');
    for (const id of ENCOUNTER_TYPES) assert.ok(await get(`encountertype/${id}`), `encounter type ${id}`);
    assert.equal(siteSettings().encounterTypeUuid, ENCOUNTER_TYPES[0]);
  });

  test('run a second time, the set-up adds nothing and fails nothing', () => {
    const second = runSetUp();
    assert.equal(second.status, 0, `the second run failed:\n${second.out}`);
    const m = lastLine.exec(second.last);
    assert.ok(m, `its last line: ${second.last}`);
    assert.equal(m[1], '0', 'nothing added the second time');
    const firstAdded = Number(lastLine.exec(first?.last ?? '')?.[1] ?? NaN);
    assert.equal(Number(m[2]), firstAdded + Number(lastLine.exec(first?.last ?? '')?.[2] ?? NaN), 'all already there');
  });
});
