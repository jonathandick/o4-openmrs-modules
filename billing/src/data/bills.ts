// Bills, payments and waivers (spec, "What is read and what is saved"). Money crosses into the module through
// `toMinor` and out through `toDecimalString`, here and nowhere else.
import { callBackend } from '@o4/backend';
import { dayBounds } from '../clinical/lists.ts';
import { toDecimalString, toMinor } from '../clinical/money.ts';
import { readPayer } from '../clinical/payer.ts';
import type { Bill, Line, Payment, Waiver } from '../clinical/types.ts';
import { DEFAULT_SETTINGS } from '../clinical/defaults.ts';
import { enc, localMinute, offsetOn, readAll, REST } from './rest.ts';

export const BILL_REP =
  'custom:(uuid,receiptNumber,dateCreated,status,patient:(uuid,display),visit:(uuid,attributes:(attributeType:(uuid),value,voided)),cashier:(display),lineItems:(uuid,billableService,priceName,price,quantity,lineItemOrder,voided),payments:(uuid,amountTendered,dateCreated,voided,instanceType:(uuid,name),creator:(display)),discounts:default)';

interface RawBill {
  uuid: string;
  receiptNumber: string;
  dateCreated: string;
  status: string;
  patient: { uuid: string; display: string };
  visit: { uuid: string; attributes: { attributeType: { uuid: string }; value: unknown; voided?: boolean }[] | null } | null;
  cashier: { display: string } | null;
  lineItems: { uuid: string; billableService: unknown; priceName: string; price: number | string; quantity: number; lineItemOrder: number; voided?: boolean }[] | null;
  payments: { uuid: string; amountTendered: number | string; dateCreated: string; voided?: boolean; instanceType: { uuid: string; name: string } | null; creator: { display: string } | null }[] | null;
  discounts: { uuid: string; discountAmount: number | string; justification: string | null; status: string; initiator: { display: string } | null; approver: { display: string } | null; dateCreated: string; voided?: boolean }[] | null;
}

const afterDash = (display: string) => {
  const at = display.indexOf(' - ');
  return at >= 0 ? display.slice(at + 3) : display;
};

/** The payer of a bill's visit. The settings are the defaults here: the data folder reads no settings; the attribute type uuids are the module's. */
let payerSettings = DEFAULT_SETTINGS;
/** The screens hand the data folder the site's payer settings once they have them. */
export function setPayerSettings(settings: typeof DEFAULT_SETTINGS): void {
  payerSettings = settings;
}

function toBill(raw: RawBill): Bill {
  const lines: Line[] = (raw.lineItems ?? [])
    .filter((l) => !l.voided)
    .map((l) => ({
      uuid: l.uuid,
      serviceName: typeof l.billableService === 'string' ? l.billableService : String((l.billableService as { name?: string } | null)?.name ?? ''),
      priceName: l.priceName ?? '',
      unitPrice: toMinor(l.price),
      quantity: l.quantity,
      order: l.lineItemOrder,
    }))
    .sort((a, b) => a.order - b.order);
  const payments: Payment[] = (raw.payments ?? [])
    .filter((p) => !p.voided)
    .map((p) => ({
      uuid: p.uuid,
      at: localMinute(p.dateCreated),
      modeUuid: p.instanceType?.uuid ?? '',
      modeName: p.instanceType?.name ?? '',
      amount: toMinor(p.amountTendered),
      by: p.creator?.display ?? '',
      sortKey: p.dateCreated,
    }))
    .sort((a, b) => (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0))
    .map(({ sortKey: _sortKey, ...p }) => p);
  const discount = (raw.discounts ?? []).find((d) => !d.voided);
  const waiver: Waiver | null = discount
    ? {
        uuid: discount.uuid,
        amount: toMinor(discount.discountAmount),
        justification: discount.justification ?? '',
        status: discount.status as Waiver['status'],
        by: discount.initiator?.display ?? '',
        approvedBy: discount.approver?.display ?? null,
        at: localMinute(discount.dateCreated),
      }
    : null;
  const patientDisplay = raw.patient.display;
  const dash = patientDisplay.indexOf(' - ');
  return {
    uuid: raw.uuid,
    receiptNumber: raw.receiptNumber,
    createdAt: localMinute(raw.dateCreated),
    patient: {
      uuid: raw.patient.uuid,
      identifier: dash >= 0 ? patientDisplay.slice(0, dash) : '',
      name: dash >= 0 ? patientDisplay.slice(dash + 3) : patientDisplay,
    },
    visitUuid: raw.visit?.uuid ?? null,
    payer: raw.visit
      ? readPayer(
          (raw.visit.attributes ?? []).filter((a) => !a.voided).map((a) => ({ attributeTypeUuid: a.attributeType.uuid, value: String(a.value ?? '') })),
          payerSettings,
        )
      : null,
    cashierName: raw.cashier ? afterDash(raw.cashier.display) : null,
    backendStatus: raw.status,
    lines,
    payments,
    waiver,
  };
}

