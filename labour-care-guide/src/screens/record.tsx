// The record: the Guide's header, the list of alerts, and the grid. Everything clinical on it
// (which column, which value is an alert, what the "Alert" column reads, what is due) comes from
// the pure functions and the one alert table of src/clinical/, put together by ./model.ts.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GUIDE_INSTRUCTION } from '../clinical/alert-table.ts';
import { lineFor } from '../clinical/alerts.ts';
import { columnFor, localMinute } from '../clinical/grid.ts';
import type { Ending, LabourRecord, RecordedObs } from '../data/labour-record.ts';
import { describeRecord } from './model.ts';
import { ROW_NAMES, SECTION_NAMES } from './rows.ts';
import { clock, dayAndClock, initials } from './times.ts';

/** What the person asked to mark entered in error. */
export interface Correction {
  uuids: string[];
  /** For the panel's title: "FHR 104", "the ending". */
  what: string;
}

interface Props {
  record: LabourRecord;
  now: number;
  /** `earlier`: a record marked started in error, read only: the grid and nothing to add. */
  earlier?: boolean;
  onRecord?: () => void;
  onPlan?: () => void;
  onPushing?: () => void;
  onEnd?: () => void;
  onCorrect?: (correction: Correction) => void;
}

interface Pin {
  id: string;
  left: number;
  top: number;
  time?: number;
  recorder: string;
  correction?: Correction;
}

