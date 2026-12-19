// What the browser scenarios share: the site and the backend, the module's settings, the made-up
// patients, their visits, payers and bills, reading back what was saved, and the steps on the two
// pages. Every name used on the page is from "The interface a checks session needs" of the spec,
// except those listed in ../README.md ("Shapes the checks fix"). Laid out as the other modules'
// checks are; nothing is imported across modules.
//
// Nothing is mocked: the pages read and save to the Docker test backend's billing module. The
// backend is reached here through Playwright's request context, as the admin, to make the made-up
// patients, visits, payers, bills, payments and discounts a scenario starts from, and to read back
// what was saved. It assumes the module's `test-backend/set-up.mjs` has run (the payment modes
// "Mobile money" and "Insurance", and the five priced services). Never a public demo server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, request, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export { expect, test };

export const siteUrl = process.env['BL_SITE_URL'] ?? 'http://localhost:4300/openmrs/spa/';
const backendUrl = process.env['O4_BACKEND_URL'] ?? process.env['OPENMRS_URL'] ?? 'http://localhost:8080/openmrs';
export const adminUser = process.env['O4_BACKEND_USER'] ?? process.env['OPENMRS_USER'] ?? 'admin';
export const adminPassword = process.env['O4_BACKEND_PASSWORD'] ?? process.env['OPENMRS_PASSWORD'] ?? 'Admin123';
export const moduleName = '@o4-modules/billing';
export const loginLocation = 'Outpatient Clinic';
export const cashierPath = 'cashier';
export const chartPath = 'bills';

// ---- The clock ----

/**
 * The browser's zone. Not UTC (the backend times bills in UTC), so a time or a day shown in UTC by
 * mistake is caught; no summer time. The clock itself is not fixed: the server times the bills.
 */
export const timezoneId = 'Africa/Nairobi';
const offsetMinutes = 180;

/** A moment as `YYYY-MM-DDTHH:MM` on the browser's clock. */
export function inZone(ms: number): string {
  return new Date(ms + offsetMinutes * 60_000).toISOString().slice(0, 16);
}
/** Today's date on the browser's clock. */
export const today = (): string => inZone(Date.now()).slice(0, 10);

