// Where the checks find the module's clinical folder, and the shapes and made-up values they hand it.
//
// The module is the folder named by BL_MODULE_DIR, or this module's own folder when it is not set.
// Only what "The interface a checks session needs" of the spec names is imported: money.ts,
// bill.ts, payer.ts, price.ts, new-bill.ts, payment.ts, waiver.ts and lists.ts in src/clinical/,
// and the names they export there. Each test file loads only the files it needs, so a missing file
// fails its own tests and no others. The data folder (src/data/) calls the backend through the
// framework and is not loaded here: the browser scenarios check what it reads and saves.
//
// The shapes below are the spec's, written out here in one place, so that if the builder's differ,
// the difference is in this file and is said in ../README.md. Every patient, service, price,
// receipt number and uuid here is made up.
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['BL_MODULE_DIR'] ?? ownModuleDir);

// The module's files are bundled by the foundation's build, so they may import each other without
// the `.ts` ending. Node's own loader does not guess endings: this hook tries `.ts`, `.tsx` and
// `/index.ts` for a relative import that is not found as written. It changes nothing else.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (!specifier.startsWith('.')) throw error;
      for (const ending of ['.ts', '.tsx', '/index.ts']) {
        try {
          return next(specifier + ending, context);
        } catch {
          // try the next ending
        }
      }
      throw error;
    }
  },
});

async function loadFile(name: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', 'clinical', name)).href)) as Record<string, unknown>;
}
function need<T>(m: Record<string, unknown>, file: string, name: string): T {
  if (m[name] === undefined) throw new Error(`src/clinical/${file} exports no ${name}`);
  return m[name] as T;
}

// ---- The shapes the spec gives (money in whole minor units; date-times `YYYY-MM-DDTHH:MM`) ----

export type PayerKind = 'cash' | 'insurance' | 'notSet';
export type Status = 'pending' | 'partlyPaid' | 'paid' | 'waived';
export type Tab = 'all' | Status;
export type Action = 'recordPayment' | 'waive' | 'close';
export type WaiverStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Attribute {
  attributeTypeUuid: string;
  value: string;
}
export interface Payer {
  kind: PayerKind;
  method: string | null;
  scheme: string | null;
  memberNumber: string | null;
}
export interface Price {
  uuid: string;
  name: string;
  amount: number;
  modeUuid: string;
  modeName: string;
}
export interface Service {
  uuid: string;
  name: string;
  shortName: string;
  enabled: boolean;
  prices: Price[];
}
export interface Mode {
  uuid: string;
  name: string;
  retired: boolean;
}
export interface Line {
  uuid: string;
  serviceName: string;
  priceName: string;
  unitPrice: number;
  quantity: number;
  order: number;
}
export interface Payment {
  uuid: string;
  at: string;
  modeUuid: string;
  modeName: string;
  amount: number;
  by: string;
}
export interface Waiver {
  uuid: string;
  amount: number;
  justification: string;
  status: WaiverStatus;
  by: string;
  approvedBy: string | null;
  at: string;
}
export interface Bill {
  uuid: string;
  receiptNumber: string;
  createdAt: string;
  patient: { uuid: string; name: string; identifier: string };
  visitUuid: string | null;
  payer: Payer | null;
  cashierName: string | null;
  backendStatus: string;
  lines: Line[];
  payments: Payment[];
  waiver: Waiver | null;
}
export interface Figures {
  total: number;
  paid: number;
  waived: number;
  balance: number;
  credit: number;
  status: Status;
}
export interface Refusal {
  field: string;
  reason: string;
  with?: number;
}
export interface Reason {
  id: string;
  label: string;
}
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
  waiverReasons: Reason[];
  otherWaiverReason: string;
}
export interface NewBillCandidate {
  payerKind: 'cash' | 'insurance' | null;
  scheme: string;
  memberNumber: string;
  lines: { serviceUuid: string | null; quantity: string }[];
}
export interface NewBillContext {
  visitUuid: string | null;
  visitPayer: Payer;
  services: Service[];
  settings: Settings;
}
export interface PaymentCandidate {
  modeUuid: string | null;
  amount: string;
}
export interface WaiverCandidate {
  how: 'whole' | 'part' | null;
  amount: string;
  reasonId: string | null;
  reasonWords: string;
}
export interface WaiverContext {
  balance: number;
  hasWaiver: boolean;
  reasons: Reason[];
  otherReason: string;
}

// ---- The settings' defaults, as the spec's table gives them ----

