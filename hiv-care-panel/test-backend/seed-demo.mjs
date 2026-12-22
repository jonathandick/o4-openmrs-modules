#!/usr/bin/env node
// Makes made-up patients in a TEST backend, one for each state of the HIV care panel's mockups, so
// that the page can be looked at by hand and photographed. Test data only. Run after set-up.mjs:
//
//   node hiv-care-panel/test-backend/seed-demo.mjs [out.json]
//
// Every patient is new each run (names carry "(made up)"); it prints the patients' ids as JSON, and
// writes them to out.json if a path is given. Nothing is written but patients, visits-free
// encounters, observations, drug orders, enrolments and one appointment, all through REST.
import { writeFileSync } from 'node:fs';

const backend = process.env.O4_BACKEND_URL ?? process.env.OPENMRS_BACKEND ?? 'http://localhost:8080';
const rest = `${backend.replace(/\/+$/, '').replace(/\/openmrs$/, '')}/openmrs/ws/rest/v1`;
const headers = {
  Authorization: `Basic ${Buffer.from(`${process.env.O4_BACKEND_USER ?? process.env.OPENMRS_USER ?? 'admin'}:${process.env.O4_BACKEND_PASSWORD ?? process.env.OPENMRS_PASSWORD ?? 'Admin123'}`).toString('base64')}`,
  'Content-Type': 'application/json',
  Accept: 'application/json',
};
const call = async (method, path, body) => {
  const r = await fetch(`${rest}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${(await r.text()).slice(0, 400)}`);
  return r.status === 204 ? undefined : r.json();
};
const get = (p) => call('GET', p);
const post = (p, b) => call('POST', p, b);
const id = (ciel) => String(ciel).padEnd(36, 'A');
const C = { diagnosis: id(160554), artStart: id(159599), who: id(5356), cd4: id(5497), vl: id(856), vlq: id(1305), returnVisit: id(5096) };
const ANSWER = { notDetected: id(1302), beyond: id(1306), poor: id(1305).replace('1305', '1305'), who2: id(1205), who3: id(1206), who1: id(1204) };
const PROGRAM = '64f950e6-1b07-4ac0-8e7e-f3e148f3463f';

const idType = (await get('/patientidentifiertype?v=default')).results.find((t) => t.display === 'OpenMRS ID').uuid;
const source = (await get('/idgen/identifiersource?v=full')).results.find((s) => s.identifierType.uuid === idType && !s.retired).uuid;
const location = (await get('/location?q=Outpatient%20Clinic&v=default')).results[0].uuid;
const encounterType = (await get('/encountertype?v=default&limit=1')).results[0].uuid;
const careSetting = (await get('/caresetting?v=default')).results.find((c) => c.display === 'Outpatient' || /out/i.test(c.display)).uuid;
const provider = (await get('/session')).currentProvider?.uuid ?? (await get('/provider?v=default&limit=1')).results[0].uuid;

async function patient(given, family, gender, birthdate) {
  const { identifier } = await post(`/idgen/identifiersource/${source}/identifier`, {});
  const p = await post('/patient', {
    person: { gender, birthdate, names: [{ givenName: given, familyName: family }] },
    identifiers: [{ identifier, identifierType: idType, location, preferred: true }],
  });
  return p.uuid;
}
const at = (day) => `${day}T09:00:00.000+0000`;
const obs = (person, concept, day, value) => post('/obs', { person, concept, obsDatetime: at(day), value });
const vl = (p, day, n) => obs(p, C.vl, day, n);
const vlq = (p, day, answer) => obs(p, C.vlq, day, answer);
async function enrol(p, from, to, outcome) {
  const e = await post('/programenrollment', { patient: p, program: PROGRAM, dateEnrolled: at(from), location });
  if (to) await post(`/programenrollment/${e.uuid}`, { dateCompleted: at(to), ...(outcome ? { outcome } : {}) });
}
async function order(p, drugConcept, day) {
  const enc = await post('/encounter', { patient: p, encounterType, location, encounterDatetime: at(day) });
  await post('/order', {
    type: 'drugorder', patient: p, concept: drugConcept, orderer: provider, careSetting, encounter: enc.uuid,
    dateActivated: at(day), action: 'NEW', urgency: 'ROUTINE', dosingType: 'org.openmrs.FreeTextDosingInstructions',
    dosingInstructions: 'One tablet daily', quantity: 30, quantityUnits: id(1513), numRefills: 0,
  });
}
async function appointment(p, startMs) {
  const service = (await get('/appointmentService/all/default')).find((s) => s.name === 'General Medicine service');
  await post('/appointment', {
    patientUuid: p, serviceUuid: service.uuid, startDateTime: startMs, endDateTime: startMs + 1800000,
    appointmentKind: 'Scheduled', locationUuid: location, providers: [],
  });
}