/** A date-time the backend gave (text with an offset, or milliseconds) as a moment. */
export function moment(v: string | number): number {
  if (typeof v === 'number') return v;
  return Date.parse(v.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
}

// ---- Money, as the spec writes it (the checks' own, to know what the page must show) ----

/** M3: "KES 1,150.50" for 115050. */
export function money(minor: number, currency = settings().currency): string {
  const a = Math.abs(minor);
  const whole = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${minor < 0 ? '-' : ''}${currency} ${whole}.${String(a % 100).padStart(2, '0')}`;
}
/** A backend amount (a decimal number) in minor units. */
export const minor = (v: unknown): number => Math.round(Number(v) * 100);

// ---- The module's settings ----

export interface Settings {
  currency: string;
  cashPointUuid: string;
  paymentModes: string[];
  insurancePaymentMode: string;
  cashPriceMode: string;
  insurancePriceMode: string;
  payerAttributeTypes: { paymentMethod: string; insuranceScheme: string; policyNumber: string };
  payerValues: { cash: string; insurance: string };
  insuranceSchemes: string[];
  waiverReasons: { id: string; label: string }[];
  otherWaiverReason: string;
}
export const defaultSettings: Settings = {
  currency: 'KES',
  cashPointUuid: '54065383-b4d4-42d2-af4d-d250a1fd2590',
  paymentModes: ['Cash', 'Mobile money', 'Insurance'],
  insurancePaymentMode: 'Insurance',
  cashPriceMode: 'Cash',
  insurancePriceMode: 'Insurance',
  payerAttributeTypes: {
    paymentMethod: '8553afa0-bdb9-4d3c-8a98-05fa9350aa85',
    insuranceScheme: '3a988e33-a6c0-4b76-b924-01abb998944b',
    policyNumber: 'aac48226-d143-4274-80e0-264db4e368ee',
  },
  payerValues: { cash: 'Cash', insurance: 'Insurance' },
  insuranceSchemes: ['Mock Health Scheme A', 'Mock Health Scheme B', 'Mock Community Scheme'],
  waiverReasons: [
    { id: 'unableToPay', label: 'Unable to pay' },
    { id: 'exemptService', label: 'Exempt service (by policy)' },
    { id: 'staff', label: 'Staff' },
    { id: 'other', label: 'Other' },
  ],
  otherWaiverReason: 'other',
};

/** BL_SETTINGS, else the module's own `billing/test-backend/site-settings.json`, found from the folder run in, upwards. */
function settingsFile(): string | null {
  if (process.env['BL_SETTINGS']) return process.env['BL_SETTINGS'];
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    for (const f of [join(dir, 'billing', 'test-backend', 'site-settings.json'), join(dir, 'test-backend', 'site-settings.json')]) {
      if (f.includes('billing') && existsSync(f)) return f;
    }
    if (dirname(dir) === dir) return null;
  }
}
let cachedSettings: Settings | undefined;
/** The module's settings from its site settings file, keyed by the module's name, when it is there; else the spec's defaults. */
export function settings(): Settings {
  if (cachedSettings) return cachedSettings;
  const file = settingsFile();
  const all = file ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>) : {};
  cachedSettings = { ...defaultSettings, ...((all[moduleName] ?? {}) as Partial<Settings>) };
  return cachedSettings;
}

// ---- The backend, for set-up and for reading what was saved ----

export async function backend(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: `${backendUrl}/ws/rest/v1/`,
    httpCredentials: { username: adminUser, password: adminPassword, send: 'always' },
  });
}
async function json<T>(r: Awaited<ReturnType<APIRequestContext['get']>>, what: string): Promise<T> {
  if (!r.ok()) throw new Error(`${what}: HTTP ${String(r.status())} ${(await r.text()).slice(0, 400)}`);
  const text = await r.text();
  return (text ? JSON.parse(text) : {}) as T;
}
/** A GET through the backend, as the admin. */
export async function get<T>(path: string): Promise<T> {
  const api = await backend();
  try {
    return await json<T>(await api.get(path), `GET ${path}`);
  } finally {
    await api.dispose();
  }
}
/** A POST through the backend, as the admin. */
export async function post<T>(path: string, data: unknown): Promise<T> {
  const api = await backend();
  try {
    return await json<T>(await api.post(path, { data }), `POST ${path}`);
  } finally {
    await api.dispose();
  }
}
type Uuid = { uuid: string };
type Named = Uuid & { display: string };
type Results<T> = { results: T[] };

const cache = new Map<string, unknown>();
async function once<T>(key: string, f: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, await f());
  return cache.get(key) as T;
}

/** The logged-in user (the admin): the user's uuid, and the names a page may show for them. */
export const theUser = (): Promise<{ uuid: string; names: string[] }> =>
  once('user', async () => {
    const s = await get<{ user?: { uuid?: string; display?: string; person?: { display?: string } } }>('session?v=custom:(user:(uuid,display,person:(display)))');
    const names = [s.user?.person?.display, s.user?.display].filter((x): x is string => !!x);
    if (!s.user?.uuid || names.length === 0) throw new Error('the session names no user');
    return { uuid: s.user.uuid, names };
  });
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Text holding the logged-in user's name (either of them). */
export async function userText(): Promise<RegExp> {
  return new RegExp((await theUser()).names.map(escape).join('|'));
}

export interface PriceRow {
  uuid: string;
  name: string;
  price: number | string;
  paymentMode: { uuid: string; name: string };
}
export interface ServiceRow {
  uuid: string;
  name: string;
  serviceStatus: string;
  servicePrices: PriceRow[];
}
/** The set-up script's services and their prices (cash, insurance; minor units). */
export const PRICES: Record<string, [number, number | null]> = {
  Consultation: [50000, 80000],
  'Malaria rapid test': [25000, 40000],
  'Full blood count': [65000, null],
  'Wound dressing': [15050, 20000],
  'Chest X-ray': [120000, 150000],
};
export type ServiceName = keyof typeof PRICES & string;

/**
 * A service of the set-up script, by its exact name: the first enabled one whose prices are the
 * script's (a service of the same name made by hand with other prices is passed over).
 */
export const serviceNamed = (name: ServiceName): Promise<ServiceRow> =>
  once(`service ${name}`, async () => {
    const v = 'custom:(uuid,name,serviceStatus,servicePrices:(uuid,name,price,paymentMode:(uuid,name)))';
    const all: ServiceRow[] = [];
    let path: string | null = `billing/billableService?v=${v}&limit=100`;
    while (path) {
      const page: Results<ServiceRow> & { links?: { rel: string; uri: string }[] } = await get(path);
      all.push(...page.results);
      const next = page.links?.find((l) => l.rel === 'next')?.uri;
      path = next ? next.replace(/^.*\/ws\/rest\/v1\//, '') : null;
    }
    const s = settings();
    const [cash, ins] = PRICES[name]!;
    const priceOf = (r: ServiceRow, mode: string) => r.servicePrices.find((p) => p.paymentMode.name === mode);
    const found = all.find(
      (r) =>
        r.name === name &&
        r.serviceStatus === 'ENABLED' &&
        minor(priceOf(r, s.cashPriceMode)?.price) === cash &&
        (ins === null ? !priceOf(r, s.insurancePriceMode) : minor(priceOf(r, s.insurancePriceMode)?.price) === ins),
    );
    if (!found) throw new Error(`no enabled service "${name}" with the set-up script's prices; has billing/test-backend/set-up.mjs run?`);
    return found;
  });

