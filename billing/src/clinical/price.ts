// Prices and payment modes (spec, rules P1 to P3).
import type { PayerKind, PaymentMode, Service } from './types.ts';

interface PriceSettings {
  cashPriceMode: string;
  insurancePriceMode: string;
  paymentModes: string[];
  insurancePaymentMode: string;
}

export interface UnitPrice {
  amount: number;
  priceUuid: string;
  priceName: string;
  basis: 'cash' | 'insurance';
}

/** P1: the price of a service for a payer. */
export function unitPrice(service: Service, payerKind: PayerKind, settings: Pick<PriceSettings, 'cashPriceMode' | 'insurancePriceMode'>): UnitPrice | null {
  if (payerKind === 'notSet') return null;
  const pick = (mode: string, basis: 'cash' | 'insurance'): UnitPrice | null => {
    const price = service.prices.find((p) => p.modeName === mode);
    return price ? { amount: price.amount, priceUuid: price.uuid, priceName: price.name, basis } : null;
  };
  if (payerKind === 'insurance') {
    const insurance = pick(settings.insurancePriceMode, 'insurance');
    if (insurance) return insurance;
  }
  return pick(settings.cashPriceMode, 'cash');
}

/** P2: the services offered in a new bill. For a payer not yet set, those with a cash price. */
export function priceList(services: Service[], payerKind: PayerKind, settings: Pick<PriceSettings, 'cashPriceMode' | 'insurancePriceMode'>): Service[] {
  const kind: PayerKind = payerKind === 'notSet' ? 'cash' : payerKind;
  return services
    .filter((service) => service.enabled && unitPrice(service, kind, settings) !== null)
    .sort((a, b) => {
      const x = a.name.toLowerCase();
      const y = b.name.toLowerCase();
      if (x !== y) return x < y ? -1 : 1;
      return a.uuid < b.uuid ? -1 : a.uuid > b.uuid ? 1 : 0;
    });
}

/** P3: the payment modes offered, in the setting's order. */
export function paymentModesOffered(
  modes: PaymentMode[],
  payerKind: PayerKind,
  settings: Pick<PriceSettings, 'paymentModes' | 'insurancePaymentMode'>,
): { uuid: string; name: string }[] {
  const offered: { uuid: string; name: string }[] = [];
  for (const name of settings.paymentModes) {
    if (name === settings.insurancePaymentMode && payerKind !== 'insurance') continue;
    if (offered.some((m) => m.name === name)) continue;
    const mode = modes.find((m) => !m.retired && m.name === name);
    if (mode) offered.push({ uuid: mode.uuid, name: mode.name });
  }
  return offered;
}
