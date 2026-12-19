// The shapes the clinical functions work on. Pure types: nothing here runs. Every quantity is a whole number of hundredths.

export type OrderStatus = 'awaiting' | 'partlyDispensed' | 'paused' | 'dispensed' | 'declined' | 'stopped' | 'expired';

export type EventKind = 'dispensed' | 'paused' | 'declined';

export interface Settings {
  expiryDays: number;
}

export interface Named {
  uuid: string;
  name: string;
}

export interface DispenseEvent {
  uuid: string;
  orderUuid: string;
  kind: EventKind;
  at: string;
  recordedAt: string;
  drug: Named | null;
  quantity: number | null;
  unitCode: string | null;
  unitName: string | null;
  substitution: { typeName: string | null; reasonName: string | null } | null;
  reason: Named | null;
  by: string | null;
  location: string | null;
}

export type Dosage =
  | { kind: 'freeText'; text: string }
  | {
      kind: 'simple';
      dose: number | null;
      doseUnit: string | null;
      route: string | null;
      frequency: string | null;
      duration: number | null;
      durationUnit: string | null;
      asNeeded: boolean;
    };

export interface Order {
  uuid: string;
  orderNumber: string;
  encounterUuid: string;
  patientUuid: string;
  prescribedAt: string;
  prescriber: string;
  backendStatus: string;
  fulfillerStatus: string | null;
  drug: Named | null;
  concept: Named | null;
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

export interface Refusal {
  field: string;
  reason: string;
}
