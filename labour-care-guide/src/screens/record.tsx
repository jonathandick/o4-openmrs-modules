// The record: the Guide's header, the list of alerts, and the grid. Everything clinical on it
// (which column, which value is an alert, what the "Alert" column reads) comes from the pure
// functions and the one alert table of src/clinical/.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { GUIDE_INSTRUCTION } from '../clinical/alert-table.ts';
import { lineFor } from '../clinical/alerts.ts';
import { buildGrid, localMinute } from '../clinical/grid.ts';
import type { LabourRecord } from '../data/labour-record.ts';
import { ROW_NAMES, SECTION_NAMES, SHOWN_ROWS } from './rows.ts';
import { clock, dayAndClock } from './times.ts';

interface Props {
  record: LabourRecord;
  now: number;
  onRecord: () => void;
}

export function RecordView({ record, now, onRecord }: Props) {
  const { t, i18n } = useTranslation();
  const { start } = record;
  const grid = buildGrid(SHOWN_ROWS, start.activeLabourDiagnosedAt, record.observations, now);
  const rowName = (key: string) => {
    const [id, english] = ROW_NAMES[key] ?? [key, key];
    return t(id, english);
  };
  const header = (name: string, label: string, value: string, machine: string) => (
    <div data-labour-care-header-item={name} data-value={machine}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
  const membranes =
    start.membranes === 'ruptured'
      ? start.membranesRupturedAt === undefined
        ? t('yes', 'Yes')
        : dayAndClock(start.membranesRupturedAt, i18n.language)
      : start.membranes === 'notRuptured'
        ? t('no', 'No')
        : t('unknown', 'Unknown');
  const firstAlert = grid.alerts[0];

  let section: string | undefined;
  return (
    <>
      <dl className="lcg-box lcg-header" data-labour-care-header="">
        {header('parity', t('parity', 'Parity'), String(start.parity), String(start.parity))}
        {header(
          'onset',
          t('labourOnset', 'Labour onset'),
          start.onset === 'induced' ? t('induced', 'Induced') : t('spontaneous', 'Spontaneous'),
          start.onset,
        )}
        {header(
          'diagnosedAt',
          t('activeLabourDiagnosed', 'Active labour diagnosed'),
          `${dayAndClock(start.activeLabourDiagnosedAt, i18n.language)} (${String(start.dilatation)} cm)`,
          localMinute(start.activeLabourDiagnosedAt),
        )}
        {header('membranes', t('rupturedMembranes', 'Ruptured membranes'), membranes, start.membranes)}
        {header(
          'riskFactors',
          t('riskFactors', 'Risk factors'),
          start.riskFactors === '' ? t('noneRecorded', 'None recorded') : start.riskFactors,
          start.riskFactors,
        )}
        {header('now', t('timeNow', 'Time now'), clock(now), localMinute(now))}
      </dl>

      {firstAlert !== undefined && (
        <div className="lcg-alerts" role="alert" data-labour-care-alerts="">
          <h3>
            {grid.alerts.length === 1
              ? t('oneAlert', "1 observation meets the Guide's alert criteria")
              : t('manyAlerts', "{{count}} observations meet the Guide's alert criteria", {
                  count: grid.alerts.length,
                })}
          </h3>
          <ul>
            {grid.alerts.map((alert) => (
              <li
                key={alert.id}
                data-labour-care-alert-item=""
                data-row={alert.row}
                data-key={alert.key}
                data-value={String(alert.value)}
                data-time={localMinute(alert.at)}
              >
                {t('alertItem', '{{row}} {{value}} at {{time}} (alert: {{alert}})', {
                  row: rowName(alert.key),
                  value: String(alert.value),
                  time: clock(alert.at),
                  alert: alert.printedAlert,
                  interpolation: { escapeValue: false },
                })}
              </li>
            ))}
          </ul>
          <p data-labour-care-instruction="">{t('guideInstruction', GUIDE_INSTRUCTION)}.</p>
          <p className="lcg-quiet" data-labour-care-plan-state="none">
            {t('noPlanSince', 'No assessment and plan has been recorded since {{time}}.', {
              time: clock(firstAlert.at),
            })}
          </p>
        </div>
      )}

      <div className="lcg-actions">
        <button
          type="button"
          className="cds--btn cds--btn--primary"
          data-labour-care-record=""
          onClick={onRecord}
        >
          {t('recordObservations', 'Record observations')}
        </button>
      </div>

      <div className="lcg-scroll">
        <table className="lcg-grid" data-labour-care-grid="">
          <thead>
            <tr>
              <th scope="col" style={{ textAlign: 'left' }}>
                {t('time', 'Time')}
              </th>
              <th scope="col" className="lcg-alert-column">
                {t('alertColumn', 'Alert')}
              </th>
              {grid.columns.map((column) => (
                <th key={column.id} scope="col" data-labour-care-column={column.id}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.rows.map((row) => {
              const rowSection = lineFor(row.key).section;
              const heading = rowSection !== section;
              section = rowSection;
              const [sectionId, sectionEnglish] = SECTION_NAMES[rowSection];
              return (
                <React.Fragment key={row.key}>
                  {heading && (
                    <tr className="lcg-section" data-labour-care-section={rowSection}>
                      <th colSpan={grid.columns.length + 2}>{t(sectionId, sectionEnglish)}</th>
                    </tr>
                  )}
                  <tr data-labour-care-row={row.row} data-key={row.key}>
                    <th scope="row">{rowName(row.key)}</th>
                    <td className="lcg-alert-column" data-labour-care-alert-column="">
                      {row.printedAlert}
                    </td>
                    {row.cells.map((cell, index) => {
                      const column = grid.columns[index];
                      return (
                        <td
                          key={column?.id}
                          className={cell.some((v) => v.alert) ? 'lcg-cell-alert' : undefined}
                          data-labour-care-cell=""
                          data-row={row.row}
                          data-column={column?.id}
                        >
                          {cell.map((value) => (
                            <span
                              key={value.id}
                              className="lcg-value"
                              data-labour-care-value={String(value.value)}
                              data-alert={value.alert ? 'true' : 'false'}
                              data-time={localMinute(value.at)}
                            >
                              {String(value.value)}
                            </span>
                          ))}
                        </td>
                      );
                    })}
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="lcg-quiet" style={{ marginTop: '0.75rem' }}>
        {t('legend', 'Red, circled: meets the Guide\'s "Alert" column.')}
      </p>
    </>
  );
}
