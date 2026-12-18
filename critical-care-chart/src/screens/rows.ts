// The names the screens use for each row's group, and the text of each refusal. Translated.
import { ROWS_TABLE } from '../clinical/rows-table.ts';

export type Group = 'circulation' | 'breathing' | 'neuro' | 'fluids';

/** Which group each row is in, and the group's heading: [id, English]. */
export const GROUPS: readonly { group: Group; heading: [string, string]; rows: number[] }[] = [
  { group: 'circulation', heading: ['groupCirculation', 'Circulation'], rows: [1, 2, 3, 4] },
  { group: 'breathing', heading: ['groupBreathing', 'Breathing'], rows: [5, 6, 7, 8, 9, 10] },
  { group: 'neuro', heading: ['groupNeuro', 'Neurological and temperature'], rows: [11, 12] },
  { group: 'fluids', heading: ['groupFluids', 'Fluids'], rows: [13, 14, 15, 16, 17, 18, 19, 20, 21] },
];

/** The row's label in the grid, with its unit, [id, English]. */
export const rowName = (key: string): [string, string] => {
  const line = ROWS_TABLE.find((l) => l.key === key);
  return [`row_${key}`, line?.short ?? line?.label ?? key];
};

/** The grid's label for a row, English as the spec writes it, e.g. "Heart rate (/min)". */
export const rowLabel = (key: string): string => {
  const line = ROWS_TABLE.find((l) => l.key === key);
  if (line === undefined) return key;
  const name = line.short ?? line.label;
  return line.symbol === '' ? name : `${name} (${line.symbol})`;
};
