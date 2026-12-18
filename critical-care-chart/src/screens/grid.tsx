// The grid of one fluid day: rows in groups, the printed "Out of range" column, and one column for
// each clock hour. It places what the data folder gives it and marks what the clinical table says;
// it works out nothing of its own beyond calling the clinical functions.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { SUPPORT_NAMES, lineOf, outOfRange } from '../clinical/rows-table.ts';
import { columnOf, dayColumns, localMinute } from '../clinical/time.ts';
import {
  fluidLines,
  meanArterialPressure,
  signed,
  urinePerKgDetail,
} from '../clinical/worked-out.ts';
import type { ChartObs } from '../data/critical-care.ts';
import { GROUPS, rowLabel } from './rows.ts';
import { clock } from './times.ts';

interface Props {
  observations: readonly ChartObs[];
  dayStart: string;
  weightKg: number | undefined;
  startAt: number;
  now: number;
  fluidDayStartsAt: string;
}

const FLUID_KEYS = ['fluidInIntravenous', 'fluidInOther', 'urineOutput', 'fluidOutOther'];

export function Grid({ observations, dayStart, weightKg, startAt, now, fluidDayStartsAt }: Props) {
  const { t } = useTranslation();
  const columns = dayColumns(dayStart);
  const currentColumn = columnOf(now);
  const sorted = [...observations].sort((a, b) => a.time - b.time || a.savedAt - b.savedAt);
  const fluids = fluidLines(
    sorted.filter((o) => FLUID_KEYS.includes(o.key) && typeof o.value === 'number').map((o) => ({ key: o.key, value: o.value as number, time: o.time })),
    dayStart,
  );

  /** MAP for each pair of pressures with the same time of observation (rule T2). */
  const mapsIn = (column: string) => {
    const inColumn = sorted.filter((o) => columnOf(o.time) === column && !o.notARowValue);
    const out: { value: number; time: number }[] = [];
    for (const s of inColumn.filter((o) => o.key === 'systolicBp')) {
      for (const d of inColumn.filter((o) => o.key === 'diastolicBp' && o.time === s.time)) {
        out.push({ value: meanArterialPressure(Number(s.value), Number(d.value)), time: s.time });
      }
    }
    return out;
  };

  const printedOf = (key: string) => {
    const line = lineOf(key);
    if (line === undefined) return '';
    if (line.printed === 'none') return t('printedNone', 'none');
    if (line.printed === 'see row 17') return t('printedSeeRow17', 'see row 17');
    return line.printed;
  };

  const labelOf = (key: string) => {
    if (key === 'urinePerKg') {
      return weightKg === undefined
        ? t('row_urinePerKg', 'Urine, mL/kg/h, worked out')
        : t('row_urinePerKgWeight', 'Urine, mL/kg/h (weight {{kg}} kg)', { kg: weightKg });
    }
    if (key === 'runningBalance') {
      return t('row_runningBalance', 'Running balance since {{time}} (mL)', { time: dayStart.slice(11) });
    }
    return t(`row_${key}`, rowLabel(key));
  };

  const valueSpan = (o: ChartObs) => {
    const out = !o.notARowValue && outOfRange(o.key, o.value);
    const text = o.notARowValue ? String(o.value) : String(o.value);
    return (
      <span
        key={o.uuid}
        className="cc-value"
        data-critical-care-value={String(o.value)}
        data-out-of-range={out ? 'true' : 'false'}
        data-time={localMinute(o.time)}
        {...(o.notARowValue ? { 'data-not-a-row-value': 'true' } : {})}
        title={o.key === 'respiratorySupport' && SUPPORT_NAMES[String(o.value)] ? SUPPORT_NAMES[String(o.value)] : undefined}
      >
        {text}
      </span>
    );
  };

  const cellOf = (key: string, row: number, column: string): React.ReactNode => {
    const base = { 'data-critical-care-cell': '', 'data-row': String(row), 'data-column': column } as const;
    const current = column === currentColumn ? { 'data-current': 'true' } : {};
    const beforeStart = new Date(column).getTime() + 3600000 <= startAt;
    if (beforeStart) return <td key={column} {...base} {...current} />;
    if (key === 'map') {
      const maps = mapsIn(column);
      const any = maps.some((m) => outOfRange('map', m.value));
      return (
        <td key={column} {...base} {...current} data-value={maps.map((m) => String(m.value)).join(' ')} {...(any ? { 'data-has-out': 'true' } : {})} data-out-of-range={any ? 'true' : 'false'}>
          {maps.map((m) => (
            <span
              key={m.time}
              className="cc-value"
              data-critical-care-value={String(m.value)}
              data-out-of-range={outOfRange('map', m.value) ? 'true' : 'false'}
              data-time={localMinute(m.time)}
            >
              {m.value}
            </span>
          ))}
        </td>
      );
    }
    if (['urinePerKg', 'inThisHour', 'outThisHour', 'balanceThisHour', 'runningBalance'].includes(key)) {
      const f = fluids.get(column);
      if (f === undefined) return <td key={column} {...base} {...current} />;
      if (key === 'urinePerKg') {
        if (f.urine === undefined) return <td key={column} {...base} {...current} />;
        const u = urinePerKgDetail(f.urine, weightKg);
        if (u === undefined) {
          return (
            <td key={column} {...base} {...current}>
              <span data-critical-care-no-weight="" className="cc-quiet">
                {t('noWeight', 'no weight recorded')}
              </span>
            </td>
          );
        }
        const out = outOfRange('urinePerKg', u.exact);
        return (
          <td key={column} {...base} {...current} data-value={u.text} {...(out ? { 'data-has-out': 'true' } : {})} data-out-of-range={out ? 'true' : 'false'}>
            <span className="cc-value" data-critical-care-value={u.text} data-out-of-range={out ? 'true' : 'false'}>
              {u.text}
            </span>
          </td>
        );
      }
      const n = key === 'inThisHour' ? f.inThisHour : key === 'outThisHour' ? f.outThisHour : key === 'balanceThisHour' ? f.balanceThisHour : f.runningBalance;
      const text = key === 'inThisHour' || key === 'outThisHour' ? String(n) : signed(n);
      return (
        <td key={column} {...base} {...current} data-value={text}>
          {text}
        </td>
      );
    }
    const here = sorted.filter((o) => o.key === key && columnOf(o.time) === column);
    const any = here.some((o) => !o.notARowValue && outOfRange(key, o.value));
    return (
      <td key={column} {...base} {...current} {...(any ? { 'data-has-out': 'true' } : {})}>
        {here.map(valueSpan)}
      </td>
    );
  };

  return (
    <div className="cc-scroll" data-critical-care-scroll="">
      <table className="cc-grid" data-critical-care-grid="">
        <thead>
          <tr>
            <th className="cc-corner" />
            <th className="cc-range-head">{t('outOfRangeColumn', 'Out of range')}</th>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                data-critical-care-column={column}
                {...(column === currentColumn ? { 'data-current': 'true' } : {})}
              >
                {clock(new Date(column).getTime())}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GROUPS.map((group) => (
            <React.Fragment key={group.group}>
              <tr className="cc-section">
                <th colSpan={columns.length + 2}>
                  <span className="cc-section-name">{t(group.heading[0], group.heading[1])}</span>
                </th>
              </tr>
              {group.rows.map((row) => {
                const line = lineOf(
                  (['heartRate', 'systolicBp', 'diastolicBp', 'map', 'respiratoryRate', 'spo2', 'respiratorySupport', 'fio2', 'oxygenFlow', 'peep', 'consciousness', 'temperature', 'fluidInIntravenous', 'fluidInOther', 'urineOutput', 'fluidOutOther', 'urinePerKg', 'inThisHour', 'outThisHour', 'balanceThisHour', 'runningBalance'] as const)[row - 1] ?? '',
                );
                if (line === undefined) return null;
                return (
                  <tr
                    key={row}
                    data-critical-care-row={String(row)}
                    data-key={line.key}
                    data-worked-out={line.entry === 'workedOut' ? 'true' : 'false'}
                  >
                    <th scope="row">{labelOf(line.key)}</th>
                    <td className="cc-range" data-critical-care-range="">
                      {printedOf(line.key)}
                    </td>
                    {columns.map((column) => cellOf(line.key, row, column))}
                  </tr>
                );
              })}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
