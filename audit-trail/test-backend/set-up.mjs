#!/usr/bin/env node
// Adds to a TEST backend one made-up user, "mock.registrar.e" (person "Registrar Mock E", role
// "System Developer"), so that a check can make records as someone other than the admin. Nothing
// else is added. Test data only. Safe to run twice: it looks first and leaves alone what is there.
// A user that has made records cannot be purged (tried), so this never removes it.
//
//   node audit-trail/test-backend/set-up.mjs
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

// The made-up password of the made-up user (the backend wants upper and lower case and a digit).
const MADE_UP_PASSWORD = 'Registrar123';
const USERNAME = 'mock.registrar.e';

async function get(path) {
  const answer = await fetch(`${rest}${path}`, { headers });
  if (!answer.ok) throw new Error(`GET ${path}: ${answer.status} ${await answer.text()}`);
  return answer.json();
}
async function post(path, body) {
  const answer = await fetch(`${rest}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!answer.ok) throw new Error(`POST ${path}: ${answer.status} ${await answer.text()}`);
  return answer.json();
}

const existing = (await get(`/user?q=${encodeURIComponent(USERNAME)}&v=custom:(uuid,username,retired)`)).results.find(
  (u) => u.username === USERNAME,
);
if (existing !== undefined) {
  console.log(`The user ${USERNAME} is already there.`);
} else {
  const role = (await get('/role?v=custom:(uuid,name)&limit=100')).results.find((r) => r.name === 'System Developer');
  if (role === undefined) throw new Error('The backend has no role "System Developer"');
  const person = await post('/person', {
    names: [{ givenName: 'Registrar', familyName: 'Mock E' }],
    gender: 'F',
    birthdate: '1990-01-01',
  });
  await post('/user', { username: USERNAME, password: MADE_UP_PASSWORD, person: person.uuid, roles: [role.uuid] });
  console.log(`Added the user ${USERNAME}.`);
}
