// Builds the record's grid and its list of alerts from observations. Pure: observations and
// times in, a description of the grid out. Alerts are worked out here each time; none is stored.
import { isAlert, lineFor } from './alerts.ts';

/** One observation as the backend confirmed it. */
export interface Observation {
  /** The backend's id for it. */
  id: string;
  /** The module's name for the Guide's row, for example "baselineFhr". */
  key: string;
  value: number | string;
  /** The time of observation, in milliseconds since 1970. */
  at: number;
}

export interface GridColumn {
  /** The column's start, in milliseconds since 1970. */
  start: number;
  /** The same in local time, as `YYYY-MM-DDTHH:MM`. */
  id: string;
  /** What the column's heading reads: `HH:MM`. */
  label: string;
}

export interface GridValue {
  id: string;
  value: number | string;
  at: number;
  alert: boolean;
}

export interface GridRow {
  key: string;
  /** The row number in the spec's table. */
  row: number;
  /** The "Alert" column, from the alert table. */
  printedAlert: string;
  /** One list of values for each column, in the columns' order; empty when nothing was observed. */
  cells: GridValue[][];
}

export interface AlertListed {
  id: string;
  key: string;
  row: number;
  value: number | string;
  at: number;
  printedAlert: string;
}

export interface Grid {
  columns: GridColumn[];
  rows: GridRow[];
  /** Every observation that meets the Guide's alert, earliest first. */
  alerts: AlertListed[];
}

/** A column in the first stage is half an hour. */
export const FIRST_STAGE_COLUMN_MINUTES = 30;
/** The grid shows at least this many columns (six hours), as the first view of the paper does. */
export const FEWEST_COLUMNS = 12;
/** And never more than this many (two days), so an abandoned record cannot grow without end. */
export const MOST_COLUMNS = 96;

const two = (n: number) => String(n).padStart(2, '0');

/** A time as local `YYYY-MM-DDTHH:MM`. */
export function localMinute(time: number): string {
  const d = new Date(time);
  return `${String(d.getFullYear())}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** The start of the clock half hour a time falls in: 06:10 is in the 06:00 column. */
export function columnStart(time: number): number {
  const d = new Date(time);
  d.setMinutes(d.getMinutes() < 30 ? 0 : 30, 0, 0);
  return d.getTime();
}

/**
 * The grid for the rows named, from the diagnosis of active labour.
 *
 * Columns are clock half hours. The first is the one active labour was diagnosed in. The last is
 * the one holding the later of `now` and the latest observation, with at least FEWEST_COLUMNS.
 * An observation is in the column of the half hour it was observed in.
 */
export function buildGrid(
  rowKeys: readonly string[],
  activeLabourDiagnosedAt: number,
  observations: readonly Observation[],
  now: number,
): Grid {
  const step = FIRST_STAGE_COLUMN_MINUTES * 60000;
  const first = columnStart(activeLabourDiagnosedAt);
  const latest = Math.max(now, ...observations.map((o) => o.at));
  const wanted = Math.floor((columnStart(latest) - first) / step) + 1;
  const count = Math.min(Math.max(wanted, FEWEST_COLUMNS), MOST_COLUMNS);
  const columns: GridColumn[] = [];
  for (let i = 0; i < count; i += 1) {
    const start = first + i * step;
    const id = localMinute(start);
    columns.push({ start, id, label: id.slice(11) });
  }

  const shown = observations
    .filter((o) => rowKeys.includes(o.key))
    .slice()
    .sort((a, b) => a.at - b.at);

  const rows: GridRow[] = rowKeys.map((key) => {
    const line = lineFor(key);
    const cells: GridValue[][] = columns.map(() => []);
    for (const o of shown) {
      if (o.key !== key) continue;
      const index = Math.floor((columnStart(o.at) - first) / step);
      const cell = cells[index];
      if (cell === undefined) continue;
      cell.push({ id: o.id, value: o.value, at: o.at, alert: isAlert(key, o.value) });
    }
    return { key, row: line.row, printedAlert: line.printed, cells };
  });

  const alerts: AlertListed[] = shown
    .filter((o) => isAlert(o.key, o.value))
    .map((o) => {
      const line = lineFor(o.key);
      return {
        id: o.id,
        key: o.key,
        row: line.row,
        value: o.value,
        at: o.at,
        printedAlert: line.printed,
      };
    });

  return { columns, rows, alerts };
}
