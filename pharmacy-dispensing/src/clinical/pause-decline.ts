// Pause and decline (spec rules R3 to R6).
import type { Order, OrderStatus, Refusal } from './types.ts';

const text = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

interface Context {
  status: OrderStatus;
  reasons: string[];
  providerUuid: string | null;
}

function refusals(candidate: { reasonUuid: string | null }, context: Context, allowed: OrderStatus[], notAllowed: string): Refusal[] {
  if (!allowed.includes(context.status)) return [{ field: 'order', reason: notAllowed }];
  if (context.providerUuid === null) return [{ field: 'provider', reason: 'noProvider' }];
  const reason = candidate.reasonUuid;
  if (reason === null || reason.trim() === '') return [{ field: 'reason', reason: 'required' }];
  if (!context.reasons.includes(reason)) return [{ field: 'reason', reason: 'invalid' }];
  return [];
}

/** R3 */
export function pauseRefusals(candidate: { reasonUuid: string | null }, context: Context): Refusal[] {
  return refusals(candidate, context, ['awaiting', 'partlyDispensed'], 'notPausable');
}

/** R4 */
export function declineRefusals(candidate: { reasonUuid: string | null }, context: Context): Refusal[] {
  return refusals(candidate, context, ['awaiting', 'partlyDispensed', 'paused'], 'notDeclinable');
}

/** R5: the members not retired, by name ignoring case, then uuid. */
export function reasonChoices(members: { uuid: string; name: string; retired: boolean }[]): { uuid: string; name: string }[] {
  return members
    .filter((m) => !m.retired)
    .map((m) => ({ uuid: m.uuid, name: m.name }))
    .sort((a, b) => text(a.name.toLowerCase(), b.name.toLowerCase()) || text(a.uuid, b.uuid));
}

/** R6 */
export function statusEventToSave(
  kind: 'paused' | 'declined',
  candidate: { reasonUuid: string },
  order: Order,
): { kind: 'paused' | 'declined'; orderUuid: string; patientUuid: string; drugUuid: string | null; conceptUuid: string | null; reasonUuid: string } {
  return {
    kind,
    orderUuid: order.uuid,
    patientUuid: order.patientUuid,
    drugUuid: order.drug?.uuid ?? null,
    conceptUuid: order.concept?.uuid ?? null,
    reasonUuid: candidate.reasonUuid,
  };
}
