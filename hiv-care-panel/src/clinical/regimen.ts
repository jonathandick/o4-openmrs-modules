// The current ARVs: each active drug order whose drug is in the site's set of antiretroviral
// drugs, one line per drug, with the date the earliest of its active orders began. Pure.

/** An active drug order, as the backend lists it (the parts used). */
export interface ActiveOrder {
  uuid: string;
  concept: { uuid: string; display?: string };
  /** `YYYY-MM-DD`; only its first 10 characters are compared. */
  dateActivated: string;
}

export interface ArvLine {
  /** The drug's concept id. */
  concept: string;
  name: string;
  since: string;
}

export function currentArvs(activeOrders: readonly ActiveOrder[], arvConceptIds: readonly string[]): ArvLine[] {
  const lines = new Map<string, ArvLine>();
  for (const order of activeOrders) {
    if (!arvConceptIds.includes(order.concept.uuid)) continue;
    const since = order.dateActivated.slice(0, 10);
    const line = lines.get(order.concept.uuid);
    if (line === undefined) {
      lines.set(order.concept.uuid, { concept: order.concept.uuid, name: order.concept.display ?? '', since });
    } else if (since < line.since) {
      line.since = since;
    }
  }
  return [...lines.values()].sort((a, b) => a.since.localeCompare(b.since) || a.name.localeCompare(b.name));
}