export function RecordView({
  record,
  now,
  earlier = false,
  onRecord,
  onPlan,
  onPushing,
  onEnd,
  onCorrect,
}: Props) {
  const { t, i18n } = useTranslation();
  const { start } = record;
  const model = describeRecord(record, now, earlier);
  const { grid, ending } = model;
  const closed = ending !== undefined;
  const byUuid = new Map<string, RecordedObs>(record.observations.map((o) => [o.uuid, o]));
  const [hover, setHover] = useState<Pin | undefined>();
  const [pinned, setPinned] = useState<Pin | undefined>();
  const [openPlan, setOpenPlan] = useState<string | undefined>();

  // A tap or a click anywhere else lets go of a pinned detail.
  useEffect(() => {
    const away = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (
        target?.closest(
          '[data-labour-care-value], [data-labour-care-value-detail], [data-labour-care-header-item="ended"]',
        ) == null
      ) {
        setPinned(undefined);
      }
    };
    document.addEventListener('click', away);
    return () => {
      document.removeEventListener('click', away);
    };
  }, []);
  const shown = pinned ?? hover;

  const rowName = (key: string) => {
    const [id, english] = ROW_NAMES[key] ?? [key, key];
    return t(id, english);
  };
  const pinFor = (
    element: Element,
    id: string,
    recorder: string,
    time: number | undefined,
    correction: Correction | undefined,
  ): Pin => {
    const rect = element.getBoundingClientRect();
    return {
      id,
      left: rect.left,
      top: rect.bottom,
      recorder,
      ...(time === undefined ? {} : { time }),
      ...(correction === undefined ? {} : { correction }),
    };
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

  const words = (e: Ending) =>
    ({
      spontaneousVaginalBirth: t('endedSpontaneous', 'spontaneous vaginal birth'),
      assistedVaginalBirth: t('endedAssisted', 'assisted vaginal birth'),
      caesareanBirth: t('endedCaesarean', 'caesarean birth'),
      transferred:
        e.to === undefined || e.to === ''
          ? t('endedTransferred', 'transferred')
          : t('endedTransferredTo', 'transferred to {{place}}', {
              place: e.to,
              interpolation: { escapeValue: false },
            }),
    })[e.reason];
  const endedItem = (e: Ending) => (
    <div
      key={e.encounterUuid}
      className="lcg-box lcg-ended"
      data-labour-care-header-item="ended"
      data-value={e.reason}
      data-time={localMinute(e.time)}
      {...(e.voided ? { 'data-voided': 'true' } : {})}
      onClick={(event) => {
        const correction: Correction | undefined = e.voided
          ? undefined
          : { uuids: e.obsUuids, what: t('theEnding', 'the ending of the record') };
        setPinned(
          pinFor(event.currentTarget, `end-${e.encounterUuid}`, e.recorder, e.savedAt, correction),
        );
      }}
    >
      {t('recordEnded', 'Record ended: {{how}}, {{when}}.', {
        how: words(e),
        when: dayAndClock(e.time, i18n.language),
        interpolation: { escapeValue: false },
      })}{' '}
      {t('recordedBy', 'Recorded by {{who}} at {{time}}.', {
        who: initials(e.recorder),
        time: clock(e.savedAt),
      })}
    </div>
  );

  const alertText = (a: (typeof model.alerts)[number]) =>
    a.key === 'secondStage'
      ? t(
          'secondStageAlertItem',
          'Second stage: birth not completed in time, from pushing at {{began}} (alert raised at {{time}})',
          {
            began: clock(record.pushingBeganAt ?? a.time),
            time: clock(a.time),
          },
        )
      : t('alertItem', '{{row}} {{value}} at {{time}} (alert: {{alert}})', {
          row: rowName(a.key),
          value: String(a.value),
          time: clock(a.time),
          alert: a.printed ?? '',
          interpolation: { escapeValue: false },
        });

  let section: string | undefined;
  const table = (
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
              <th
                key={column.start}
                scope="col"
                data-labour-care-column={localMinute(column.start)}
                data-stage={column.stage}
              >
                {localMinute(column.start).slice(11)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((row) => {
            const line = lineFor(row.key);
            const heading = line.section !== section;
            section = line.section;
            const [sectionId, sectionEnglish] = SECTION_NAMES[line.section];
            const cells = new Map(row.cells.map((c) => [c.column, c.values]));
            return (
              <React.Fragment key={row.key}>
                {heading && (
                  <tr className="lcg-section" data-labour-care-section={line.section}>
                    <th colSpan={grid.columns.length + 2}>{t(sectionId, sectionEnglish)}</th>
                  </tr>
                )}
                <tr data-labour-care-row={line.row} data-key={row.key}>
                  <th scope="row">{rowName(row.key)}</th>
                  <td className="lcg-alert-column" data-labour-care-alert-column="">
                    {line.printed}
                  </td>
                  {grid.columns.map((column) => {
                    const values = cells.get(column.start) ?? [];
                    return (
                      <td
                        key={column.start}
                        className={values.some((v) => v.alert) ? 'lcg-cell-alert' : undefined}
                        data-labour-care-cell=""
                        data-row={line.row}
                        data-column={localMinute(column.start)}
                      >
                        {values.map((value) => {
                          const saved = byUuid.get(value.uuid);
                          const id = `value-${value.uuid}`;
                          const correction: Correction | undefined =
                            earlier || value.voided
                              ? undefined
                              : {
                                  uuids: [value.uuid],
                                  what: `${rowName(row.key)} ${String(value.value)}`,
                                };
                          const recorder = saved?.recorder ?? '';
                          return (
                            <span key={value.uuid} className="lcg-valuewrap">
                              <span
                                className="lcg-value"
                                data-labour-care-value={String(value.value)}
                                {...(value.unknown === true
                                  ? { 'data-unknown': 'true', 'data-value': String(value.value) }
                                  : {})}
                                data-obs={value.uuid}
                                data-alert={value.alert ? 'true' : 'false'}
                                data-voided={value.voided ? 'true' : 'false'}
                                data-time={localMinute(value.time)}
                                onMouseEnter={(event) => {
                                  setHover(
                                    pinFor(event.currentTarget, id, recorder, value.time, correction),
                                  );
                                }}
                                onMouseLeave={() => {
                                  setHover(undefined);
                                }}
                                onClick={(event) => {
                                  setPinned(
                                    pinFor(event.currentTarget, id, recorder, value.time, correction),
                                  );
                                }}
                              >
                                {String(value.value)}
                              </span>
                              {value.unknown === true && (
                                <span className="lcg-quiet lcg-unknown-note" data-labour-care-unknown-note="">
                                  {t(
                                    'notOneOfValues',
                                    'not one of the values of this row; not checked against the Guide’s alert',
                                  )}
                                </span>
                              )}
                            </span>
                          );
                        })}
                        {model.due.get(row.key) === column.start && (
                          <span className="lcg-due" data-labour-care-due="">
                            {t('due', 'due')}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </React.Fragment>
            );
          })}
          {!earlier && (
            <>
              <tr className="lcg-section">
                <th colSpan={grid.columns.length + 2}>{t('sectionPlan', 'Assessment and plan')}</th>
              </tr>
              <tr data-labour-care-row="plan">
                <th scope="row">{t('rowPlan', 'Assessment and plan')}</th>
                <td className="lcg-alert-column" />
                {grid.columns.map((column) => (
                  <td key={column.start} data-column={localMinute(column.start)}>
                    {record.plans
                      .filter((p) => columnFor(grid.columns, p.time)?.start === column.start)
                      .map((p) => (
                        <div key={p.encounterUuid}>
                          <button
                            type="button"
                            data-labour-care-plan-mark=""
                            aria-label={t('openPlan', 'Show the assessment and plan')}
                            onClick={() => {
                              setOpenPlan(openPlan === p.encounterUuid ? undefined : p.encounterUuid);
                            }}
                          >
                            ●
                          </button>
                          {openPlan === p.encounterUuid && (
                            <div className="lcg-plan-text" data-labour-care-plan-text="">
                              {p.assessment !== '' && <p>{p.assessment}</p>}
                              {p.plan !== '' && <p>{p.plan}</p>}
                            </div>
                          )}
                        </div>
                      ))}
                  </td>
                ))}
              </tr>
              <tr className="lcg-section">
                <th colSpan={grid.columns.length + 2}>{t('sectionInitials', 'Recorded by')}</th>
              </tr>
              <tr data-labour-care-row="initials">
                <th scope="row">{t('rowInitials', 'Initials')}</th>
                <td className="lcg-alert-column" />
                {grid.columns.map((column) => (
                  <td
                    key={column.start}
                    data-labour-care-initials=""
                    data-column={localMinute(column.start)}
                  >
                    {(model.recorders.get(column.start) ?? []).map(initials).join(', ')}
                  </td>
                ))}
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  );

  const detail = shown !== undefined && (
    <span
      className="lcg-detail"
      data-labour-care-value-detail=""
      style={{ left: shown.left, top: shown.top }}
    >
      {shown.time !== undefined && clock(shown.time)}
      {shown.recorder !== '' && ` · ${initials(shown.recorder)}`}
      {pinned?.correction !== undefined && (
        <button
          type="button"
          data-labour-care-entered-in-error=""
          onClick={() => {
            const correction = pinned.correction;
            setPinned(undefined);
            setHover(undefined);
            if (correction !== undefined) onCorrect?.(correction);
          }}
        >
          {t('enteredInError', 'Entered in error')}
        </button>
      )}
    </span>
  );

  if (earlier) {
    return (
      <>
        {table}
        {detail}
      </>
    );
  }

  const planNote =
    model.plan === undefined ? null : model.plan.state === 'none' ? (
      <p className="lcg-quiet" data-labour-care-plan-state="none">
        {t('noPlanSince', 'No assessment and plan has been recorded since {{time}}.', {
          time: clock(model.plan.since),
        })}
      </p>
    ) : (
      <p className="lcg-quiet" data-labour-care-plan-state="recorded">
        {t('planRecorded', 'An assessment and plan has been recorded.')}
      </p>
    );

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

      {record.endings.map(endedItem)}

      {model.alerts.length > 0 && (
        <div className="lcg-alerts" role="alert" data-labour-care-alerts="">
          <h3>
            {model.alerts.length === 1
              ? t('oneAlert', "1 observation meets the Guide's alert criteria")
              : t('manyAlerts', "{{count}} observations meet the Guide's alert criteria", {
                  count: model.alerts.length,
                })}
          </h3>
          <ul>
            {model.alerts.map((alert) => (
              <li
                key={alert.id}
                data-labour-care-alert-item=""
                data-row={alert.row}
                data-key={alert.key}
                data-value={alert.value === undefined ? undefined : String(alert.value)}
                data-time={localMinute(alert.time)}
              >
                {alertText(alert)}
              </li>
            ))}
          </ul>
          <p data-labour-care-instruction="">{t('guideInstruction', GUIDE_INSTRUCTION)}.</p>
          {planNote}
        </div>
      )}

      {!closed && (
        <div className="lcg-actions">
          <button
            type="button"
            className="cds--btn cds--btn--primary"
            data-labour-care-record=""
            onClick={onRecord}
          >
            {t('recordObservations', 'Record observations')}
          </button>{' '}
          <button
            type="button"
            className="cds--btn cds--btn--secondary"
            data-labour-care-plan=""
            onClick={onPlan}
          >
            {t('assessmentAndPlan', 'Assessment and plan')}
          </button>{' '}
          {record.pushingBeganAt === undefined && (
            <>
              <button
                type="button"
                className="cds--btn cds--btn--secondary"
                data-labour-care-pushing=""
                onClick={onPushing}
              >
                {t('pushingBegan', 'Pushing began')}
              </button>{' '}
            </>
          )}
          <button
            type="button"
            className="cds--btn cds--btn--tertiary"
            data-labour-care-end=""
            onClick={onEnd}
          >
            {t('endRecord', 'End the record')}
          </button>
        </div>
      )}

      {table}
      {detail}
      <p className="lcg-quiet" style={{ marginTop: '0.75rem' }}>
        {t('legend', 'Red, circled: meets the Guide\'s "Alert" column.')}
      </p>
    </>
  );
}
