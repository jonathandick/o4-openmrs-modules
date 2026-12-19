// A bill's figures and status (spec, rules S1, S2 and A1).
import type { Bill, Figures, Status } from './types.ts';

type Money = Omit<Figures, 'status'>;

/** S2: the first line that applies, in this order. */
export const STATUS_RULES: { rule: string; status: Status; when: (f: Money) => boolean }[] = [
  { rule: 'S2a', status: 'waived', when: (f) => f.balance === 0 && f.paid === 0 && f.waived > 0 },
  { rule: 'S2b', status: 'paid', when: (f) => f.balance === 0 },
  { rule: 'S2c', status: 'partlyPaid', when: (f) => f.paid + f.waived > 0 },
  { rule: 'S2d', status: 'pending', when: () => true },
];

/** S1 and S2. A waiver counts only when the backend has approved it. */
export function billFigures(bill: Bill): Figures {
  const total = bill.lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const paid = bill.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const waived = bill.waiver && bill.waiver.status === 'APPROVED' ? bill.waiver.amount : 0;
  const money: Money = {
    total,
    paid,
    waived,
    balance: Math.max(0, total - paid - waived),
    credit: Math.max(0, paid + waived - total),
  };
  const status = STATUS_RULES.find((line) => line.when(money))!.status;
  return { ...money, status };
}

/** A1: the actions offered, in order. */
export function actionsFor(bill: Bill): ('recordPayment' | 'waive' | 'close')[] {
  const { balance } = billFigures(bill);
  const actions: ('recordPayment' | 'waive' | 'close')[] = [];
  if (balance > 0) actions.push('recordPayment');
  if (balance > 0 && !bill.waiver) actions.push('waive');
  actions.push('close');
  return actions;
}
