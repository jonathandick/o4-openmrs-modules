// The plain values the data folder hands the clinical functions.
export interface Order {
  id: string;
  name: string;
  dose: number | null;
  doseUnit: string | null;
  route: string | null;
  frequency: string | null;
  perDay: number | null;
  asNeeded: boolean;
  asNeededCondition: string | null;
  instructions: string | null;
  start: string;
  end: string | null;
  discontinue: boolean;
  /** Only for the words on the page: the end is a date stopped ("Stopped") rather than an auto-expire date ("Until"). */
  stopped?: boolean;
}

export type Status = 'given' | 'notGiven' | 'held';

export interface DoseRecord {
  id: string;
  orderId: string;
  at: string;
  scheduled: string | null;
  status: Status | null;
  reason: string | null;
  note: string | null;
  by: string | null;
}

export type Kind = 'scheduled' | 'asNeeded' | 'noSetTimes';
export type DoseState = 'upcoming' | 'due' | 'missed' | 'givenOnTime' | 'givenLate' | 'notGiven' | 'held';
