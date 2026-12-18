// Whether the alerts on the record have an assessment and plan since (section 7 of the Guide).
// An alert stays whatever is recorded; this only says whether a plan was recorded after it.

export type PlanState = { state: 'none'; since: number } | { state: 'recorded' };

/**
 * `alertTimes` are the times of the alerts on the record, `planTimes` the times assessments and
 * plans were recorded. "None" is reported from the earliest alert that no plan came after.
 */
export function planState(alertTimes: readonly number[], planTimes: readonly number[]): PlanState | undefined {
  if (alertTimes.length === 0) return undefined;
  const latestPlan = Math.max(-Infinity, ...planTimes);
  const unanswered = alertTimes.filter((time) => time > latestPlan);
  if (unanswered.length === 0) return { state: 'recorded' };
  return { state: 'none', since: Math.min(...unanswered) };
}
