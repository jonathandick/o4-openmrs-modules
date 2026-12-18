// Whether a patient is admitted, and whether the chart is closed for adding (rules A1 and A2).

export interface VisitEncounter {
  /** The encounter type's id. */
  type: string;
  time: number;
  voided: boolean;
}

export interface AdmissionTypes {
  admission: string;
  discharge: string;
}

export interface Admission {
  /** A1: a live admission, and no live discharge dated after the latest admission. */
  admitted: boolean;
  /** The first admission in the visit, which the chart's header shows. */
  admittedAt: number | undefined;
  /** The latest admission. */
  latestAdmissionAt: number | undefined;
  /** The discharge that ended it, when one did. */
  dischargedAt: number | undefined;
}

export function admissionOf(encounters: readonly VisitEncounter[], types: AdmissionTypes): Admission {
  const live = encounters.filter((e) => !e.voided);
  const admissions = live.filter((e) => e.type === types.admission).map((e) => e.time);
  const discharges = live.filter((e) => e.type === types.discharge).map((e) => e.time);
  if (admissions.length === 0) {
    return { admitted: false, admittedAt: undefined, latestAdmissionAt: undefined, dischargedAt: undefined };
  }
  const latest = Math.max(...admissions);
  const after = discharges.filter((time) => time > latest);
  return {
    admitted: after.length === 0,
    admittedAt: Math.min(...admissions),
    latestAdmissionAt: latest,
    dischargedAt: after.length === 0 ? undefined : Math.max(...after),
  };
}

export type ClosedReason = 'discharged' | 'visitEnded';

/** A2: why the chart is closed for adding, or undefined while it is open. */
export function closedReason(admission: Admission, visitEnded: boolean): ClosedReason | undefined {
  if (visitEnded) return 'visitEnded';
  if (!admission.admitted) return 'discharged';
  return undefined;
}
