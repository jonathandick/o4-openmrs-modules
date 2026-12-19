// Where the checks find the module's clinical folder, and the shapes and made-up values they hand it.
//
// The module is the folder named by PD_MODULE_DIR, or this module's own folder when it is not set.
// Only what "The interface a checks session needs" of the spec names is imported: quantity.ts,
// order.ts, prescription.ts, dosage.ts, dispense.ts, pause-decline.ts and fulfiller.ts in
// src/clinical/, and the names they export there. Each test file loads only the files it needs, so a
// missing file fails its own tests and no others. The data folder (src/data/) calls the backend
// through the framework and is not loaded here: the browser scenarios check what it reads and saves.
//
// The shapes below are the spec's ("What is read and what is saved"), written out here in one place,
// so that if the builder's differ, the difference is in this file and is said in ../README.md. Every
// patient, identifier, prescriber, order number and uuid here is made up; the drug and reason names
// are those of the test backend.
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['PD_MODULE_DIR'] ?? ownModuleDir);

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

// ---- The shapes the spec gives (quantities in whole hundredths; date-times `YYYY-MM-DDTHH:MM`) ----

export type OrderStatus = 'awaiting' | 'partlyDispensed' | 'paused' | 'dispensed' | 'declined' | 'stopped' | 'expired';
export const ORDER_STATUSES: OrderStatus[] = ['awaiting', 'partlyDispensed', 'paused', 'dispensed', 'declined', 'stopped', 'expired'];
export type PrescriptionStatus = 'toDispense' | 'paused' | 'done';
export type Tab = 'toDispense' | 'paused' | 'all';
export type Action = 'dispense' | 'pause' | 'decline';
export type EventKind = 'dispensed' | 'paused' | 'declined';
export type Fulfiller = 'COMPLETED' | 'ON_HOLD' | 'DECLINED' | null;

export interface Ref {
  uuid: string;
  name: string;
}
export type Dosage =
  | {
      kind: 'simple';
      dose: number | null;
      doseUnit: string | null;
      route: string | null;
      frequency: string | null;
      duration: number | null;
      durationUnit: string | null;
      asNeeded: boolean;
    }
  | { kind: 'freeText'; text: string };

export interface DispenseEvent {
  uuid: string;
  orderUuid: string;
  kind: EventKind;
  at: string;
  recordedAt: string;
  drug: Ref | null;
  quantity: number | null;
  unitCode: string | null;
  unitName: string | null;
  substitution: { typeName: string | null; reasonName: string | null } | null;
  reason: Ref | null;
  by: string | null;
  location: string | null;
}
export interface Order {
  uuid: string;
  orderNumber: string;
  encounterUuid: string;
  patientUuid: string;
  prescribedAt: string;
  prescriber: string;
  backendStatus: string;
  fulfillerStatus: string | null;
  drug: Ref | null;
  concept: Ref | null;
  dosage: Dosage;
  quantity: number;
  quantityUnit: { code: string; name: string };
  refills: number;
  events: DispenseEvent[];
}
export interface Prescription {
  encounterUuid: string;
  prescribedAt: string;
  patient: { uuid: string; name: string; identifier: string };
  location: string | null;
  orders: Order[];
}
export interface Settings {
  expiryDays: number;
}
export interface Refusal {
  field: string;
  reason: string;
}
export interface Medication {
  uuid: string;
  name: string;
  strength: string | null;
  active: boolean;
}
export interface DispenseCandidate {
  quantity: string;
  drugUuid: string | null;
  substitutionTypeUuid: string | null;
  substitutionReasonUuid: string | null;
}
export interface DispenseContext {
  status: OrderStatus;
  left: number;
  formulations: string[];
  order: Order;
  substitutionTypes: string[];
  substitutionReasons: string[];
  providerUuid: string | null;
}
export interface DispenseToSave {
  kind: 'dispensed';
  orderUuid: string;
  patientUuid: string;
  drugUuid: string;
  quantity: number;
  unitCode: string;
  dosageText: string;
  substitution: { typeUuid: string; reasonUuid: string } | null;
}
export interface ReasonContext {
  status: OrderStatus;
  reasons: string[];
  providerUuid: string | null;
}
export interface StatusEventToSave {
  kind: 'paused' | 'declined';
  orderUuid: string;
  patientUuid: string;
  drugUuid: string | null;
  conceptUuid: string | null;
  reasonUuid: string;
}

// ---- The settings' defaults (the clinical folder takes only expiryDays) ----

export const SETTINGS: Settings = { expiryDays: 90 };
/** "Today" in the scenarios' mockups: Monday 21 Dec 2026. */
export const TODAY = '2026-12-21';

// ---- Made-up drugs, units and reasons (names as in the test backend; uuids made up) ----

