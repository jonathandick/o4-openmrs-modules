// A new bill's refusals (spec, rule B1).
import type { Payer, PayerKind, Refusal, Service } from './types.ts';
import { priceList } from './price.ts';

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
  settings: { insuranceSchemes: string[]; cashPriceMode: string; insurancePriceMode: string };
}

/** B1's quantity rule: a whole number written in digits, 1 to 99 (leading zeros ignored); `null` when refused. */
export function parseQuantity(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n >= 1 && n <= 99 ? n : null;
}

/** B1: every refusal, at most one per field, in the order of the fields. */
export function newBillRefusals(candidate: NewBillCandidate, context: NewBillContext): Refusal[] {
  if (context.visitUuid === null) return [{ field: 'visit', reason: 'noActiveVisit' }];
  const refusals: Refusal[] = [];
  const choosing = context.visitPayer.kind === 'notSet';
  const payerKind: PayerKind = choosing ? (candidate.payerKind ?? 'notSet') : context.visitPayer.kind;
  if (choosing && candidate.payerKind === null) refusals.push({ field: 'payer', reason: 'required' });
  if (choosing && candidate.payerKind === 'insurance') {
    const scheme = candidate.scheme.trim();
    if (scheme === '') refusals.push({ field: 'scheme', reason: 'required' });
    else if (!context.settings.insuranceSchemes.includes(scheme)) refusals.push({ field: 'scheme', reason: 'invalid' });
    if (candidate.memberNumber.trim() === '') refusals.push({ field: 'memberNumber', reason: 'required' });
  }
  const offered = priceList(context.services, payerKind, context.settings).map((s) => s.uuid);
  const chosen = candidate.lines.map((l) => (l.serviceUuid ? l.serviceUuid : null));
  if (chosen.every((c) => c === null)) {
    refusals.push({ field: 'lines', reason: 'required' });
    return refusals;
  }
  candidate.lines.forEach((line, i) => {
    const service = chosen[i];
    if (service === null) {
      refusals.push({ field: `lines.${i}.service`, reason: 'required' });
      return;
    }
    const earlier = chosen.indexOf(service);
    if (!offered.includes(service)) refusals.push({ field: `lines.${i}.service`, reason: 'noPrice' });
    else if (earlier !== i) refusals.push({ field: `lines.${i}.service`, reason: 'duplicate', with: earlier });
    const quantity = line.quantity.trim();
    if (quantity === '') refusals.push({ field: `lines.${i}.quantity`, reason: 'required' });
    else if (parseQuantity(quantity) === null) refusals.push({ field: `lines.${i}.quantity`, reason: 'invalid' });
  });
  return refusals;
}