/** A payment mode of the backend by its exact name (the first not retired). */
export const modeNamed = (name: string): Promise<{ uuid: string; name: string }> =>
  once(`mode ${name}`, async () => {
    const m = (await get<Results<Uuid & { name: string; retired?: boolean }>>('billing/paymentMode?v=custom:(uuid,name,retired)')).results.find(
      (x) => x.name === name && x.retired !== true,
    );
    if (!m) throw new Error(`no payment mode "${name}"; has billing/test-backend/set-up.mjs run?`);
    return { uuid: m.uuid, name: m.name };
  });

const loginLocationUuid = (): Promise<string> =>
  once('location', async () => {
    const l = (await get<Results<Named>>(`location?q=${encodeURIComponent(loginLocation)}&v=default`)).results.find((x) => x.display === loginLocation);
    if (!l) throw new Error(`no location "${loginLocation}"`);
    return l.uuid;
  });

export interface Patient {
  uuid: string;
  name: string;
  identifier: string;
  /** The active visit, when the scenario starts one. */
  visitUuid: string | null;
}
const letters = (n: number): string => Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');

/**
 * A made-up patient through REST: given name `Madeup`, family name `Billcheck` and six random
 * letters, male, born 4 Apr 1980, with a preferred OpenMRS ID from idgen. With `visit` (the
 * default), an active "Facility Visit" at the login location started 5 minutes before now; with
 * `payer`, its payer set as the module would set it (V2).
 */
export async function madeUpPatient(o: { visit?: boolean; payer?: 'cash' | 'insurance' } = {}): Promise<Patient> {
  const idType = (await get<Results<Named>>('patientidentifiertype?v=default')).results.find((x) => x.display === 'OpenMRS ID');
  if (!idType) throw new Error('no "OpenMRS ID" identifier type');
  const source = (await get<Results<Uuid & { identifierType: Uuid; retired?: boolean }>>('idgen/identifiersource?v=full')).results.find(
    (s) => s.identifierType.uuid === idType.uuid && s.retired !== true,
  );
  if (!source) throw new Error('no idgen source for "OpenMRS ID"');
  const location = await loginLocationUuid();
  const { identifier } = await post<{ identifier: string }>(`idgen/identifiersource/${source.uuid}/identifier`, {});
  const given = 'Madeup';
  const family = `Billcheck${letters(6)}`;
  const patient = await post<Uuid>('patient', {
    person: { gender: 'M', birthdate: '1980-04-04', names: [{ givenName: given, familyName: family }] },
    identifiers: [{ identifier, identifierType: idType.uuid, location, preferred: true }],
  });
  const p: Patient = { uuid: patient.uuid, name: `${given} ${family}`, identifier, visitUuid: null };
  if (o.visit === false) return p;
  const visitType = (await get<Results<Named>>('visittype?v=default')).results.find((t) => t.display === 'Facility Visit');
  if (!visitType) throw new Error('no visit type "Facility Visit"');
  const visit = await post<Uuid>('visit', {
    patient: p.uuid,
    visitType: visitType.uuid,
    location,
    startDatetime: new Date(Date.now() - 5 * 60_000).toISOString(),
  });
  p.visitUuid = visit.uuid;
  if (o.payer) await setPayer(p, o.payer);
  return p;
}

/** The insurance payer of the scenarios. */
export const SCHEME = 'Mock Health Scheme A';
export const MEMBER = 'MOCK-M-0102';

/** Sets the visit's payer through REST, as V2 writes it (`POST /visit/<uuid>/attribute`, in order). */
export async function setPayer(p: Patient, kind: 'cash' | 'insurance'): Promise<void> {
  if (!p.visitUuid) throw new Error('the patient has no visit');
  const s = settings();
  const t = s.payerAttributeTypes;
  const attrs =
    kind === 'cash'
      ? [{ attributeType: t.paymentMethod, value: s.payerValues.cash }]
      : [
          { attributeType: t.paymentMethod, value: s.payerValues.insurance },
          { attributeType: t.insuranceScheme, value: SCHEME },
          { attributeType: t.policyNumber, value: MEMBER },
        ];
  for (const a of attrs) await post(`visit/${p.visitUuid}/attribute`, a);
}

