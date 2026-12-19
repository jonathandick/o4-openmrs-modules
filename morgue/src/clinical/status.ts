// M1 to M5 and A1. Pure.
import type { Action, Status } from './types.ts';

export interface Transition {
  rule: string;
  from: Status;
  action: Action;
  to: Status | null;
}

/** Exactly the spec's six lines, in order; `to: null` is a refusal. */
export const TRANSITIONS: Transition[] = [
  { rule: 'M1', from: 'awaiting', action: 'admit', to: 'admitted' },
  { rule: 'M2', from: 'admitted', action: 'release', to: 'released' },
  { rule: 'M3', from: 'awaiting', action: 'release', to: null },
  { rule: 'M4', from: 'admitted', action: 'admit', to: null },
  { rule: 'M5', from: 'released', action: 'admit', to: null },
  { rule: 'M5', from: 'released', action: 'release', to: null },
];

const line = (from: Status, action: Action) => TRANSITIONS.find((t) => t.from === from && t.action === action);

/** The status after the action, or null when the action is refused. */
export function nextStatus(from: Status, action: Action): Status | null {
  return line(from, action)?.to ?? null;
}

/** The rule of the line for this status and action. */
export function ruleFor(from: Status, action: Action): string | undefined {
  return line(from, action)?.rule;
}

/** A1: the actions offered, in order. */
export function actionsFor(body: { status: Status }): ('admit' | 'release' | 'view')[] {
  if (body.status === 'awaiting') return ['admit', 'view'];
  if (body.status === 'admitted') return ['release', 'view'];
  return ['view'];
}
