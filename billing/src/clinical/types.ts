// The shapes the clinical functions work on. Pure types: nothing here runs. Every amount of money is a whole number of minor units.

export type PayerKind = 'cash' | 'insurance' | 'notSet';

export interface Payer {
  kind: PayerKind;
  method: string | null;
  scheme: string | null;
  memberNumber: string | null;
}

export interface ServicePrice {
  uuid: string;
  name: string;
  /** Minor units. */
  amount: number;
  modeUuid: string;
  modeName: string;
}

export interface Service {
  uuid: string;
  name: string;
  shortName: string;
  enabled: boolean;
  prices: ServicePrice[];
}

export interface PaymentMode {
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

export type WaiverStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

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

export type Status = 'pending' | 'partlyPaid' | 'paid' | 'waived';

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

export interface WaiverReason {
  id: string;
  label: string;
}