export const SETTINGS: Settings = {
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
export const AT = SETTINGS.payerAttributeTypes;

/** The settings with some changed (a fresh copy each time). */
export const withSettings = (change: Partial<Settings>): Settings => ({ ...structuredClone(SETTINGS), ...change });

// ---- Made-up payment modes and services (the set-up script's table, and some for the edges) ----

export const MODE = {
  cash: { uuid: 'mode-cash', name: 'Cash', retired: false },
  bank: { uuid: 'mode-bank', name: 'Bank transfer', retired: false },
  paypal: { uuid: 'mode-paypal', name: 'Paypal', retired: false },
  mobile: { uuid: 'mode-mobile', name: 'Mobile money', retired: false },
  insurance: { uuid: 'mode-insurance', name: 'Insurance', retired: false },
} satisfies Record<string, Mode>;
/** The backend's modes, in an order not the setting's. */
export const MODES: Mode[] = [MODE.cash, MODE.bank, MODE.paypal, MODE.mobile, MODE.insurance];

let priceN = 0;
/** A price of a service: `amount` in minor units, of the mode given. */
export function price(amount: number, mode: Mode = MODE.cash, uuid?: string): Price {
  priceN += 1;
  return { uuid: uuid ?? `price-${String(priceN)}`, name: `${mode.name} price`, amount, modeUuid: mode.uuid, modeName: mode.name };
}
/** A made-up service. */
export function service(uuid: string, name: string, prices: Price[], o: Partial<Service> = {}): Service {
  return { uuid, name, shortName: name.slice(0, 4).toUpperCase(), enabled: true, prices, ...o };
}
const cashIns = (uuid: string, name: string, cash: number, insurance: number | null): Service =>
  service(uuid, name, insurance === null ? [price(cash, MODE.cash, `${uuid}-cash`)] : [price(cash, MODE.cash, `${uuid}-cash`), price(insurance, MODE.insurance, `${uuid}-ins`)]);

/** The five services of the set-up script, with its prices. */
export const SVC = {
  consultation: cashIns('svc-cons', 'Consultation', 50000, 80000),
  malaria: cashIns('svc-mrdt', 'Malaria rapid test', 25000, 40000),
  fbc: cashIns('svc-fbc', 'Full blood count', 65000, null),
  dressing: cashIns('svc-drsg', 'Wound dressing', 15050, 20000),
  xray: cashIns('svc-cxr', 'Chest X-ray', 120000, 150000),
};
/** One of the backend's own services: no price. */
export const NO_PRICE = service('svc-anc', 'Antenatal care', []);
/** A service priced only in a mode that is neither cash nor insurance. */
export const BANK_ONLY = service('svc-bank', 'Bank-only service', [price(30000, MODE.bank)]);
/** A service priced for insurance only. */
export const INSURANCE_ONLY = service('svc-insonly', 'Insurance-only service', [price(90000, MODE.insurance, 'svc-insonly-ins')]);
/** A disabled service with both prices. */
export const DISABLED = service('svc-off', 'Disabled service', [price(10000, MODE.cash), price(20000, MODE.insurance)], { enabled: false });
/** Every made-up service, in an order not the names'. */
export const SERVICES: Service[] = [SVC.xray, NO_PRICE, SVC.malaria, DISABLED, SVC.consultation, BANK_ONLY, SVC.fbc, INSURANCE_ONLY, SVC.dressing];

// ---- Payers ----

export const NOT_SET: Payer = { kind: 'notSet', method: null, scheme: null, memberNumber: null };
export const CASH: Payer = { kind: 'cash', method: 'Cash', scheme: null, memberNumber: null };
export const INSURANCE: Payer = { kind: 'insurance', method: 'Insurance', scheme: 'Mock Health Scheme A', memberNumber: 'MOCK-M-0102' };

// ---- Bills ----

let lineN = 0;
/** A line of a bill: a unit price in minor units and a quantity. */
export function line(unitPrice: number, quantity = 1, serviceName = 'Consultation'): Line {
  lineN += 1;
  return { uuid: `line-${String(lineN)}`, serviceName, priceName: 'Cash price', unitPrice, quantity, order: lineN };
}
let payN = 0;
/** A payment of an amount in minor units. */
export function pay(amount: number, at = '2026-12-21T10:00', mode: Mode = MODE.cash): Payment {
  payN += 1;
  return { uuid: `pay-${String(payN)}`, at, modeUuid: mode.uuid, modeName: mode.name, amount, by: 'Cashier Mock C' };
}
/** A waiver of an amount in minor units, approved unless told. */
export function waiver(amount: number, status: WaiverStatus = 'APPROVED'): Waiver {
  return { uuid: `waiver-${String(amount)}-${status}`, amount, justification: 'Unable to pay', status, by: 'Cashier Mock C', approvedBy: status === 'APPROVED' ? 'Cashier Mock C' : null, at: '2026-12-21T10:10' };
}
let billN = 0;
/** A made-up bill; a total of 50000 (one line) unless lines are given. */
export function bill(o: Partial<Bill> = {}): Bill {
  billN += 1;
  return {
    uuid: `bill-${String(billN)}`,
    receiptNumber: `0001-${String(billN)}`,
    createdAt: '2026-12-21T09:00',
    patient: { uuid: 'patient-1', name: 'Faraji Mockpatient', identifier: 'MOCK-4006' },
    visitUuid: 'visit-1',
    payer: CASH,
    cashierName: 'Cashier Mock C',
    backendStatus: 'PENDING',
    lines: [line(50000)],
    payments: [],
    waiver: null,
    ...o,
  };
}
/** "Cash bill A" of the scenarios: Consultation ×1, Malaria rapid test ×2, Wound dressing ×1, 115050. */
export const billA = (o: Partial<Bill> = {}): Bill =>
  bill({ lines: [line(50000, 1, 'Consultation'), line(25000, 2, 'Malaria rapid test'), line(15050, 1, 'Wound dressing')], ...o });

export const uuids = (bs: { uuid: string }[]): string[] => bs.map((b) => b.uuid);
/** Refusals as `{ field, reason }`, plus `with` when there is one (other fields ignored). */
export const plain = (rs: Refusal[]): Refusal[] => rs.map((r) => (r.with === undefined ? { field: r.field, reason: r.reason } : { field: r.field, reason: r.reason, with: r.with }));

// ---- The module's files ----

export async function moneyFns() {
  const m = await loadFile('money.ts');
  return {
    toMinor: need<(v: number | string) => number>(m, 'money.ts', 'toMinor'),
    toDecimalString: need<(minor: number) => string>(m, 'money.ts', 'toDecimalString'),
    formatMoney: need<(minor: number, currency: string) => string>(m, 'money.ts', 'formatMoney'),
    parseAmount: need<(text: string) => { ok: true; minor: number } | { ok: false; reason: 'required' | 'invalid' }>(m, 'money.ts', 'parseAmount'),
  };
}
export async function billFns() {
  const m = await loadFile('bill.ts');
  return {
    STATUS_RULES: need<{ rule: string; status: Status; when: (f: Omit<Figures, 'status'> & Partial<Figures>) => boolean }[]>(m, 'bill.ts', 'STATUS_RULES'),
    billFigures: need<(b: Bill) => Figures>(m, 'bill.ts', 'billFigures'),
    actionsFor: need<(b: Bill) => Action[]>(m, 'bill.ts', 'actionsFor'),
  };
}
export async function payerFns() {
  const m = await loadFile('payer.ts');
  return {
    readPayer: need<(a: Attribute[], s: Settings) => Payer>(m, 'payer.ts', 'readPayer'),
    payerToSave: need<(c: { payerKind: 'cash' | 'insurance'; scheme: string; memberNumber: string }, s: Settings) => Attribute[]>(m, 'payer.ts', 'payerToSave'),
  };
}
export async function priceFns() {
  const m = await loadFile('price.ts');
  return {
    unitPrice: need<(s: Service, k: PayerKind, st: Settings) => { amount: number; priceUuid: string; priceName: string; basis: 'cash' | 'insurance' } | null>(m, 'price.ts', 'unitPrice'),
    priceList: need<(s: Service[], k: PayerKind, st: Settings) => Service[]>(m, 'price.ts', 'priceList'),
    paymentModesOffered: need<(m: Mode[], k: PayerKind, st: Settings) => { uuid: string; name: string }[]>(m, 'price.ts', 'paymentModesOffered'),
  };
}
export async function newBillFns() {
  const m = await loadFile('new-bill.ts');
  return {
    newBillRefusals: need<(c: NewBillCandidate, x: NewBillContext) => Refusal[]>(m, 'new-bill.ts', 'newBillRefusals'),
    parseQuantity: need<(t: string) => number | null>(m, 'new-bill.ts', 'parseQuantity'),
  };
}
export async function paymentFns() {
  const m = await loadFile('payment.ts');
  return { paymentRefusals: need<(c: PaymentCandidate, x: { balance: number; modesOffered: string[] }) => Refusal[]>(m, 'payment.ts', 'paymentRefusals') };
}
export async function waiverFns() {
  const m = await loadFile('waiver.ts');
  return {
    waiverRefusals: need<(c: WaiverCandidate, x: WaiverContext) => Refusal[]>(m, 'waiver.ts', 'waiverRefusals'),
    waiverToSave: need<(c: WaiverCandidate, x: WaiverContext) => { amount: number; justification: string }>(m, 'waiver.ts', 'waiverToSave'),
  };
}
export async function listFns() {
  const m = await loadFile('lists.ts');
  return {
    dayList: need<(b: Bill[]) => Bill[]>(m, 'lists.ts', 'dayList'),
    patientList: need<(b: Bill[]) => Bill[]>(m, 'lists.ts', 'patientList'),
    filterByStatus: need<(b: Bill[], t: Tab) => Bill[]>(m, 'lists.ts', 'filterByStatus'),
    dayTotals: need<(b: Bill[]) => { bills: number; billed: number; collected: number; waived: number; outstanding: number; byStatus: Record<Status, number> }>(m, 'lists.ts', 'dayTotals'),
    patientTotals: need<(b: Bill[]) => { owing: number; unpaid: number }>(m, 'lists.ts', 'patientTotals'),
    dayBounds: need<(date: string, offsetMinutes: number) => [string, string]>(m, 'lists.ts', 'dayBounds'),
  };
}
