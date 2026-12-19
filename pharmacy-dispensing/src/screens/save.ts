// Saving an event and settling the order's fulfiller status, then reading the prescription again (spec, item 15).
// The screens call this; it calls the data folder and the pure functions.
import { fulfillerAfter } from '../clinical/fulfiller.ts';
import type { Order, Prescription, Settings } from '../clinical/types.ts';
import { saveEvent, setFulfillerStatus } from '../data/dispenses.ts';
import type { EventToSave, SaveSession } from '../data/dispenses.ts';
import { getPrescription } from '../data/prescriptions.ts';

export interface Saved {
  prescription: Prescription;
  /** True when the event was saved but the order's status in the backend was not updated. */
  statusNotUpdated: boolean;
}

/** Rejects (with the backend's error) only when the event itself could not be saved. */
export async function saveAndRead(
  save: EventToSave,
  order: Order,
  previous: Prescription,
  session: SaveSession,
  today: string,
  settings: Settings,
): Promise<Saved> {
  await saveEvent(save, session);
  const after = fulfillerAfter(order, { kind: save.kind, quantity: save.quantity ?? null, unitCode: save.unitCode ?? null }, today, settings);
  let statusNotUpdated = false;
  if (after !== order.fulfillerStatus) {
    try {
      await setFulfillerStatus(order.uuid, after);
    } catch {
      statusNotUpdated = true;
    }
  }
  try {
    return { prescription: await getPrescription(previous.encounterUuid), statusNotUpdated };
  } catch {
    return { prescription: previous, statusNotUpdated };
  }
}