/** The visit's attributes as the backend has them (not voided): `[attribute type uuid, value]`. */
export async function visitAttributes(visitUuid: string): Promise<[string, string][]> {
  const v = await get<{ attributes: { attributeType: Uuid; value: unknown; voided?: boolean }[] }>(
    `visit/${visitUuid}?v=custom:(uuid,attributes:(attributeType:(uuid),value,voided))`,
  );
  return v.attributes.filter((a) => a.voided !== true).map((a) => [a.attributeType.uuid, String(a.value)]);
}

export interface MadeBill {
  uuid: string;
  receipt: string;
  /** The total, minor units. */
  total: number;
}
/** "Cash bill A": Consultation ×1, Malaria rapid test ×2, Wound dressing ×1, KES 1,150.50 for a cash payer. */
export const BILL_A: [ServiceName, number][] = [
  ['Consultation', 1],
  ['Malaria rapid test', 2],
  ['Wound dressing', 1],
];

/**
 * Raises a bill through REST as the module's `createBill` sends it: the patient, their visit (if
 * any), the setting's cash point, status PENDING, the lines in order with the price P1 gives the
 * payer (the insurance price, else the cash price, for `insurance`).
 */
export async function raiseBill(p: Patient, lines: [ServiceName, number][], payer: 'cash' | 'insurance' = 'cash'): Promise<MadeBill> {
  const s = settings();
  const lineItems = [];
  let total = 0;
  for (const [i, [name, quantity]] of lines.entries()) {
    const svc = await serviceNamed(name);
    const pr =
      (payer === 'insurance' ? svc.servicePrices.find((x) => x.paymentMode.name === s.insurancePriceMode) : undefined) ??
      svc.servicePrices.find((x) => x.paymentMode.name === s.cashPriceMode);
    if (!pr) throw new Error(`no price for ${name}`);
    total += minor(pr.price) * quantity;
    lineItems.push({ billableService: svc.uuid, priceUuid: pr.uuid, priceName: pr.name, price: Number(pr.price), quantity, lineItemOrder: i, status: 'PENDING' });
  }
  const made = await post<Uuid & { receiptNumber?: string }>('billing/bill', {
    patient: p.uuid,
    ...(p.visitUuid ? { visit: p.visitUuid } : {}),
    cashPoint: s.cashPointUuid,
    status: 'PENDING',
    payments: [],
    lineItems,
  });
  const back = await readBill(made.uuid);
  return { uuid: made.uuid, receipt: back.receiptNumber, total };
}

/** Posts a payment through REST as `recordPayment` sends it (the amount in minor units). */
export async function payThroughRest(billUuid: string, modeName: string, amountMinor: number): Promise<void> {
  const m = await modeNamed(modeName);
  const amount = amountMinor / 100;
  await post(`billing/bill/${billUuid}/payment`, { instanceType: m.uuid, amount, amountTendered: amount });
}

/** Requests a fixed-amount discount on a bill through REST and gives its uuid (left PENDING). */
export async function requestDiscount(billUuid: string, amountMinor: number, justification = 'Made-up reason for a check'): Promise<string> {
  const d = await post<Uuid>('billing/billDiscount', { bill: billUuid, discountType: 'FIXED_AMOUNT', discountValue: amountMinor / 100, justification });
  return d.uuid;
}
/** Approves or rejects a discount through REST, as the admin. */
export async function decideDiscount(discountUuid: string, status: 'APPROVED' | 'REJECTED'): Promise<void> {
  await post(`billing/billDiscount/${discountUuid}`, { status, approver: (await theUser()).uuid });
}

export interface SavedBill {
  uuid: string;
  receiptNumber: string;
  dateCreated: string;
  status: string;
  patient: { uuid: string; display: string };
  visit: { uuid: string } | null;
  lineItems: { uuid: string; billableService: unknown; priceName?: string; price: number | string; quantity: number; lineItemOrder: number; voided?: boolean }[];
  payments: { uuid: string; amountTendered: number | string; dateCreated: number | string; voided?: boolean; instanceType: { uuid: string; name: string } }[];
  discounts: Record<string, unknown>[] | null;
}
const BILL_READ =
  'custom:(uuid,receiptNumber,dateCreated,status,patient:(uuid,display),visit:(uuid),lineItems:(uuid,billableService,priceName,price,quantity,lineItemOrder,voided),payments:(uuid,amountTendered,dateCreated,voided,instanceType:(uuid,name)),discounts:default)';
