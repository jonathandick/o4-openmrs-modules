// A waiver's refusals and what is saved (spec, rules W1 and W2).
import type { Refusal, WaiverReason } from './types.ts';
import { parseAmount } from './money.ts';

export interface WaiverCandidate {
  how: 'whole' | 'part' | null;
  amount: string;
  reasonId: string | null;
  reasonWords: string;
}
export interface WaiverContext {
  balance: number;
  hasWaiver: boolean;
  reasons: WaiverReason[];
  otherReason: string;
}

export function waiverRefusals(candidate: WaiverCandidate, context: WaiverContext): Refusal[] {
  if (context.balance <= 0) return [{ field: 'bill', reason: 'nothingDue' }];
  if (context.hasWaiver) return [{ field: 'bill', reason: 'alreadyWaived' }];
  const refusals: Refusal[] = [];
  if (!candidate.how) refusals.push({ field: 'how', reason: 'required' });
  if (candidate.how === 'part') {
    const amount = parseAmount(candidate.amount);
    if (!amount.ok) refusals.push({ field: 'amount', reason: amount.reason });
    else if (amount.minor === 0) refusals.push({ field: 'amount', reason: 'zero' });
    else if (amount.minor > context.balance) refusals.push({ field: 'amount', reason: 'overBalance' });
  }
  if (!candidate.reasonId) refusals.push({ field: 'reason', reason: 'required' });
  else if (!context.reasons.some((r) => r.id === candidate.reasonId)) refusals.push({ field: 'reason', reason: 'invalid' });
  if (candidate.reasonId === context.otherReason && candidate.reasonWords.trim() === '') {
    refusals.push({ field: 'reasonWords', reason: 'required' });
  }
  return refusals;
}

/** W2: the amount and the justification; called only when W1 gives no refusal. */
export function waiverToSave(candidate: WaiverCandidate, context: WaiverContext): { amount: number; justification: string } {
  const parsed = candidate.how === 'whole' ? null : parseAmount(candidate.amount);
  const amount = parsed && parsed.ok ? parsed.minor : context.balance;
  const label = context.reasons.find((r) => r.id === candidate.reasonId)?.label ?? '';
  const justification = candidate.reasonId === context.otherReason ? `${label}: ${candidate.reasonWords.trim()}` : label;
  return { amount, justification };
}