const out = {};

// 1. Enrolled, suppressed, nothing due (mockup 1).
{
  const p = (out.enrolled = await patient('Amina', 'Testpatient (made up)', 'F', '1990-06-15'));
  await enrol(p, '2024-03-10');
  await obs(p, C.diagnosis, '2024-02-20', '2024-02-20');
  await obs(p, C.artStart, '2024-03-12', '2024-03-12');
  await obs(p, C.who, '2024-03-12', ANSWER.who2);
  await obs(p, C.cd4, '2025-03-01', 380);
  await obs(p, C.cd4, '2025-09-03', 540);
  await vl(p, '2024-09-10', 1450);
  await vlq(p, '2025-03-09', ANSWER.beyond);
  await vl(p, '2025-09-02', 180);
  await vlq(p, '2026-09-04', ANSWER.notDetected);
  await order(p, id(161364), '2024-03-12'); // lamivudine / tenofovir disoproxil
  await order(p, id(165085), '2024-03-12'); // dolutegravir
  await appointment(p, Date.UTC(2027, 0, 15, 9, 30));
}
// 2. Not enrolled, nothing recorded (mockup 2).
out.notEnrolled = await patient('Joseph', 'Madeup', 'M', '1997-03-02');
// 3. Not suppressed (mockup 3).
{
  const p = (out.notSuppressed = await patient('Grace', 'Fictional', 'F', '1985-08-20'));
  await enrol(p, '2023-01-05');
  await obs(p, C.diagnosis, '2022-12-14', '2022-12-14');
  await obs(p, C.artStart, '2023-01-06', '2023-01-06');
  await obs(p, C.who, '2023-01-06', ANSWER.who3);
  await obs(p, C.cd4, '2026-11-02', 210);
  await vlq(p, '2024-10-03', ANSWER.notDetected);
  await vl(p, '2025-10-30', 640);
  await vl(p, '2026-11-02', 12400);
  await order(p, id(161361), '2023-01-06');
  await obs(p, C.returnVisit, '2026-11-02', '2027-02-03');
}
// 4. Overdue (mockup 4).
{
  const p = (out.overdue = await patient('Peter', 'Notreal', 'M', '1974-04-09'));
  await enrol(p, '2021-06-01');
  await obs(p, C.diagnosis, '2021-05-20', '2021-05-20');
  await obs(p, C.artStart, '2021-06-02', '2021-06-02');
  await obs(p, C.who, '2021-06-02', ANSWER.who1);
  await obs(p, C.cd4, '2022-06-01', 720);
  await vl(p, '2025-08-14', 90);
  await order(p, id(165606), '2024-09-09');
}
// 7. Previously enrolled (mockup 7).
{
  const p = (out.previouslyEnrolled = await patient('Amina', 'Pastenrol (made up)', 'F', '1990-06-15'));
  await enrol(p, '2024-03-10', '2026-12-18', id(159492));
  await vlq(p, '2026-09-04', ANSWER.notDetected);
}
console.log(JSON.stringify(out, null, 2));
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(out, null, 2));