/** A bill as the backend has it. */
export const readBill = (uuid: string): Promise<SavedBill> => get<SavedBill>(`billing/bill/${uuid}?v=${BILL_READ}`);
/** A bill's cash point uuid as the backend has it. */
export async function cashPointOf(uuid: string): Promise<string | undefined> {
  const b = await get<{ cashPoint?: { uuid?: string } }>(`billing/bill/${uuid}?v=full`);
  return b.cashPoint?.uuid;
}
/** A bill's discounts not voided, each as the backend gives it (in full when it can be read alone). */
export async function discountsOf(uuid: string): Promise<Record<string, unknown>[]> {
  const ds = ((await readBill(uuid)).discounts ?? []).filter((d) => d['voided'] !== true);
  const out: Record<string, unknown>[] = [];
  for (const d of ds) {
    try {
      out.push({ ...d, ...(await get<Record<string, unknown>>(`billing/billDiscount/${String(d['uuid'])}?v=full`)) });
    } catch {
      out.push(d);
    }
  }
  return out;
}
/** The bills of a patient as the backend lists them. */
export async function billsOf(p: Patient): Promise<SavedBill[]> {
  return (await get<Results<SavedBill>>(`billing/bill?patientUuid=${p.uuid}&v=${BILL_READ}&limit=100`)).results;
}

// ---- Opening the pages ----

/** Logs in through O3's login screens, at the clinic. */
export async function logIn(page: Page): Promise<void> {
  await page.goto(`${siteUrl}login`);
  await page.getByLabel('Username', { exact: true }).fill(adminUser);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill(adminPassword);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login\/location$/);
  await page.getByText(loginLocation, { exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page).toHaveURL(/\/home(\/|$)/);
}

export const cashierUrl = (): string => `${siteUrl}${cashierPath}`;
export const chartUrl = (p: Patient): string => `${siteUrl}patient/${p.uuid}/chart/${chartPath}`;

/** Opens the cashier page fresh (logged in already, unless told to log in). */
export async function openCashier(page: Page, o: { logIn?: boolean; state?: 'ready' | 'error' } = {}): Promise<void> {
  if (o.logIn !== false) await logIn(page);
  await page.goto(cashierUrl());
  await settled(page, 'cashier', o.state);
}
/** Opens the patient's "Bills" page fresh. */
export async function openChart(page: Page, p: Patient, o: { logIn?: boolean; state?: 'ready' | 'error' } = {}): Promise<void> {
  if (o.logIn !== false) await logIn(page);
  await page.goto(chartUrl(p));
  await settled(page, 'chart', o.state);
}
/** The page is drawn and has read the backend. */
export async function settled(page: Page, which: 'cashier' | 'chart', state: 'ready' | 'error' = 'ready'): Promise<void> {
  await expect(bl(page)).toBeVisible({ timeout: 60_000 });
  await expect(bl(page)).toHaveAttribute('data-page', which);
  await expect(bl(page)).toHaveAttribute('data-state', state, { timeout: 30_000 });
}

/**
 * "Cashier" in O3's app menu, opened if it is closed: a link or menu item of those words whose
 * address is not a chart's.
 */
export async function appMenuLink(page: Page): Promise<Locator> {
  const notChart = page.locator(':not([href*="/chart/"])');
  const link = page.getByRole('link', { name: 'Cashier', exact: true }).or(page.getByRole('menuitem', { name: 'Cashier', exact: true })).and(notChart);
  if (!(await link.first().isVisible())) await page.getByRole('button', { name: /app menu/i }).first().click();
  await expect(link.first()).toBeVisible();
  return link.first();
}
/** The chart's left menu, and its entry "Bills". */
export const leftMenu = (page: Page): Locator => page.getByRole('navigation', { name: 'Left navigation' });
export const chartEntry = (page: Page): Locator => leftMenu(page).getByRole('link', { name: 'Bills', exact: true });

/**
 * Makes the backend's answer to `GET /billing/bill` (the lists of bills: by day and by patient)
 * fail with HTTP 500 in the browser. Gives a function that lets it through again.
 */
export async function failBillLists(page: Page): Promise<() => Promise<void>> {
  const match = (url: URL): boolean => /\/ws\/rest\/v1\/billing\/bill\/?$/.test(url.pathname);
  const handler = async (route: Parameters<Parameters<Page['route']>[1]>[0]) => {
    if (route.request().method() !== 'GET') return route.fallback();
    await route.fulfill({ status: 500, contentType: 'application/json', json: { error: { message: 'Made-up failure, by a check.' } } });
  };
  await page.route(match, handler);
  return () => page.unroute(match, handler);
}
/** Makes `POST /billing/bill/<uuid>/payment` fail with HTTP 500 in the browser; gives how many were stopped. */
export async function failPayments(page: Page): Promise<() => number> {
  let n = 0;
  await page.route(
    (url) => /\/ws\/rest\/v1\/billing\/bill\/[^/]+\/payment\/?$/.test(url.pathname),
    async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      n += 1;
      await route.fulfill({ status: 500, contentType: 'application/json', json: { error: { message: 'Made-up failure, by a check.' } } });
    },
  );
  return () => n;
}

