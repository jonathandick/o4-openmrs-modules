// C1 to C4. Pure.
import type { Death, Status } from './types.ts';

export type ChartState = 'notDeceased' | 'notInMortuary' | Status;

/** C2 */
export function chartState(death: { dead: boolean }, body: { status: Status } | null | undefined): { state: ChartState; deathMismatch: boolean } {
  if (body) return { state: body.status, deathMismatch: !death.dead };
  return { state: death.dead ? 'notInMortuary' : 'notDeceased', deathMismatch: false };
}

/** C3 */
export function chartActions(state: ChartState): ('admitToMortuary' | 'admit' | 'release')[] {
  if (state === 'notInMortuary') return ['admitToMortuary'];
  if (state === 'awaiting') return ['admit'];
  if (state === 'admitted') return ['release'];
  return [];
}

/** C1: the death shown is the backend's; no time or cause unless the backend says the patient died. */
export function deathShown(death: Death): Death {
  return death.dead ? death : { dead: false, deathAt: null, cause: null };
}


