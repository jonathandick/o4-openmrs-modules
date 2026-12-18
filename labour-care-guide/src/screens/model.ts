// What the record page shows, worked out from a record and the time now. Every clinical question
// is answered by a pure function of src/clinical/; this file only puts the answers together.
import { lineFor } from '../clinical/alerts.ts';
import { dueMarks } from '../clinical/due.ts';
import { buildGrid, columnFor, type Grid } from '../clinical/grid.ts';
import { planState, type PlanState } from '../clinical/plan.ts';
import { secondStageAlert } from '../clinical/second-stage.ts';
import { cervixTimeAlerts } from '../clinical/time-rules.ts';
import type { Ending, LabourRecord } from '../data/labour-record.ts';
import { SHOWN_ROWS } from './rows.ts';

export interface AlertItem {
  id: string;
  /** The row's key, or "secondStage". */
  key: string;
  /** The row's number in the spec's table; none for the second stage. */
  row?: number;
  value?: number | string;
  time: number;
  /** The "Alert" column's words for the row. */
  printed?: string;
}

export interface RecordModel {
  grid: Grid;
  alerts: AlertItem[];
  plan: PlanState | undefined;
  /** The ending in force, if the record is closed. */
  ending: Ending | undefined;
  secondStage: boolean;
  /** For each row with a "due" mark, the start of the column it stands in. */
  due: Map<string, number>;
  /** The initials of whoever recorded entries in each column, by the column's start. */
  recorders: Map<number, string[]>;
}

/** `earlier`: a record marked started in error, read only; every value is struck through. */
export function describeRecord(record: LabourRecord, now: number, earlier = false): RecordModel {
  const ending = earlier ? undefined : record.endings.find((e) => !e.voided);
  const observations = record.observations.map((o) => ({
    uuid: o.uuid,
    key: o.key,
    value: o.value,
    time: o.time,
    voided: earlier || o.voided,
    ...(o.unknown === true ? { unknown: true } : {}),
  }));
  const timeAlerts = cervixTimeAlerts(observations.filter((o) => o.key === 'cervix'));
  const grid = buildGrid(SHOWN_ROWS, record.start.activeLabourDiagnosedAt, observations, now, {
    ...(record.pushingBeganAt === undefined ? {} : { pushingBeganAt: record.pushingBeganAt }),
    ...(ending === undefined ? {} : { endedAt: ending.time }),
    timeAlerts,
  });

  const alerts: AlertItem[] = grid.alerts.map((a) => ({
    id: a.uuid,
    key: a.key,
    row: lineFor(a.key).row,
    value: a.value,
    time: a.time,
    printed: lineFor(a.key).printed,
  }));
  if (!earlier && record.pushingBeganAt !== undefined) {
    const raised = secondStageAlert(
      record.start.parity,
      record.pushingBeganAt,
      now,
      ending?.time,
    );
    if (raised !== null) alerts.push({ id: 'secondStage', key: 'secondStage', time: raised });
  }
  alerts.sort((a, b) => a.time - b.time);

  const secondStage = record.pushingBeganAt !== undefined && now >= record.pushingBeganAt;

  const due = new Map<string, number>();
  if (!earlier && ending === undefined) {
    const last: Record<string, number> = {};
    for (const o of record.observations) {
      if (!o.voided) last[o.key] = Math.max(last[o.key] ?? -Infinity, o.time);
    }
    for (const mark of dueMarks(last, now, secondStage)) {
      const column = columnFor(grid.columns, mark.dueAt);
      if (column !== undefined) due.set(mark.key, column.start);
    }
  }

  const recorders = new Map<number, string[]>();
  for (const o of record.observations) {
    if (o.voided || o.recorder === '') continue;
    const column = columnFor(grid.columns, o.time);
    if (column === undefined) continue;
    const list = recorders.get(column.start) ?? [];
    if (!list.includes(o.recorder)) list.push(o.recorder);
    recorders.set(column.start, list);
  }

  return {
    grid,
    alerts,
    plan: earlier
      ? undefined
      : planState(
          alerts.map((a) => a.time),
          record.plans.map((p) => p.time),
        ),
    ending,
    secondStage,
    due,
    recorders,
  };
}
