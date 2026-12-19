// The module's shared types. Dates are `YYYY-MM-DD`, times `HH:MM`, date-times `YYYY-MM-DDTHH:MM`, all on
// the clinic's clock (the browser's in this version).
export type Status = 'booked' | 'inTheatre' | 'done' | 'postponed' | 'cancelled';
export type Priority = 'elective' | 'emergency';
export type Action = 'intoTheatre' | 'outOfTheatre' | 'postpone' | 'cancel';
export type OfferedAction = Action | 'rebook' | 'view';

export interface SignIn {
  identity: boolean;
  siteMarked: boolean;
  anaesthesiaCheck: boolean;
}

export interface BookedPatient {
  key: string;
  uuid: string | null;
  name: string;
  identifier: string;
  sex: 'F' | 'M' | 'O' | 'U';
  age: number | null;
}

export interface Booking {
  id: string;
  number: number;
  patient: BookedPatient;
  date: string;
  theatreId: string;
  start: string;
  durationMinutes: number;
  procedureId: string;
  priority: Priority;
  surgeonId: string;
  anaesthesiaId: string;
  note: string;
  status: Status;
  bookedAt: string;
  bookedBy: string;
  inAt: string | null;
  inBy: string | null;
  signIn: SignIn | null;
  outAt: string | null;
  outBy: string | null;
  outNote: string | null;
  stoppedAt: string | null;
  stoppedBy: string | null;
  reasonId: string | null;
  stopNote: string | null;
  rebookedAs: string | null;
  rebookedFrom: string | null;
}

export interface Theatre {
  id: string;
  name: string;
  opens: string;
  closes: string;
}

export interface Option {
  id: string;
  label: string;
}