export const TABLET = { code: 'unit-tablet', name: 'Tablet' };
export const BOX = { code: 'unit-box', name: 'Box' };
export const DRUG = {
  amox: { uuid: 'drug-amox-500', name: 'Amoxicillin 500mg' },
  amoxCo: { uuid: 'drug-amoxco-500', name: 'Amoxycilline Co 500mg' },
  amox250: { uuid: 'drug-amox-250', name: 'Amoxicillin 250mg' },
  para: { uuid: 'drug-para-325', name: 'Acetaminophen 325 mg' },
  advil: { uuid: 'drug-advil-400', name: 'Advil 400mg' },
  azithro: { uuid: 'drug-azithro', name: 'Azithromycin' },
} satisfies Record<string, Ref>;
export const AZITHRO_CONCEPT: Ref = { uuid: 'concept-azithro', name: 'Azithromycin' };
export const REASON = {
  clarify: { uuid: 'reason-clarify', name: 'Prescription/request requires clarification' },
  unavailable: { uuid: 'reason-unavailable', name: 'Medications unavailable' },
} satisfies Record<string, Ref>;
export const SUB_TYPE = { uuid: 'subtype-generic', name: 'Generic composition substitution' };
export const SUB_REASON = { uuid: 'subreason-supplies', name: 'Supplies not available' };

/** T1's first example: 1 Tablet · Oral · Thrice daily · for 7 days. */
export const simple = (o: Partial<Extract<Dosage, { kind: 'simple' }>> = {}): Dosage => ({
  kind: 'simple',
  dose: 1,
  doseUnit: 'Tablet',
  route: 'Oral',
  frequency: 'Thrice daily',
  duration: 7,
  durationUnit: 'd',
  asNeeded: false,
  ...o,
});

let eventN = 0;
/** A made-up event of an order; a dispense of 1000 hundredths of Tablet unless told. */
export function ev(kind: EventKind, o: Partial<DispenseEvent> = {}): DispenseEvent {
  eventN += 1;
  const at = o.at ?? '2026-12-21T09:00';
  return {
    uuid: `event-${String(eventN).padStart(4, '0')}`,
    orderUuid: 'order-x',
    kind,
    at,
    recordedAt: at,
    drug: DRUG.amox,
    quantity: kind === 'dispensed' ? 1000 : null,
    unitCode: kind === 'dispensed' ? TABLET.code : null,
    unitName: kind === 'dispensed' ? TABLET.name : null,
    substitution: null,
    reason: kind === 'dispensed' ? null : REASON.clarify,
    by: 'Pharmacist Mock P',
    location: 'Main Pharmacy',
    ...o,
  };
}
/** A dispense of an amount in hundredths, at a time. */
export const dispensed = (quantity: number, at = '2026-12-21T09:00', o: Partial<DispenseEvent> = {}): DispenseEvent => ev('dispensed', { quantity, at, ...o });
export const paused = (at = '2026-12-21T09:00', o: Partial<DispenseEvent> = {}): DispenseEvent => ev('paused', { at, ...o });
export const declined = (at = '2026-12-21T09:00', o: Partial<DispenseEvent> = {}): DispenseEvent => ev('declined', { at, reason: REASON.unavailable, ...o });

let orderN = 300;
/** A made-up order: A1 of the scenarios (Amoxicillin 500mg, 21 Tablet, no refill), today at 08:00, unless told. */
export function order(o: Partial<Order> = {}): Order {
  orderN += 1;
  const uuid = o.uuid ?? `order-${String(orderN)}`;
  const events = (o.events ?? []).map((e) => ({ ...e, orderUuid: uuid }));
  return {
    uuid,
    orderNumber: `ORD-${String(orderN)}`,
    encounterUuid: 'enc-1',
    patientUuid: 'patient-1',
    prescribedAt: '2026-12-21T08:00',
    prescriber: 'Prescriber Mock R',
    backendStatus: 'active',
    fulfillerStatus: null,
    drug: DRUG.amox,
    concept: null,
    dosage: simple(),
    quantity: 2100,
    quantityUnit: TABLET,
    refills: 0,
    ...o,
    events,
  };
}
/** An order of a concept with no drug (Azithromycin, 6 Tablet). */
export const conceptOrder = (o: Partial<Order> = {}): Order =>
  order({ drug: null, concept: AZITHRO_CONCEPT, quantity: 600, ...o });

let encN = 0;
/** A made-up prescription of some orders. */
export function prescription(orders: Order[], o: Partial<Prescription> = {}): Prescription {
  encN += 1;
  const encounterUuid = o.encounterUuid ?? `enc-${String(encN).padStart(3, '0')}`;
  return {
    encounterUuid,
    prescribedAt: '2026-12-21T08:00',
    patient: { uuid: 'patient-1', name: 'Madeup Dispcheckabc', identifier: '10001W3' },
    location: 'Outpatient Clinic',
    ...o,
    orders: orders.map((x) => ({ ...x, encounterUuid })),
  };
}

export const uuids = (xs: { uuid: string }[]): string[] => xs.map((x) => x.uuid);
/** Refusals as `{ field, reason }` (other fields ignored). */
export const plain = (rs: Refusal[]): Refusal[] => rs.map((r) => ({ field: r.field, reason: r.reason }));

// ---- The module's files ----