// ---- The pages ----

export const bl = (page: Page): Locator => page.locator('[data-bl]');

export type Tab = 'all' | 'pending' | 'partlyPaid' | 'paid' | 'waived';
export const TABS: Tab[] = ['all', 'pending', 'partlyPaid', 'paid', 'waived'];
export const TAB_WORDS: Record<Tab, string> = { all: 'All', pending: 'Pending', partlyPaid: 'Partly paid', paid: 'Paid', waived: 'Waived' };
export type Total = 'bills' | 'billed' | 'collected' | 'waived' | 'outstanding';
export const TOTALS: Total[] = ['bills', 'billed', 'collected', 'waived', 'outstanding'];

export const day = (page: Page): Locator => bl(page).locator('[data-bl-day]');
export const total = (page: Page, k: Total): Locator => bl(page).locator(`[data-bl-total="${k}"]`);
export const tab = (page: Page, k: Tab): Locator => bl(page).locator(`[data-bl-tab="${k}"]`);
export const dayTable = (page: Page): Locator => bl(page).locator('table[data-bl-list="day"]');
export const patientTable = (page: Page): Locator => bl(page).locator('table[data-bl-list="patient"]');
export const emptyLine = (page: Page, k: Tab | 'patient'): Locator => bl(page).locator(`[data-bl-empty="${k}"]`);
export const errorLine = (page: Page): Locator => bl(page).locator('[data-bl-error]');
export const retry = (page: Page): Locator => bl(page).locator('[data-bl-retry]');
export const rowsIn = (scope: Locator): Locator => scope.locator('tr[data-bl-bill]');
/** A bill's row on the page shown (outside the side panel). */
export const row = (page: Page, billUuid: string): Locator => bl(page).locator(`table[data-bl-list] tr[data-bl-bill][data-uuid="${billUuid}"]`);

/** Shows a tab of the cashier page: it is selected and its table (or its empty line) is there. */
export async function showTab(page: Page, k: Tab): Promise<void> {
  if ((await tab(page, k).getAttribute('aria-selected')) !== 'true') await tab(page, k).click();
  await expect(tab(page, k)).toHaveAttribute('aria-selected', 'true');
  await expect(dayTable(page).or(emptyLine(page, k)).first()).toBeVisible();
}
/** The totals' `data-value`s, as numbers. */
export async function totals(page: Page): Promise<Record<Total, number>> {
  const out = {} as Record<Total, number>;
  for (const k of TOTALS) out[k] = Number(await total(page, k).getAttribute('data-value'));
  return out;
}
/** An attribute of every row in a scope, in the order shown. */
export const rowAttr = (scope: Locator, name: string): Promise<string[]> =>
  rowsIn(scope).evaluateAll((rs, n) => rs.map((r) => r.getAttribute(n) ?? ''), `data-${name}`);

/** Each attribute of an element, as the spec names it (`data-` is added). */
export async function expectAttrs(l: Locator, attrs: Record<string, string>, what = ''): Promise<void> {
  await expect(l, what).toHaveCount(1);
  for (const [k, v] of Object.entries(attrs)) await expect(l, `${what} data-${k}`).toHaveAttribute(`data-${k}`, v);
}
/** A bill's row shows its money and status (minor units; S2 status). */
export async function expectRow(r: Locator, want: { total: number; paid: number; waived: number; balance: number; status: string }, what = 'row'): Promise<void> {
  await expectAttrs(r, { total: String(want.total), paid: String(want.paid), waived: String(want.waived), balance: String(want.balance), status: want.status }, what);
  for (const m of [want.total, want.paid, want.waived, want.balance]) await expect(r, `${what} shows ${money(m)}`).toContainText(loosely(money(m)));
  await expect(r).toContainText(STATUS_WORDS[want.status as keyof typeof STATUS_WORDS]);
}
export const STATUS_WORDS = { pending: 'Pending', partlyPaid: 'Partly paid', paid: 'Paid', waived: 'Waived' };

// ---- The chart page ----

export const owing = (page: Page): Locator => bl(page).locator('[data-bl-owing]');
export const unpaid = (page: Page): Locator => bl(page).locator('[data-bl-unpaid]');
export const payerLine = (page: Page): Locator => bl(page).locator('[data-bl-payer]');
export const newBillButton = (page: Page): Locator => bl(page).locator('[data-bl-new-bill]');
export const noVisitLine = (page: Page): Locator => bl(page).locator('[data-bl-no-visit]');

