// Rule G1 to G4 of amendment 2: for which patients the "Labour care" entry is left out of the
// chart's left menu. Pure: it is given what the chart knows and what the site has set.

/** The recorded sexes a site may hide the entry for. "female" is never one of them. */
export const HIDABLE = ['male', 'other', 'unknown'] as const;
export type Hidable = (typeof HIDABLE)[number];

/**
 * True when the entry is not drawn. `recordedSex` is the patient's recorded sex as the chart
 * gives it ("male", "female", "other", "unknown"), or nothing when it could not be read (G3: the
 * entry is then shown). `hideFor` is the site's `hideChartEntryFor`; words other than the three
 * hidable ones, "female" included, are ignored (G4).
 */
export function entryHidden(recordedSex: string | undefined | null, hideFor: readonly string[]): boolean {
  if (typeof recordedSex !== 'string') return false;
  const sex = recordedSex.trim().toLowerCase();
  if (sex === 'female') return false;
  return (HIDABLE as readonly string[]).includes(sex) && hideFor.map((s) => s.trim().toLowerCase()).includes(sex);
}
