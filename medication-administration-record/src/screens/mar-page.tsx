// The Medication administration page in the patient chart's main area. This file decides which state
// is shown; the rules are the pure functions of src/clinical/ and every read is the data folder's.
import React, { useCallback, useEffect, useState } from 'react';
import { launchWorkspace2, useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { marDay, type DoseCell, type MarRow } from '../clinical/doses.ts';
import { canRecord } from '../clinical/recording.ts';
import { addDays } from '../clinical/time.ts';
import type { DoseRecord } from '../clinical/types.ts';
import { readChoices, readOrders, readRecords, type Choice } from '../data/mar.ts';
import { missingSettings, type Settings } from '../settings.ts';
import { DOSE_WORKSPACE, longDay, nowOnTheClock, SAVED_EVENT, shortMoment } from './format.ts';
import { styles } from './styles.ts';
import type { Order } from '../clinical/types.ts';

type Shown = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; orders: Order[]; records: DoseRecord[]; reasons: Choice[] };

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

export function MarPage({ patientUuid }: { patientUuid: string }) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const missing = missingSettings(settings);
  const settingsReady = missing.length === 0;
  const [shown, setShown] = useState<Shown>({ state: 'loading' });
  const [now, setNow] = useState(nowOnTheClock());
  const [chosenDay, setChosenDay] = useState<string | null>(null);

  const read = useCallback(async () => {
    try {
      const [orders, records, reasons] = await Promise.all([
        readOrders(patientUuid, settings),
        readRecords(patientUuid, settings),
        readChoices([...new Set([...settings.notGivenReasons, ...settings.heldReasons])]),
      ]);
      setShown({ state: 'ready', orders, records, reasons });
    } catch {
      setShown({ state: 'failed' });
    }
  }, [patientUuid, settings]);

  useEffect(() => {
    if (settingsReady) void read();
  }, [settingsReady, read, chosenDay]);

  useEffect(() => {
    if (!settingsReady) return undefined;
    const onSaved = (event: Event) => {
      const who = (event as CustomEvent<{ patientUuid?: string }>).detail?.patientUuid;
      if (who === patientUuid) void read();
    };
    window.addEventListener(SAVED_EVENT, onSaved);
    return () => {
      window.removeEventListener(SAVED_EVENT, onSaved);
    };
  }, [settingsReady, patientUuid, read]);

  // Rule 9: the states are worked out again every minute from the clock, without reading the backend.
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(nowOnTheClock());
    }, 60000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const today = now.slice(0, 10);
  const day = chosenDay ?? today;
  const state = !settingsReady ? 'settings-missing' : shown.state;

  return (
    <div className="mar" data-mar="" data-state={state}>
      <style>{styles}</style>
      {state === 'settings-missing' && (
        <>
          <h2>{t('medicationAdministration', 'Medication administration')}</h2>
          <div className="mar-box" data-mar-settings-missing="">
            <p>{t('settingsMissing', 'Medication administration is not set up on this site, so nothing is read. These settings have no value:')}</p>
            <ul>
              {missing.map((name) => (
                <li key={name} data-mar-missing-setting={name}>
                  <code>{name}</code>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      {state === 'loading' && <p>{t('loading', 'Reading the medication orders and doses')}</p>}
      {state === 'failed' && (
        <>
          <h2>{t('medicationAdministration', 'Medication administration')}</h2>
          <p className="mar-red" data-mar-read-failed="">
            {t('readFailed', 'The medication administration record could not be read. Nothing is shown.')}
          </p>
        </>
      )}
      {shown.state === 'ready' && settingsReady && (
        <Ready
          patientUuid={patientUuid}
          orders={shown.orders}
          records={shown.records}
          reasons={shown.reasons}
          day={day}
          today={today}
          now={now}
          setDay={setChosenDay}
        />
      )}
    </div>
  );
}

function Ready({
  patientUuid,
  orders,
  records,
  reasons,
  day,
  today,
  now,
  setDay,
}: {
  patientUuid: string;
  orders: Order[];
  records: DoseRecord[];
  reasons: Choice[];
  day: string;
  today: string;
  now: string;
  setDay: (day: string) => void;
}) {
  const { t } = useTranslation();
  const isToday = day === today;
  const { rows, counts } = marDay({ orders, records, day, now });
  const reasonName = (id: string | null): string => (id === null ? '' : (reasons.find((r) => r.uuid === id)?.name ?? ''));

  const settings = useConfig() as Settings;
  const listOf = (ids: string[]): Choice[] => ids.flatMap((id) => reasons.filter((r) => r.uuid === id).slice(0, 1));
  const launch = (order: Order, due: string | null) => {
    void launchWorkspace2(DOSE_WORKSPACE, {
      orderId: order.id,
      due,
      patientUuid,
      order,
      notGivenReasons: listOf(settings.notGivenReasons),
      heldReasons: listOf(settings.heldReasons),
    });
  };

  const details = (r: DoseRecord): string => {
    const parts = [
      r.status === 'given'
        ? t('detailGiven', 'Given at {{time}}', { time: r.at.slice(11, 16) })
        : r.status === 'notGiven'
          ? t('detailNotGiven', 'Not given, recorded at {{time}}', { time: r.at.slice(11, 16) })
          : t('detailHeld', 'Held, recorded at {{time}}', { time: r.at.slice(11, 16) }),
      r.by === null ? '' : t('detailBy', 'by {{name}}', { name: r.by }),
    ].filter((p) => p !== '');
    const text = [parts.join(' ')];
    if (r.reason !== null) text.push(t('detailReason', 'Reason: {{reason}}', { reason: reasonName(r.reason) }));
    if (r.note !== null) text.push(t('detailNote', 'Note: {{note}}', { note: r.note }));
    return text.join('. ');
  };

  const doseText = (d: DoseCell): string => {
    const due = d.due.slice(11, 16);
    switch (d.state) {
      case 'upcoming':
        return `\u25cb ${due}`;
      case 'due':
        return `${t('stateDue', 'Due')} ${due}`;
      case 'missed':
        return `${t('stateMissed', 'Missed')} ${due}`;
      case 'givenOnTime':
        return `\u2713 ${d.record?.at.slice(11, 16) ?? ''}`;
      case 'givenLate':
        return `\u2713 ${t('stateLate', 'Late')} ${d.record?.at.slice(11, 16) ?? ''}`;
      case 'notGiven':
        return `\u2715 ${t('stateNotGiven', 'Not given')}`;
      case 'held':
        return t('stateHeld', 'Held');
    }
  };

  const renderDose = (row: MarRow, d: DoseCell) => {
    const attrs = {
      'data-mar-dose': '',
      'data-due': d.due,
      'data-dose-state': d.state,
      'data-at': d.record?.at ?? '',
      'data-records': d.records,
      'data-reason': d.record?.reason ?? '',
      className: 'mar-dose',
    };
    const extra = d.records > 1 ? <span className="mar-records">{t('records', '{{n}} records', { n: d.records })}</span> : null;
    if (canRecord({ order: row.order, due: d.due, records, day, now })) {
      return (
        <button
          type="button"
          key={d.due}
          {...attrs}
          onClick={() => {
            launch(row.order, d.due);
          }}
        >
          {doseText(d)}
        </button>
      );
    }
    return (
      <div key={d.due} {...attrs} tabIndex={d.record === null ? undefined : 0} title={d.record === null ? undefined : details(d.record)}>
        {doseText(d)}
        {extra}
      </div>
    );
  };

  const orderCell = (row: MarRow) => {
    const o = row.order;
    const dose = [o.dose === null ? null : `${String(o.dose)}${o.doseUnit === null ? '' : ` ${o.doseUnit}`}`, o.route, o.frequency].filter((x): x is string => x !== null && x !== '');
    return (
      <th scope="row" className="mar-order">
        <strong>{o.name}</strong>
        {dose.length > 0 && <div>{dose.join(' \u00b7 ')}</div>}
        {row.kind === 'asNeeded' && (
          <div>
            {o.asNeededCondition === null || o.asNeededCondition === ''
              ? t('asNeeded', 'As needed')
              : t('asNeededFor', 'As needed: {{condition}}', { condition: o.asNeededCondition })}
          </div>
        )}
        {row.kind === 'noSetTimes' && (
          <div>
            {t('noSetTimes', 'No set times')}
            {o.instructions !== null && o.instructions !== '' && <div>{o.instructions}</div>}
          </div>
        )}
        <div className="mar-quiet">
          {t('started', 'Started {{when}}', { when: shortMoment(o.start) })}
          {o.end !== null &&
            ` \u00b7 ${o.stopped === true ? t('stopped', 'Stopped {{when}}', { when: shortMoment(o.end) }) : t('until', 'Until {{when}}', { when: shortMoment(o.end) })}`}
        </div>
      </th>
    );
  };

  const summaryItem = (key: keyof typeof counts, label: string, tone?: 'red' | 'blue') => (
    <span key={key} className={counts[key] > 0 && tone ? `mar-${tone}` : undefined}>
      {label} {counts[key]}
    </span>
  );

  return (
    <>
      <div className="mar-head">
        <h2>{t('medicationAdministration', 'Medication administration')}</h2>
        <button type="button" data-mar-previous="" onClick={() => { setDay(addDays(day, -1)); }}>
          {'\u2039 '}{t('previousDay', 'Previous day')}
        </button>
        <strong data-mar-day="" data-day={day} data-today={isToday ? 'true' : 'false'}>
          {longDay(day)}
          {isToday && <span className="mar-blue"> {t('today', 'Today')}</span>}
        </strong>
        {!isToday && (
          <button type="button" data-mar-next="" onClick={() => { setDay(addDays(day, 1) >= today ? today : addDays(day, 1)); }}>
            {t('nextDay', 'Next day')}{' \u203a'}
          </button>
        )}
      </div>
      {rows.length === 0 ? (
        <p data-mar-empty="">{t('noOrders', 'No inpatient medication orders on {{day}}.', { day: longDay(day) })}</p>
      ) : (
        <>
          <div
            className="mar-summary"
            data-mar-summary=""
            data-missed={counts.missed}
            data-due={counts.due}
            data-upcoming={counts.upcoming}
            data-given-on-time={counts.givenOnTime}
            data-given-late={counts.givenLate}
            data-not-given={counts.notGiven}
            data-held={counts.held}
            data-other-given={counts.otherGiven}
          >
            {summaryItem('missed', t('sumMissed', 'Missed'), 'red')}
            {' \u00b7 '}
            {summaryItem('due', t('sumDue', 'Due now'), 'blue')}
            {' \u00b7 '}
            {summaryItem('givenLate', t('sumGivenLate', 'Given late'))}
            {' \u00b7 '}
            {summaryItem('notGiven', t('sumNotGiven', 'Not given'))}
            {' \u00b7 '}
            {summaryItem('held', t('sumHeld', 'Held'))}
            {' \u00b7 '}
            {summaryItem('givenOnTime', t('sumGivenOnTime', 'Given on time'))}
            {' \u00b7 '}
            {summaryItem('upcoming', t('sumUpcoming', 'Not yet due'))}
            {' \u00b7 '}
            {summaryItem('otherGiven', t('sumOther', 'Other doses given'))}
          </div>
          <div className="mar-scroll">
            <table className="mar-grid" data-mar-grid="">
              <thead>
                <tr>
                  <th className="mar-order">{t('order', 'Order')}</th>
                  {HOURS.map((h) => (
                    <th key={h} data-now={isToday && now.slice(11, 13) === h ? 'true' : 'false'}>
                      {h}
                    </th>
                  ))}
                  <th aria-label={t('actions', 'Actions')} />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.order.id}
                    data-mar-order=""
                    data-order={row.order.id}
                    data-kind={row.kind}
                    data-window={row.window ?? ''}
                    data-start={row.order.start}
                    data-end={row.order.end ?? ''}
                  >
                    {orderCell(row)}
                    {HOURS.map((h) => (
                      <td key={h} data-hour={h} data-now={isToday && now.slice(11, 13) === h ? 'true' : 'false'}>
                        {row.doses.filter((d) => d.due.slice(11, 13) === h).map((d) => renderDose(row, d))}
                        {row.others
                          .filter((r) => r.at.slice(11, 13) === h)
                          .map((r) => (
                            <span
                              key={r.id}
                              className="mar-other"
                              data-mar-other=""
                              data-at={r.at}
                              data-status={r.status ?? ''}
                              tabIndex={0}
                              title={details(r)}
                            >
                              {r.status === 'given' ? '\u2713' : r.status === 'notGiven' ? '\u2715' : t('stateHeld', 'Held')} {r.at.slice(11, 16)}
                            </span>
                          ))}
                      </td>
                    ))}
                    <td>
                      {(row.kind === 'asNeeded' || row.kind === 'noSetTimes') && canRecord({ order: row.order, due: null, records, day, now }) && (
                        <button
                          type="button"
                          className="cds--btn cds--btn--tertiary cds--btn--sm"
                          data-mar-record-new=""
                          onClick={() => {
                            launch(row.order, null);
                          }}
                        >
                          {t('recordADose', 'Record a dose')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mar-key">
            <span>{t('key', 'Key:')}</span>
            <span>{'\u25cb'} {t('keyUpcoming', 'not yet due')}</span>
            <span className="mar-blue">{t('stateDue', 'Due')}: {t('keyDue', 'due now')}</span>
            <span className="mar-red">{t('stateMissed', 'Missed')}: {t('keyMissed', 'missed')}</span>
            <span>{'\u2713'} {t('keyGiven', 'given')}</span>
            <span>{'\u2713'} {t('stateLate', 'Late')}: {t('keyGivenLate', 'given late')}</span>
            <span>{'\u2715'} {t('stateNotGiven', 'Not given')}: {t('keyNotGiven', 'not given')}</span>
            <span>{t('stateHeld', 'Held')}: {t('keyHeld', 'held')}</span>
          </div>
          <p className="mar-quiet">
            {t(
              'windowsNote',
              "Due times follow the ward's standard times for each frequency; a dose counts as on time within 2 hours of its due time for once a day, 1 hour for two to six times a day, 30 minutes for more often.",
            )}
          </p>
        </>
      )}
    </>
  );
}
