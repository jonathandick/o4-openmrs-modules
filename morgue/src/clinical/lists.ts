// L1 to L3. Pure.
import type { Body, Compartment } from './types.ts';

const cmp = (a: string | null, b: string | null) => (a === b ? 0 : (a ?? '') < (b ?? '') ? -1 : 1);

/** L1: awaiting, by `notifiedAt`, oldest first; ties by number. */
export function awaitingList(bodies: Body[]): Body[] {
  return bodies.filter((b) => b.status === 'awaiting').sort((a, b) => cmp(a.notifiedAt, b.notifiedAt) || a.number - b.number);
}

/** L2: admitted, by compartment in the settings' order (an unknown one last), then `admittedAt`; ties by number. */
export function admittedList(bodies: Body[], compartments: Compartment[]): Body[] {
  const rank = (id: string | null) => {
    const i = compartments.findIndex((c) => c.id === id);
    return i < 0 ? compartments.length : i;
  };
  return bodies
    .filter((b) => b.status === 'admitted')
    .sort((a, b) => rank(a.compartmentId) - rank(b.compartmentId) || cmp(a.admittedAt, b.admittedAt) || a.number - b.number);
}

/** L3: released, by `releasedAt`, newest first; ties by number, highest first. */
export function releasedList(bodies: Body[]): Body[] {
  return bodies.filter((b) => b.status === 'released').sort((a, b) => cmp(b.releasedAt, a.releasedAt) || b.number - a.number);
}