/** The chart's figures: balance owing and unpaid bills, as values and as words. */
export async function expectChartFigures(page: Page, owingMinor: number, unpaidCount: number): Promise<void> {
  await expect(owing(page)).toHaveAttribute('data-value', String(owingMinor));
  await expect(owing(page)).toContainText(loosely(`Balance owing ${money(owingMinor)}`));
  await expect(unpaid(page)).toHaveAttribute('data-value', String(unpaidCount));
  await expect(unpaid(page)).toContainText(loosely(`Unpaid bills ${String(unpaidCount)}`));
}

// ---- The side panel ----

export type PanelKind = 'new' | 'bill' | 'payment' | 'waiver';
export const panel = (page: Page, k?: PanelKind): Locator => bl(page).locator(k ? `[data-bl-panel="${k}"]` : '[data-bl-panel]');
export const field = (scope: Locator, name: string): Locator => scope.locator(`[data-bl-field="${name}"]`);
export const fieldError = (scope: Locator, name: string): Locator => scope.locator(`[data-bl-field-error="${name}"]`);
export const anyFieldError = (scope: Locator): Locator => scope.locator('[data-bl-field-error]');
export const saveButton = (scope: Locator): Locator => scope.locator('[data-bl-save]');
export const closeButton = (scope: Locator): Locator => scope.locator('[data-bl-close]');
export const saveError = (scope: Locator): Locator => scope.locator('[data-bl-save-error]');
export const figure = (scope: Locator, k: 'total' | 'paid' | 'waived' | 'balance' | 'credit'): Locator => scope.locator(`[data-bl-figure="${k}"]`);
export const billStatus = (scope: Locator): Locator => scope.locator('[data-bl-bill-status]');
export const linesIn = (scope: Locator): Locator => scope.locator('tr[data-bl-line]');
export const paymentsIn = (scope: Locator): Locator => scope.locator('tr[data-bl-payment]');
export const waiverPart = (scope: Locator): Locator => scope.locator('[data-bl-waiver]');
export const recordPaymentButton = (scope: Locator): Locator => scope.locator('[data-bl-record-payment]');
export const waiveButton = (scope: Locator): Locator => scope.locator('[data-bl-waive]');
export const newLines = (scope: Locator): Locator => scope.locator('[data-bl-new-line]');
export const newLine = (scope: Locator, i: number): Locator => scope.locator(`[data-bl-new-line][data-index="${String(i)}"]`);
export const addLine = (scope: Locator): Locator => scope.locator('[data-bl-add-line]');
export const newTotal = (scope: Locator): Locator => scope.locator('[data-bl-new-total]');

/** Opens a bill in the side panel from its row's Open, and gives the panel. */
export async function openBill(page: Page, billUuid: string): Promise<Locator> {
  await row(page, billUuid).locator('[data-bl-open]').click();
  const p = panel(page, 'bill');
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('data-bill-uuid', billUuid);
  return p;
}
/** From an open bill, "Record payment" or "Waive", and gives that panel. */
export async function openAction(page: Page, billUuid: string, which: 'payment' | 'waiver'): Promise<Locator> {
  await (which === 'payment' ? recordPaymentButton(panel(page, 'bill')) : waiveButton(panel(page, 'bill'))).click();
  const p = panel(page, which);
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('data-bill-uuid', billUuid);
  return p;
}
/** Opens "New bill" from the chart, and gives the panel. */
export async function openNewBill(page: Page): Promise<Locator> {
  await newBillButton(page).click();
  const p = panel(page, 'new');
  await expect(p).toBeVisible();
  await expect(p).toHaveAttribute('data-bill-uuid', '');
  return p;
}
/** Saves a payment or waiver panel: Save is on; the bill is shown again, read back. */
export async function saveAndShowBill(page: Page, p: Locator, billUuid: string): Promise<Locator> {
  await expect(saveButton(p)).toBeEnabled();
  await saveButton(p).click();
  const b = panel(page, 'bill');
  await expect(b).toBeVisible({ timeout: 30_000 });
  await expect(b).toHaveAttribute('data-bill-uuid', billUuid);
  await expect(bl(page)).toHaveAttribute('data-state', 'ready');
  return b;
}

