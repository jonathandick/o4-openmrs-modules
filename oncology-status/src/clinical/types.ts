// The shapes the clinical functions are handed. Days are `YYYY-MM-DD` and times `YYYY-MM-DDTHH:MM`, on the clinic's clock.
export type Status = 'onTreatment' | 'followUp' | 'palliativeCare' | 'lostToFollowUp' | 'died';

export interface ProgrammeState {
  /** Null for a state that is none of the five (rule S1). */
  status: Status | null;
  start: string;
  end: string | null;
}

export interface Enrolment {
  id: string;
  enrolled: string;
  completed: string | null;
  states: ProgrammeState[];
}

export interface DiagnosisRecord {
  id: string;
  at: string;
  diagnosisId: string;
  diagnosisName: string;
  diagnosed: string | null;
  stage: 'I' | 'II' | 'III' | 'IV' | null;
  note: string | null;
  by: string | null;
}

export interface PlanRecord {
  id: string;
  at: string;
  name: string | null;
  intent: 'curative' | 'palliative' | null;
  cycles: number | null;
  lengthDays: number | null;
  by: string | null;
}

export interface CycleRecord {
  id: string;
  at: string;
  outcome: 'given' | 'deferred' | null;
  reasonId: string | null;
  reasonName: string | null;
  newDate: string | null;
  ecog: number | null;
  note: string | null;
  by: string | null;
}

export interface EcogRecord {
  at: string;
  value: number;
}

export interface Next {
  number: number;
  due: string | null;
  dueState: 'notYetDue' | 'due' | 'overdue' | null;
  /** Only when overdue. */
  daysLate: number | null;
  deferral: CycleRecord | null;
}

export interface Course {
  rows: Array<{ record: CycleRecord; day: string; number: number | null }>;
  given: number;
  planned: number;
  last: string | null;
  complete: boolean;
  moreThanPlanned: boolean;
  next: Next | null;
}

export interface Refusal {
  field: string;
  reason: 'required' | 'future' | 'tooLong' | 'range' | 'beforeCurrent' | 'beforePlan' | 'beforeLast' | 'notAfter';
}
