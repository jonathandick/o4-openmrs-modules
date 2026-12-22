#!/usr/bin/env node
// Adds to a TEST backend what the billing module's checks need and the backend lacks: the payment modes
// "Mobile money" and "Insurance" and five made-up billable services with made-up prices. Test data only.
//
//   node billing/test-backend/set-up.mjs
//
// Safe to run twice: each thing is looked up by its exact name first, and only what is missing is made;
// nothing that is there is changed. A service of the same name with other prices is left as it is, with
// a warning. Exits 0 when everything is there, non-zero (naming what failed) otherwise.
//
// Environment: O4_BACKEND_URL (default http://localhost:8080; with or without /openmrs at its end), O4_BACKEND_USER (default admin),
// O4_BACKEND_PASSWORD (default Admin123, the test backend's published password).
const backend = (process.env.O4_BACKEND_URL ?? process.env.OPENMRS_BACKEND ?? 'http://localhost:8080').replace(/\/$/, '');
const user = process.env.O4_BACKEND_USER ?? process.env.OPENMRS_USER ?? 'admin';
const password = process.env.O4_BACKEND_PASSWORD ?? process.env.OPENMRS_PASSWORD ?? 'Admin123';
const rest = `${backend.replace(/\/openmrs$/, '')}/openmrs/ws/rest/v1`;
const headers = {
  Authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`,
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

const SERVICE_TYPE = '161627AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'; // "General medicine service"
const MODES = ['Mobile money', 'Insurance'];
const SERVICES = [
  { name: 'Consultation', shortName: 'CONS', prices: { Cash: 500.0, Insurance: 800.0 } },
  { name: 'Malaria rapid test', shortName: 'MRDT', prices: { Cash: 250.0, Insurance: 400.0 } },
  { name: 'Full blood count', shortName: 'FBC', prices: { Cash: 650.0 } },
  { name: 'Wound dressing', shortName: 'DRSG', prices: { Cash: 150.5, Insurance: 200.0 } },
  { name: 'Chest X-ray', shortName: 'CXR', prices: { Cash: 1200.0, Insurance: 1500.0 } },
];

async function call(method, path, body) {
  const answer = await fetch(`${rest}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await answer.text();
  return { ok: answer.ok, status: answer.status, text, json: () => (text ? JSON.parse(text) : undefined) };
}

const failures = [];
const attempt = async (what, work) => {
  try {
    await work();
  } catch (error) {
    failures.push(`${what}: ${error.message}`);
  }
};

async function modes() {
  const answer = await call('GET', '/billing/paymentMode?v=custom:(uuid,name,retired)&limit=100');
  if (!answer.ok) throw new Error(`GET paymentMode: ${answer.status} ${answer.text.slice(0, 200)}`);
  return answer.json().results;
}

for (const name of MODES) {
  await attempt(`payment mode "${name}"`, async () => {
    if ((await modes()).some((m) => m.name === name)) return;
    const made = await call('POST', '/billing/paymentMode', { name });
    if (!made.ok) throw new Error(`POST paymentMode: ${made.status} ${made.text.slice(0, 200)}`);
    console.log(`added payment mode: ${name}`);
  });
}

const modeUuids = new Map();
await attempt('reading the payment modes', async () => {
  for (const m of await modes()) if (!m.retired && !modeUuids.has(m.name)) modeUuids.set(m.name, m.uuid);
});

const SERVICE_REP = 'custom:(uuid,name,servicePrices:(uuid,name,price,paymentMode:(uuid,name)))';
for (const service of SERVICES) {
  await attempt(`service "${service.name}"`, async () => {
    const found = await call('GET', `/billing/billableService?v=${SERVICE_REP}&limit=100`);
    if (!found.ok) throw new Error(`GET billableService: ${found.status} ${found.text.slice(0, 200)}`);
    const existing = found.json().results.find((s) => s.name === service.name);
    const wanted = Object.entries(service.prices);
    if (existing) {
      const differs = wanted.some(([mode, price]) => !existing.servicePrices.some((p) => p.paymentMode?.name === mode && Number(p.price) === price));
      if (differs) console.warn(`warning: the service "${service.name}" is there with other prices than the module's table; left as it is`);
      return;
    }
    // The backend converts a new service's empty price list badly (HTTP 500 after saving it): make the
    // service, find it again by name, and set its prices by updating it.
    await call('POST', '/billing/billableService', { name: service.name, shortName: service.shortName, serviceType: SERVICE_TYPE, serviceStatus: 'ENABLED' });
    const again = await call('GET', `/billing/billableService?v=${SERVICE_REP}&limit=100`);
    const made = again.ok ? again.json().results.find((s) => s.name === service.name) : undefined;
    if (!made) throw new Error('the service was not made');
    const servicePrices = wanted.map(([mode, price]) => {
      const paymentMode = modeUuids.get(mode);
      if (!paymentMode) throw new Error(`no payment mode "${mode}"`);
      return { name: mode, price, paymentMode };
    });
    const priced = await call('POST', `/billing/billableService/${made.uuid}`, { servicePrices });
    if (!priced.ok) throw new Error(`POST billableService/${made.uuid}: ${priced.status} ${priced.text.slice(0, 200)}`);
    console.log(`added service: ${service.name}`);
  });
}

if (failures.length > 0) {
  console.error(`The billing set-up failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('The billing test set-up is in place.');
