// A payment's refusals (spec, rule R1).
import type { Refusal } from './types.ts';
import { parseAmount } from './money.ts';

export function paymentRefusals(
  candidate: { modeUuid: string | null; amount: string },
  context: { balance: number; modesOffered: string[] },
): Refusal[] {
  if (context.balance <= 0) return [{ field: 'bill', reason: 'nothingDue' }];
  const refusals: Refusal[] = [];
  if (!candidate.modeUuid) refusals.push({ field: 'mode', reason: 'required' });
  else if (!context.modesOffered.includes(candidate.modeUuid)) refusals.push({ field: 'mode', reason: 'notOffered' });
  const amount = parseAmount(candidate.amount);
  if (!amount.ok) refusals.push({ field: 'amount', reason: amount.reason });
  else if (amount.minor === 0) refusals.push({ field: 'amount', reason: 'zero' });
  else if (amount.minor > context.balance) refusals.push({ field: 'amount', reason: 'overBalance' });
  return refusals;
}