export async function quantityFns() {
  const m = await loadFile('quantity.ts');
  return {
    toHundredths: need<(v: number | string) => number>(m, 'quantity.ts', 'toHundredths'),
    formatQuantity: need<(h: number) => string>(m, 'quantity.ts', 'formatQuantity'),
    parseQuantity: need<(t: string) => { ok: true; hundredths: number } | { ok: false; reason: 'required' | 'invalid' }>(m, 'quantity.ts', 'parseQuantity'),
  };
}
export async function orderFns() {
  const m = await loadFile('order.ts');
  return {
    orderFigures: need<(o: Order) => { perFill: number; refills: number; authorised: number; dispensed: number; left: number }>(m, 'order.ts', 'orderFigures'),
    isCounted: need<(e: DispenseEvent, o: Order) => boolean>(m, 'order.ts', 'isCounted'),
    sortEvents: need<(es: DispenseEvent[]) => DispenseEvent[]>(m, 'order.ts', 'sortEvents'),
    sinceDate: need<(today: string, days: number) => string>(m, 'order.ts', 'sinceDate'),
    isExpired: need<(prescribedAt: string, today: string, days: number) => boolean>(m, 'order.ts', 'isExpired'),
    ORDER_STATUS_RULES: need<{ rule: string; status: OrderStatus; when: (o: Order, today: string, s: Settings) => boolean }[]>(m, 'order.ts', 'ORDER_STATUS_RULES'),
    orderStatus: need<(o: Order, today: string, s: Settings) => OrderStatus>(m, 'order.ts', 'orderStatus'),
    actionsFor: need<(s: OrderStatus) => Action[]>(m, 'order.ts', 'actionsFor'),
  };
}
export async function prescriptionFns() {
  const m = await loadFile('prescription.ts');
  const f = 'prescription.ts';
  return {
    prescriptionStatus: need<(s: OrderStatus[]) => PrescriptionStatus>(m, f, 'prescriptionStatus'),
    orderCounts: need<(s: OrderStatus[]) => { toDispense: number; paused: number; done: number }>(m, f, 'orderCounts'),
    drugNames: need<(p: Prescription) => string[]>(m, f, 'drugNames'),
    prescriberNames: need<(p: Prescription) => string[]>(m, f, 'prescriberNames'),
    ordersInPrescription: need<(o: Order[]) => Order[]>(m, f, 'ordersInPrescription'),
    prescriptionList: need<(p: Prescription[]) => Prescription[]>(m, f, 'prescriptionList'),
    byTab: need<(p: Prescription[], tab: Tab, today: string, s: Settings) => Prescription[]>(m, f, 'byTab'),
    matchesSearch: need<(p: Prescription, text: string) => boolean>(m, f, 'matchesSearch'),
    lastDispensed: need<(p: Prescription) => { at: string; by: string | null } | null>(m, f, 'lastDispensed'),
    chartOrders: need<(o: Order[]) => Order[]>(m, f, 'chartOrders'),
    chartEvents: need<(o: Order[]) => { event: DispenseEvent; order: Order }[]>(m, f, 'chartEvents'),
  };
}
export async function dosageFns() {
  const m = await loadFile('dosage.ts');
  return { dosageText: need<(d: Dosage) => string>(m, 'dosage.ts', 'dosageText') };
}
export async function dispenseFns() {
  const m = await loadFile('dispense.ts');
  return {
    formulationChoices: need<(ms: Medication[], o: Order) => { uuid: string; name: string }[]>(m, 'dispense.ts', 'formulationChoices'),
    isSubstitution: need<(o: Order, drugUuid: string | null) => boolean>(m, 'dispense.ts', 'isSubstitution'),
    dispenseRefusals: need<(c: DispenseCandidate, x: DispenseContext) => Refusal[]>(m, 'dispense.ts', 'dispenseRefusals'),
    dispenseToSave: need<(c: DispenseCandidate, x: DispenseContext) => DispenseToSave>(m, 'dispense.ts', 'dispenseToSave'),
  };
}
export async function pauseDeclineFns() {
  const m = await loadFile('pause-decline.ts');
  const f = 'pause-decline.ts';
  return {
    pauseRefusals: need<(c: { reasonUuid: string | null }, x: ReasonContext) => Refusal[]>(m, f, 'pauseRefusals'),
    declineRefusals: need<(c: { reasonUuid: string | null }, x: ReasonContext) => Refusal[]>(m, f, 'declineRefusals'),
    reasonChoices: need<(ms: { uuid: string; name: string; retired: boolean }[]) => { uuid: string; name: string }[]>(m, f, 'reasonChoices'),
    statusEventToSave: need<(k: 'paused' | 'declined', c: { reasonUuid: string }, o: Order) => StatusEventToSave>(m, f, 'statusEventToSave'),
  };
}
export async function fulfillerFns() {
  const m = await loadFile('fulfiller.ts');
  return {
    fulfillerAfter: need<(o: Order, e: { kind: EventKind; quantity: number | null; unitCode: string | null }, today: string, s: Settings) => Fulfiller>(
      m,
      'fulfiller.ts',
      'fulfillerAfter',
    ),
  };
}
