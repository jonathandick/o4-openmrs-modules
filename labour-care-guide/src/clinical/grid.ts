// Builds the record's grid and its list of alerts from observations. Pure: observations and
// times in, a description of the grid out. Alerts are worked out here each time; none is stored.
//
// A cell holds every value observed in its column, one after another in time order (amendment 1,
// rules M1 to M9): none is dropped, merged, averaged or chosen. A value marked entered in error
// keeps its place, is not an alert and is not listed.
import { isAlert } from './alerts.ts';

/** One observation as the backend confirmed it, in the order it was saved. */
export interface Observation {
  uuid: string;
  /** The module's name for the Guide's row, for example "baselineFhr". */
  key: string;
  value: number | string;
  /** The time of observation, in milliseconds since 1970. */
  time: number;
  /** Marked entered in error (voided in the backend). */
  voided?: boolean;
  /**
   * Rule D2: the answer is none of the row's values. `value` is then the dictionary's own name for
   * it. It is shown as it is, never as one of the Guide's codes, and is never an alert.
   */
  unknown?: boolean;
}

/** What the record knows besides its observations. */
export interface RecordFacts {
  /** When pushing began: from then, columns are 15 minutes and marked second stage. */
  pushingBeganAt?: number;
  /** The time of birth or of leaving: the grid stops at its column, and "now" no longer extends it. */
  endedAt?: number;
  /** Observations that are alerts by a rule of time (the cervix, C1 to C5), by uuid. */
  timeAlerts?: readonly string[];
}

export interface GridColumn {
  /** The column's start, in milliseconds since 1970. */
  start: number;
  stage: 'first' | 'second';
}

export interface GridValue {
  uuid: string;
  value: number | string;
  time: number;
  alert: boolean;
  voided: boolean;
  /** Rule D2: not one of the row's values; see `Observation.unknown`. */
  unknown?: boolean;
}

export interface GridRow {
  key: string;
  /** The cells that hold something; `column` is the column's `start`. */
  cells: { column: number; values: GridValue[] }[];
}

export interface Grid {
  columns: GridColumn[];
  rows: GridRow[];
  /** Every observation that meets the Guide's alert, earliest first. */
  alerts: { uuid: string; key: string; value: number | string; time: number }[];
}

/** A column in the first stage is half an hour; in the second stage, 15 minutes. */
export const FIRST_STAGE_COLUMN_MINUTES = 30;
export const SECOND_STAGE_COLUMN_MINUTES = 15;
/** The grid shows at least this many first-stage columns (six hours), as the paper does. */
export const FEWEST_COLUMNS = 12;
/** And never more than this many of each stage, so an abandoned record cannot grow without end. */
export const MOST_COLUMNS = 96;

const minute = 60000;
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

/** The column a time falls in: the last one that starts at or before it. */
export function columnFor<C extends { start: number }>(columns: readonly C[], time: number): C | undefined {
  let found: C | undefined;
  for (const column of columns) {
    if (column.start <= time) found = column;
    else break;
  }
  return found;
}

/** The columns: clock half hours from the diagnosis; from "pushing began", 15 minutes each. */
function buildColumns(
  activeLabourDiagnosedAt: number,
  latest: number,
  facts: RecordFacts,
  ended: boolean,
): GridColumn[] {
  const columns: GridColumn[] = [];
  const first = columnStart(activeLabourDiagnosedAt);
  const firstStep = FIRST_STAGE_COLUMN_MINUTES * minute;
  const secondStep = SECOND_STAGE_COLUMN_MINUTES * minute;
  const pushing =
    facts.pushingBeganAt === undefined
      ? undefined
      : Math.max(Math.floor(facts.pushingBeganAt / minute) * minute, first);

  for (let i = 0, start = first; i < MOST_COLUMNS; i += 1, start += firstStep) {
    if (pushing !== undefined) {
      if (start >= pushing) break;
    } else if (start > latest && (ended || i >= FEWEST_COLUMNS)) {
      break;
    }
    columns.push({ start, stage: 'first' });
  }
  if (pushing !== undefined) {
    for (let i = 0, start = pushing; i < MOST_COLUMNS && start <= latest; i += 1, start += secondStep) {
      columns.push({ start, stage: 'second' });
    }
    if (columns.every((c) => c.stage === 'first')) columns.push({ start: pushing, stage: 'second' });
  }
  return columns;
}

/**
 * The grid for the rows named, from the diagnosis of active labour.
 *
 * The last column is the one holding the later of `now` and the latest observation (of the
 * ending and the latest observation, once the record has ended), with at least FEWEST_COLUMNS
 * of the first stage for a record still open.
 */
export function buildGrid(
  rowKeys: readonly string[],
  activeLabourDiagnosedAt: number,
  observations: readonly Observation[],
  now: number,
  facts: RecordFacts = {},
): Grid {
  const shown = observations.filter((o) => rowKeys.includes(o.key));
  const ended = facts.endedAt !== undefined;
  const latest = Math.max(
    ended ? facts.endedAt! : now,
    activeLabourDiagnosedAt,
    ...shown.map((o) => o.time),
  );
  const columns = buildColumns(activeLabourDiagnosedAt, latest, facts, ended);
  const timeAlerts = new Set(facts.timeAlerts ?? []);

  // Earliest time of observation on top; equal times keep the order of saving (a stable sort).
  const ordered = shown.slice().sort((a, b) => a.time - b.time);

  const rows: GridRow[] = rowKeys.map((key) => {
    const cells = new Map<number, GridValue[]>();
    for (const o of ordered) {
      if (o.key !== key) continue;
      const column = columnFor(columns, o.time);
      if (column === undefined) continue;
      const voided = o.voided === true;
      const unknown = o.unknown === true;
      const value: GridValue = {
        uuid: o.uuid,
        value: o.value,
        time: o.time,
        alert: !voided && !unknown && (isAlert(key, o.value) || timeAlerts.has(o.uuid)),
        voided,
        ...(unknown ? { unknown } : {}),
      };
      const cell = cells.get(column.start);
      if (cell === undefined) cells.set(column.start, [value]);
      else cell.push(value);
    }
    return { key, cells: [...cells].map(([column, values]) => ({ column, values })) };
  });

  const alerts = ordered
    .filter(
      (o) =>
        o.voided !== true && o.unknown !== true && (isAlert(o.key, o.value) || timeAlerts.has(o.uuid)),
    )
    .map((o) => ({ uuid: o.uuid, key: o.key, value: o.value, time: o.time }));

  return { columns, rows, alerts };
}
