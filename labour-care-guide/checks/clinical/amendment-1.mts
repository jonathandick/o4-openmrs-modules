// What the checks of amendment 1 share: the two pure functions it needs, and the made-up day.
//
// The amendment's check plan asks for tests of "the pure function that builds the grid from
// observations" (scenarios 26 to 32) and of "the pure second-stage rule, with the clock set"
// (scenario 38). "The slice's interface" names `buildGrid(rowKeys, activeLabourDiagnosedAt,
// observations, now)` in `src/clinical/grid.ts` but not the shape of what goes in and comes out,
// and names no function for the second-stage rule. The shapes and the name below are fixed by
// these checks (../README.md, "Names the checks fix for what is not built yet"); the builder
// provides them.
//
// Each file is loaded by the test that needs it, not by ./module.mts, so a module without
// `second-stage.ts` turns only those tests red.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { moduleDir } from './module.mts';

// The browser checks' zone, so the pure functions see the same clock half hours. No summer time.
process.env['TZ'] = 'Africa/Nairobi';

export async function loadClinical(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', 'clinical', file)).href)) as Record<string, unknown>;
}

/** One observation as `buildGrid` is given it. The array is in the order the observations were saved. */
export interface GridObservation {
  uuid: string;
  /** The row's `key` in ALERT_TABLE. */
  key: string;
  value: number | string;
  /** The time of observation, in milliseconds. */
  time: number;
  /** Marked entered in error (voided in the backend). */
  voided?: boolean;
}
/** One value as a cell shows it, top to bottom. */
export interface GridValue {
  uuid: string;
  value: number | string;
  time: number;
  alert: boolean;
  voided: boolean;
}
export interface Grid {
  columns: { start: number; stage: 'first' | 'second' }[];
  rows: { key: string; cells: { column: number; values: GridValue[] }[] }[];
  /** The list of alerts at the top: one line for each alerting value, with its own time. */
  alerts: { uuid: string; key: string; value: number | string; time: number }[];
}
export type BuildGrid = (
  rowKeys: string[],
  activeLabourDiagnosedAt: number,
  observations: GridObservation[],
  now: number,
  record?: { pushingBeganAt?: number },
) => Grid;
/** The time the second-stage alert (rule C6) was raised, or nothing when there is none. */
export type SecondStageAlert = (
  parity: number,
  pushingBeganAt: number,
  now: number,
  endedAt?: number,
) => number | null | undefined | false;

/** A made-up day, in the browser checks' zone. */
export const at = (hhmm: string): number => Date.parse(`2026-12-15T${hhmm}:00+03:00`);
export const hhmm = (ms: number): string => new Date(ms + 3 * 3_600_000).toISOString().slice(11, 16);

/** Observations from "value@HH:MM" strings, uuids in order. "~" after the time marks one voided. */
export function observations(key: string, ...entries: string[]): GridObservation[] {
  return entries.map((e, i) => {
    const [value = '', rest = ''] = e.split('@');
    const voided = rest.endsWith('~');
    return { uuid: `${key}-${String(i + 1)}`, key, value: Number(value), time: at(rest.replace('~', '')), voided };
  });
}

/** A cell's values, top to bottom, as "value@HH:MM", with "!" for an alert and "~" for voided. */
export function cell(grid: Grid, key: string, column: string): string[] {
  const row = grid.rows.find((r) => r.key === key);
  if (!row) throw new Error(`the grid has no row with the key ${key}`);
  const c = row.cells.find((x) => x.column === at(column));
  return (c?.values ?? []).map(
    (v) => `${String(v.value)}@${hhmm(v.time)}${v.alert ? '!' : ''}${v.voided ? '~' : ''}`,
  );
}

/** A cell's values' uuids, top to bottom. */
export function uuids(grid: Grid, key: string, column: string): string[] {
  const c = grid.rows.find((r) => r.key === key)?.cells.find((x) => x.column === at(column));
  return (c?.values ?? []).map((v) => v.uuid);
}

/** The list of alerts, as "key value@HH:MM". */
export const alertLines = (grid: Grid): string[] => grid.alerts.map((a) => `${a.key} ${String(a.value)}@${hhmm(a.time)}`);

export const ROW_KEYS = ['baselineFhr', 'contractionsPer10Min', 'cervix'];
