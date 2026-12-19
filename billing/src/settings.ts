// The module's settings (spec, "Settings"). Every one has a default, so no site sees a missing-settings page.
import { Type } from '@openmrs/esm-framework';
import { DEFAULT_SETTINGS } from './clinical/defaults.ts';

export type { BillingSettings as Settings } from './clinical/defaults.ts';

const text = (value: string, description: string) => ({ _type: Type.String, _default: value, _description: description });
const names = (value: string[], description: string) => ({
  _type: Type.Array,
  _elements: { _type: Type.String },
  _default: value,
  _description: description,
});

export const configSchema = {
  currency: text(DEFAULT_SETTINGS.currency, 'The currency shown before each amount. Two digits after the point are assumed.'),
  cashPointUuid: text(DEFAULT_SETTINGS.cashPointUuid, 'The cash point of every new bill.'),
  paymentModes: names(DEFAULT_SETTINGS.paymentModes, 'The names of the payment modes offered, in order.'),
  insurancePaymentMode: text(DEFAULT_SETTINGS.insurancePaymentMode, 'The payment mode offered only for an insurance payer.'),
  cashPriceMode: text(DEFAULT_SETTINGS.cashPriceMode, "The name of the payment mode whose price a cash payer pays."),
  insurancePriceMode: text(DEFAULT_SETTINGS.insurancePriceMode, "The name of the payment mode whose price an insurance payer pays."),
  payerAttributeTypes: {
    paymentMethod: text(DEFAULT_SETTINGS.payerAttributeTypes.paymentMethod, "The visit attribute type of the payment method."),
    insuranceScheme: text(DEFAULT_SETTINGS.payerAttributeTypes.insuranceScheme, 'The visit attribute type of the insurance scheme.'),
    policyNumber: text(DEFAULT_SETTINGS.payerAttributeTypes.policyNumber, "The visit attribute type of the member (policy) number."),
  },
  payerValues: {
    cash: text(DEFAULT_SETTINGS.payerValues.cash, 'The payment method value saved for a cash payer.'),
    insurance: text(DEFAULT_SETTINGS.payerValues.insurance, 'The payment method value saved for an insurance payer.'),
  },
  insuranceSchemes: names(DEFAULT_SETTINGS.insuranceSchemes, 'The insurance schemes offered. Made up here: a site sets its own.'),
  waiverReasons: {
    _type: Type.Array,
    _elements: {
      id: { _type: Type.String, _description: 'The reason id.' },
      label: { _type: Type.String, _description: 'The text shown and saved.' },
    },
    _default: DEFAULT_SETTINGS.waiverReasons,
    _description: 'The reasons offered for a waiver. Placeholders: a site sets its own.',
  },
  otherWaiverReason: text(DEFAULT_SETTINGS.otherWaiverReason, 'The id in waiverReasons that needs words.'),
};
