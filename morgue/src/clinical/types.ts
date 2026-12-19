// The shapes the spec fixes (spec, "What is read and what is saved"). Types only.
export type Status = 'awaiting' | 'admitted' | 'released';
export type Action = 'admit' | 'release';
export type Sex = 'F' | 'M' | 'O' | 'U';

export interface Option {
  id: string;
  label: string;
}

export interface Compartment {
  id: string;
  name: string;
  capacity: number;
}

export interface Refusal {
  field: string;
  reason: 'required' | 'full' | 'beforeDeath' | 'future' | 'duplicate' | 'beforeAdmission' | 'invalid';
  with?: string;
}

export interface Deceased {
  key: string;
  uuid: string | null;
  name: string;
  identifier: string;
  sex: Sex;
  age: number | null;
}

export interface Collector {
  name: string;
  relationshipId: string;
  relationshipOther: string | null;
  idNumber: string;
  phone: string;
}

export interface Body {
  id: string;
  number: number;
  deceased: Deceased;
  deathAt: string | null;
  cause: string | null;
  placeOfDeathId: string | null;
  notifiedAt: string;
  notifiedBy: string;
  status: Status;
  admittedAt: string | null;
  admittedBy: string | null;
  compartmentId: string | null;
  tagNumber: string | null;
  policeCase: boolean;
  policeReference: string | null;
  admissionNote: string | null;
  releasedAt: string | null;
  releasedBy: string | null;
  collector: Collector | null;
  permitNumber: string | null;
  policeCleared: boolean | null;
  releaseNote: string | null;
}

export interface Patient {
  uuid: string;
  name: string;
  identifier: string;
  sex: Sex;
  birthDate: string | null;
}

export interface Death {
  dead: boolean;
  deathAt: string | null;
  cause: string | null;
}

export interface AdmissionCandidate {
  compartmentId: string | null;
  admittedAt: string | null;
  tagNumber: string;
  placeOfDeathId: string | null;
  policeCase: boolean;
  policeReference: string;
  note: string;
}

export interface ReleaseCandidate {
  releasedAt: string | null;
  collectorName: string;
  relationshipId: string | null;
  relationshipOther: string;
  idNumber: string;
  phone: string;
  permitNumber: string;
  policeCleared: boolean;
  note: string;
}
