// The current ARVs: each active drug order whose drug is in the site's set of antiretroviral
// drugs, one line per drug, with the date the earliest of its active orders began. Pure.

export interface ActiveOrder {
  /** The drug's concept id. */
  conceptId: string;
  conceptName: string;
  /** `YYYY-MM-DD` */
  dateActivated: string;
}

export interface ArvLine {
  conceptId: string;
  name: string;
  since: string;
}

export function currentArvs(
  activeOrders: readonly ActiveOrder[],
  arvConceptIds: readonly string[],
): ArvLine[] {
  const lines = new Map<string, ArvLine>();
  for (const order of activeOrders) {
    if (!arvConceptIds.includes(order.conceptId)) continue;
    const line = lines.get(order.conceptId);
    if (line === undefined) {
      lines.set(order.conceptId, { conceptId: order.conceptId, name: order.conceptName, since: order.dateActivated });
    } else if (order.dateActivated < line.since) {
      line.since = order.dateActivated;
    }
  }
  return [...lines.values()].sort((a, b) => a.since.localeCompare(b.since) || a.name.localeCompare(b.name));
}
