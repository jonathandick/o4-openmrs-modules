// The payer of a visit (spec, rules V1 and V2).
import type { Payer } from './types.ts';

interface Attribute {
  attributeTypeUuid: string;
  value: string;
}
interface PayerSettings {
  payerAttributeTypes: { paymentMethod: string; insuranceScheme: string; policyNumber: string };
  payerValues: { cash: string; insurance: string };
}

/** V1: the payer from the visit's attributes. */
export function readPayer(attributes: Attribute[], settings: PayerSettings): Payer {
  const types = settings.payerAttributeTypes;
  const valueOf = (type: string) => attributes.find((a) => a.attributeTypeUuid === type)?.value ?? null;
  const method = valueOf(types.paymentMethod);
  if (method === null) return { kind: 'notSet', method: null, scheme: null, memberNumber: null };
  const insurance = method.trim().toLowerCase() === settings.payerValues.insurance.trim().toLowerCase();
  return {
    kind: insurance ? 'insurance' : 'cash',
    method,
    scheme: valueOf(types.insuranceScheme),
    memberNumber: valueOf(types.policyNumber),
  };
}

/** V2: what is written to the visit for a payer chosen in the panel. */
export function payerToSave(
  candidate: { payerKind: 'cash' | 'insurance'; scheme: string; memberNumber: string },
  settings: PayerSettings,
): Attribute[] {
  const types = settings.payerAttributeTypes;
  if (candidate.payerKind === 'cash') return [{ attributeTypeUuid: types.paymentMethod, value: settings.payerValues.cash }];
  return [
    { attributeTypeUuid: types.paymentMethod, value: settings.payerValues.insurance },
    { attributeTypeUuid: types.insuranceScheme, value: candidate.scheme.trim() },
    { attributeTypeUuid: types.policyNumber, value: candidate.memberNumber.trim() },
  ];
}
