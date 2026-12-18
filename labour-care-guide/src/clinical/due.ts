// Which observations are "due": the Guide's interval since the last recording has passed. This
// is the one thing shown that the Guide does not define; it is never called an alert.
// Intervals are the manual's, from the table of "How often" (rows 1 to 20); a second-stage
// interval that is "not stated", "not recorded" or "left to judgement" gives no mark.

/** Minutes between recordings, by row: [first stage, second stage or null]. */
export const INTERVALS: Readonly<Record<string, readonly [number, number | null]>> = {
  companion: [60, null],
  painRelief: [60, null],
  oralFluid: [60, null],
  posture: [60, null],
  baselineFhr: [30, 5],
  fhrDeceleration: [30, 5],
  amnioticFluid: [240, null],
  fetalPosition: [240, null],
  caput: [240, null],
  moulding: [240, null],
  pulse: [240, null],
  systolicBp: [240, null],
  diastolicBp: [240, null],
  temperature: [240, null],
  urineProtein: [240, null],
  urineAcetone: [240, null],
  contractionsPer10Min: [30, 15],
  contractionDuration: [30, 15],
  cervix: [240, null],
  descent: [240, null],
};

/**
 * For each row that has been recorded and is late, the time it fell due. `lastTimes` is the
 * time of the latest observation of each row that is not entered in error.
 */
export function dueMarks(
  lastTimes: Readonly<Record<string, number | undefined>>,
  now: number,
  secondStage: boolean,
): { key: string; dueAt: number }[] {
  const marks: { key: string; dueAt: number }[] = [];
  for (const [key, last] of Object.entries(lastTimes)) {
    const interval = INTERVALS[key];
    if (last === undefined || interval === undefined) continue;
    const minutes = secondStage ? interval[1] : interval[0];
    if (minutes === null) continue;
    const dueAt = last + minutes * 60000;
    if (now >= dueAt) marks.push({ key, dueAt });
  }
  return marks;
}