/** The bill panel's figures (`data-value`s) and the words of each. */
export async function expectFigures(b: Locator, want: Partial<Record<'total' | 'paid' | 'waived' | 'balance' | 'credit', number>>): Promise<void> {
  for (const [k, v] of Object.entries(want)) {
    const f = figure(b, k as 'total');
    await expect(f, `figure ${k}`).toHaveAttribute('data-value', String(v));
    if (k !== 'credit') await expect(f, `figure ${k} words`).toContainText(loosely(money(v)));
  }
}
/** The bill panel's status (S2) and the backend's, when given; the tag's words. */
export async function expectBillStatus(b: Locator, status: keyof typeof STATUS_WORDS, backendStatus?: string): Promise<void> {
  await expect(billStatus(b)).toHaveAttribute('data-status', status);
  await expect(billStatus(b)).toContainText(STATUS_WORDS[status]);
  if (backendStatus) await expect(billStatus(b)).toHaveAttribute('data-backend-status', backendStatus);
}
/** The bill panel's buttons, by A1. */
export async function expectBillActions(b: Locator, recordPayment: boolean, waive: boolean): Promise<void> {
  await expect(recordPaymentButton(b), `"Record payment" ${recordPayment ? '' : 'not '}offered`).toHaveCount(recordPayment ? 1 : 0);
  await expect(waiveButton(b), `"Waive" ${waive ? '' : 'not '}offered`).toHaveCount(waive ? 1 : 0);
  await expect(closeButton(b), '"Close" offered').toHaveCount(1);
  if (recordPayment) await expect(recordPaymentButton(b)).toContainText('Record payment');
  if (waive) await expect(waiveButton(b)).toContainText('Waive');
}

/** The input inside a field (the attribute may be on the input or on what holds it). */
export async function inputOf(f: Locator): Promise<Locator> {
  const tag = await f.first().evaluate((e) => e.tagName);
  return ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) ? f.first() : f.locator('input, select, textarea').first();
}
/** Types into a text field, replacing what is there, and leaves it. */
export async function typeInto(f: Locator, text: string): Promise<void> {
  const input = await inputOf(f);
  await input.fill(text);
  await input.dispatchEvent('change');
  await input.press('Tab');
}
/** What a field's input holds. */
export const valueOf = async (f: Locator): Promise<string> => (await inputOf(f)).inputValue();
/** The radio button of a fieldset with a value. */
export const radio = (f: Locator, value: string): Locator => f.locator(`input[type="radio"][value="${value}"]`);
/** The values of a fieldset's radio buttons, in the page's order. */
export const radioValues = (f: Locator): Promise<string[]> => f.locator('input[type="radio"]').evaluateAll((is) => is.map((i) => (i as HTMLInputElement).value));
/** Chooses a radio button of a fieldset by its value (its label clicked when it has one). */
export async function pick(f: Locator, value: string): Promise<void> {
  const input = radio(f, value);
  await expect(input).toHaveCount(1);
  const id = await input.getAttribute('id');
  const label = id ? f.page().locator(`label[for="${id}"]`) : null;
  if (label && (await label.count()) > 0 && (await label.first().isVisible())) await label.first().click();
  else await input.check({ force: true });
  await expect(input).toBeChecked();
}
/**
 * Chooses an option of a list (a `select`) by its value; `''` the empty first one. When no option
 * has that value, the option whose words are it (the insurance schemes, whose values the spec does
 * not give).
 */
export async function choose(f: Locator, value: string): Promise<void> {
  const input = await inputOf(f);
  const values = await input.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
  await input.selectOption(values.includes(value) ? { value } : { label: value });
}
/** The option values of a list, the empty first one left out. */
export const optionValues = async (f: Locator): Promise<string[]> =>
  (await inputOf(f)).locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter((v) => v !== ''));

/** Chooses a service on a line of the new-bill panel, by the set-up script's name. */
export async function chooseService(p: Locator, i: number, name: ServiceName): Promise<void> {
  await choose(field(p, `lines.${String(i)}.service`), (await serviceNamed(name)).uuid);
}

/** A field refused for a reason (and the line it duplicates), shown; Save off. */
export async function expectRefused(p: Locator, name: string, reason: string, withIndex?: number): Promise<void> {
  const e = p.locator(`[data-bl-field-error="${name}"][data-reason="${reason}"]`);
  await expect(e, `${name} refused as ${reason}`).toHaveCount(1);
  await expect(e).toBeVisible();
  if (withIndex !== undefined) await expect(e).toHaveAttribute('data-with', String(withIndex));
  await expect(saveButton(p), 'Save is off').toBeDisabled();
}
/** A field not refused. */
export async function expectNotRefused(p: Locator, name: string): Promise<void> {
  await expect(fieldError(p, name), `${name} not refused`).toHaveCount(0);
}
/** No refusal at any field, Save on. */
export async function expectAccepted(p: Locator): Promise<void> {
  await expect(anyFieldError(p), 'no refusal').toHaveCount(0);
  await expect(saveButton(p), 'Save is on').toBeEnabled();
}

// ---- Words ----

/** A text as a pattern that allows any spacing between its words, and either apostrophe. */
export function loosely(text: string, flags = ''): RegExp {
  return new RegExp(
    text
      .split(/\s+/)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]"))
      .join('\\s*'),
    flags,
  );
}
