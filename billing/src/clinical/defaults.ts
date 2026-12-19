// The settings' defaults (spec, "Settings"). Pure data. The uuids are the Docker test backend's, from O3's billing app.
import type { WaiverReason } from './types.ts';

export interface BillingSettings {
  currency: string;
  cashPointUuid: string;
  paymentModes: string[];
  insurancePaymentMode: string;
  cashPriceMode: string;
  insurancePriceMode: string;
  payerAttributeTypes: { paymentMethod: string; insuranceScheme: string; policyNumber: string };
  payerValues: { cash: string; insurance: string };
  insuranceSchemes: string[];
  waiverReasons: WaiverReason[];
  otherWaiverReason: string;
}

export const DEFAULT_SETTINGS: BillingSettings = {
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
