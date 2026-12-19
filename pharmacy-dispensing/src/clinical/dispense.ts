// Dispensing (spec rules F1, F2, R1, R2).
import { dosageText } from './dosage.ts';
import { parseQuantity } from './quantity.ts';
import type { Order, OrderStatus, Refusal } from './types.ts';

const text = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** F1: the formulations offered for an order. */
export function formulationChoices(
  medications: { uuid: string; name: string; strength: string | null; active: boolean }[],
  order: Order,
): { uuid: string; name: string }[] {
  return medications
    .filter((m) => m.active || m.uuid === order.drug?.uuid)
    .map((m) => ({ uuid: m.uuid, name: m.name }))
    .sort((a, b) => text(a.name.toLowerCase(), b.name.toLowerCase()) || text(a.uuid, b.uuid));
}

/** F2 */
export function isSubstitution(order: Order, drugUuid: string | null): boolean {
  return order.drug !== null && drugUuid !== null && drugUuid !== order.drug.uuid;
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

const missing = (value: string | null) => value === null || value.trim() === '';

/** R1: every refusal, at most one per field, in the order of the fields. */
export function dispenseRefusals(candidate: DispenseCandidate, context: DispenseContext): Refusal[] {
  if (context.status !== 'awaiting' && context.status !== 'partlyDispensed' && context.status !== 'paused') {
    return [{ field: 'order', reason: 'notDispensable' }];
  }
  if (context.providerUuid === null) return [{ field: 'provider', reason: 'noProvider' }];
  const refusals: Refusal[] = [];
  const quantity = parseQuantity(candidate.quantity);
  if (!quantity.ok) refusals.push({ field: 'quantity', reason: quantity.reason });
  else if (quantity.hundredths === 0) refusals.push({ field: 'quantity', reason: 'zero' });
  else if (quantity.hundredths > context.left) refusals.push({ field: 'quantity', reason: 'overLeft' });
  if (missing(candidate.drugUuid)) refusals.push({ field: 'drug', reason: 'required' });
  else if (!context.formulations.includes(candidate.drugUuid as string)) refusals.push({ field: 'drug', reason: 'invalid' });
  if (isSubstitution(context.order, missing(candidate.drugUuid) ? null : candidate.drugUuid)) {
    if (missing(candidate.substitutionTypeUuid)) refusals.push({ field: 'substitutionType', reason: 'required' });
    else if (!context.substitutionTypes.includes(candidate.substitutionTypeUuid as string)) refusals.push({ field: 'substitutionType', reason: 'invalid' });
    if (missing(candidate.substitutionReasonUuid)) refusals.push({ field: 'substitutionReason', reason: 'required' });
    else if (!context.substitutionReasons.includes(candidate.substitutionReasonUuid as string)) refusals.push({ field: 'substitutionReason', reason: 'invalid' });
  }
  return refusals;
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

/** R2: called only when R1 gives no refusal. */
export function dispenseToSave(candidate: DispenseCandidate, context: DispenseContext): DispenseToSave {
  const order = context.order;
  const quantity = parseQuantity(candidate.quantity);
  const drugUuid = candidate.drugUuid as string;
  return {
    kind: 'dispensed',
    orderUuid: order.uuid,
    patientUuid: order.patientUuid,
    drugUuid,
    quantity: quantity.ok ? quantity.hundredths : 0,
    unitCode: order.quantityUnit.code,
    dosageText: dosageText(order.dosage),
    substitution: isSubstitution(order, drugUuid)
      ? { typeUuid: candidate.substitutionTypeUuid as string, reasonUuid: candidate.substitutionReasonUuid as string }
      : null,
  };
}
