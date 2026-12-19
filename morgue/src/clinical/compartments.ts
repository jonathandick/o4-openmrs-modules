// U1, U2. Pure.
import { admittedList } from './lists.ts';
import { addDays } from './time.ts';
import type { Body, Compartment } from './types.ts';

export type CompartmentState = 'empty' | 'available' | 'full' | 'over';

export interface Occupancy {
  compartmentId: string;
  name: string;
  capacity: number;
  held: number;
  free: number;
  state: CompartmentState;
  bodyIds: string[];
}

/** U1 */
export function occupancy(bodies: Body[], compartments: Compartment[]): Occupancy[] {
  const order = admittedList(bodies, compartments);
  return compartments.map((c) => {
    const here = order.filter((b) => b.compartmentId === c.id);
    const held = here.length;
    const state: CompartmentState = held > c.capacity ? 'over' : held === c.capacity ? 'full' : held === 0 ? 'empty' : 'available';
    return { compartmentId: c.id, name: c.name, capacity: c.capacity, held, free: Math.max(0, c.capacity - held), state, bodyIds: here.map((b) => b.id) };
  });
}

export interface Totals {
  awaiting: number;
  held: number;
  places: number;
  free: number;
  releasedLast7Days: number;
}

/** U2: `today` is `YYYY-MM-DD`. */
export function totals(bodies: Body[], compartments: Compartment[], today: string): Totals {
  const from = addDays(today, -6);
  const occ = occupancy(bodies, compartments);
  return {
    awaiting: bodies.filter((b) => b.status === 'awaiting').length,
    held: bodies.filter((b) => b.status === 'admitted').length,
    places: compartments.reduce((sum, c) => sum + c.capacity, 0),
    free: occ.reduce((sum, o) => sum + o.free, 0),
    releasedLast7Days: bodies.filter((b) => {
      if (b.status !== 'released' || !b.releasedAt) return false;
      const d = b.releasedAt.slice(0, 10);
      return d >= from && d <= today;
    }).length,
  };
}