export async function listBillsOfDay(date: string, offsetMinutes: number = offsetOn(date)): Promise<Bill[]> {
  const [first, last] = dayBounds(date, offsetMinutes);
  const raw = await readAll<RawBill>(`${REST}/billing/bill?startDate=${enc(first)}&endDate=${enc(last)}&v=${enc(BILL_REP)}&limit=100`);
  return raw.map(toBill);
}

export async function listBillsOfPatient(patientUuid: string): Promise<Bill[]> {
  const raw = await readAll<RawBill>(`${REST}/billing/bill?patientUuid=${enc(patientUuid)}&v=${enc(BILL_REP)}&limit=100`);
  return raw.map(toBill);
}

export async function getBill(billUuid: string): Promise<Bill> {
  return toBill(await callBackend<RawBill>(`${REST}/billing/bill/${enc(billUuid)}?v=${enc(BILL_REP)}`));
}

export async function createBill(input: {
  patientUuid: string;
  visitUuid: string;
  cashPointUuid: string;
  lines: { serviceUuid: string; priceUuid: string; priceName: string; unitPrice: number; quantity: number }[];
}): Promise<Bill> {
  const lineBody = (line: (typeof input.lines)[number], order: number) => ({
    billableService: line.serviceUuid,
    priceUuid: line.priceUuid,
    priceName: line.priceName,
    price: Number(toDecimalString(line.unitPrice)),
    quantity: line.quantity,
    lineItemOrder: order,
    status: 'PENDING',
  });
  // The backend renumbers `lineItemOrder` in an order of its own when a bill is made with several lines (tried: the same
  // three lines came back in a different order each time). Lines added one at a time to a bill that exists keep theirs. So
  // the bill is made with its first line and each next line is added by updating the bill.
  const created = await callBackend<{ uuid: string }>(`${REST}/billing/bill`, {
    method: 'POST',
    body: {
      patient: input.patientUuid,
      visit: input.visitUuid,
      cashPoint: input.cashPointUuid,
      status: 'PENDING',
      payments: [],
      lineItems: input.lines.slice(0, 1).map((line, order) => lineBody(line, order)),
    },
  });
  for (let order = 1; order < input.lines.length; order++) {
    const existing = await callBackend<{ lineItems: { uuid: string }[] }>(`${REST}/billing/bill/${enc(created.uuid)}?v=${enc('custom:(lineItems:(uuid))')}`);
    await callBackend(`${REST}/billing/bill/${enc(created.uuid)}`, {
      method: 'POST',
      body: { lineItems: [...existing.lineItems.map((l) => ({ uuid: l.uuid })), lineBody(input.lines[order]!, order)] },
    });
  }
  return getBill(created.uuid);
}

export async function recordPayment(billUuid: string, input: { modeUuid: string; amount: number }): Promise<Bill> {
  const amount = Number(toDecimalString(input.amount));
  await callBackend(`${REST}/billing/bill/${enc(billUuid)}/payment`, {
    method: 'POST',
    body: { instanceType: input.modeUuid, amount, amountTendered: amount },
  });
  return getBill(billUuid);
}

export async function waiveBill(billUuid: string, input: { amount: number; justification: string }, approverUuid: string): Promise<Bill> {
  const discount = await callBackend<{ uuid: string }>(`${REST}/billing/billDiscount`, {
    method: 'POST',
    body: { bill: billUuid, discountType: 'FIXED_AMOUNT', discountValue: Number(toDecimalString(input.amount)), justification: input.justification },
  });
  try {
    await callBackend(`${REST}/billing/billDiscount/${enc(discount.uuid)}`, { method: 'POST', body: { status: 'APPROVED', approver: approverUuid } });
  } catch (error) {
    const failed = new Error(error instanceof Error ? error.message : 'The waiver was not approved.');
    failed.name = 'WaiverNotApproved';
    throw failed;
  }
  return getBill(billUuid);
}
