// The price list and the payment modes (spec, "What is read and what is saved").
import { callBackend } from '@o4/backend';
import type { PaymentMode, Service } from '../clinical/types.ts';
import { toMinor } from '../clinical/money.ts';
import { enc, readAll, REST } from './rest.ts';

interface RawService {
  uuid: string;
  name: string;
  shortName: string | null;
  serviceStatus: string;
  servicePrices: { uuid: string; name: string; price: number | string; paymentMode: { uuid: string; name: string } | null }[] | null;
}

export async function listServices(): Promise<Service[]> {
  const rep = 'custom:(uuid,name,shortName,serviceStatus,servicePrices:(uuid,name,price,paymentMode:(uuid,name)))';
  const raw = await readAll<RawService>(`${REST}/billing/billableService?v=${enc(rep)}&limit=100`);
  return raw.map((s) => ({
    uuid: s.uuid,
    name: s.name,
    shortName: s.shortName ?? '',
    enabled: s.serviceStatus === 'ENABLED',
    prices: (s.servicePrices ?? []).map((p) => ({
      uuid: p.uuid,
      name: p.name,
      amount: toMinor(p.price),
      modeUuid: p.paymentMode?.uuid ?? '',
      modeName: p.paymentMode?.name ?? '',
    })),
  }));
}

export async function listPaymentModes(): Promise<PaymentMode[]> {
  const answer = await callBackend<{ results: PaymentMode[] }>(`${REST}/billing/paymentMode?v=${enc('custom:(uuid,name,retired)')}`);
  return answer.results.map((m) => ({ uuid: m.uuid, name: m.name, retired: Boolean(m.retired) }));
}
