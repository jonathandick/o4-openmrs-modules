// The four states of an order and the moves between them (spec, "Status", T1 to T6).
export type Status = 'ordered' | 'inProgress' | 'done' | 'notDone';
export type Action = 'start' | 'recordResult' | 'notDone';

export interface Transition {
  rule: string;
  from: Status;
  action: Action;
  /** The new status; `null` when the move is refused. */
  to: Status | null;
}

/** One line per rule. T5 is one rule for every action on a final state, so it has a line for each. */
export const TRANSITIONS: readonly Transition[] = [
  { rule: 'T1', from: 'ordered', action: 'start', to: 'inProgress' },
  { rule: 'T2', from: 'inProgress', action: 'recordResult', to: 'done' },
  { rule: 'T3', from: 'ordered', action: 'notDone', to: 'notDone' },
  { rule: 'T4', from: 'inProgress', action: 'notDone', to: 'notDone' },
  { rule: 'T5', from: 'done', action: 'start', to: null },
  { rule: 'T5', from: 'done', action: 'recordResult', to: null },
  { rule: 'T5', from: 'done', action: 'notDone', to: null },
  { rule: 'T5', from: 'notDone', action: 'start', to: null },
  { rule: 'T5', from: 'notDone', action: 'recordResult', to: null },
  { rule: 'T5', from: 'notDone', action: 'notDone', to: null },
  { rule: 'T6', from: 'ordered', action: 'recordResult', to: null },
];

/** The rule that covers the move, or undefined for a move no rule names (an order started twice). */
export function ruleOf(from: Status, action: Action): string | undefined {
  return TRANSITIONS.find((line) => line.from === from && line.action === action)?.rule;
}

/** The status after the action, or `null` when it is refused (a move no line allows is refused too). */
export function nextStatus(from: Status, action: Action): Status | null {
  return TRANSITIONS.find((line) => line.from === from && line.action === action)?.to ?? null;
}
