// The HIV testing page in the patient chart's main area. The chart hands it the patient. This file
// decides which state is shown; the rules are the pure functions of src/clinical/ and every read
// and save is the data folder's.
import React, { useCallback, useEffect, useState } from 'react';
import { launchWorkspace2, useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { lastNotLinked, testingStatus, type TestingStatus } from '../clinical/status.ts';
import { readTesting, type TestingData, type TestRow } from '../data/hts.ts';
import { missingSettings, type Settings } from '../settings.ts';
import { RECORD_LINKAGE_WORKSPACE, RECORD_TEST_WORKSPACE, SAVED_EVENT, shortDay, shortMoment, todayOnTheCalendar } from './format.ts';
import { styles } from './styles.ts';

type Shown = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; data: TestingData };

export function HivTesting({ patientUuid }: { patientUuid: string }) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const missing = missingSettings(settings);
  const settingsReady = missing.length === 0;
  const [shown, setShown] = useState<Shown>({ state: 'loading' });

  const read = useCallback(async () => {
    try {
      setShown({ state: 'ready', data: await readTesting(patientUuid, settings) });
    } catch {
      setShown({ state: 'failed' });
    }
  }, [patientUuid, settings]);

  useEffect(() => {
    if (settingsReady) void read();
  }, [settingsReady, read]);

  // A save made in the side panel: read everything again.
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

  const state = !settingsReady ? 'settings-missing' : shown.state;

  return (
    <div className="hts" data-hts="" data-state={state}>
      <style>{styles}</style>

      {state === 'settings-missing' && (
        <>
          <h2>{t('hivTesting', 'HIV testing')}</h2>
          <div className="hts-box" data-hts-settings-missing="">
            <p>
              {t('settingsMissing', 'HIV testing is not set up on this site, so nothing is read. These settings have no value:')}
            </p>
            <ul>
              {missing.map((name) => (
                <li key={name} data-hts-missing-setting={name}>
                  <code>{name}</code>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {state === 'loading' && <p>{t('loading', 'Reading the HIV tests')}</p>}

      {state === 'failed' && (
        <>
          <h2>{t('hivTesting', 'HIV testing')}</h2>
          <p className="hts-red" data-hts-read-failed="">
            {t('readFailed', 'The HIV tests could not be read. Nothing is shown.')}
          </p>
        </>
      )}

      {shown.state === 'ready' && settingsReady && <Ready patientUuid={patientUuid} data={shown.data} settings={settings} />}
    </div>
  );
}

function Ready({ patientUuid, data, settings }: { patientUuid: string; data: TestingData; settings: Settings }) {
  const { t } = useTranslation();
  const today = todayOnTheCalendar();
  const status = testingStatus({
    tests: data.tests,
    enrolments: data.enrolments,
    today,
    retestIntervalMonths: settings.retestIntervalMonths,
    inconclusiveRetestDays: settings.inconclusiveRetestDays,
  });
  const active = data.enrolments.filter((e) => e.dateCompleted === null).sort((a, b) => a.dateEnrolled.localeCompare(b.dateEnrolled))[0];
  const positiveTest = status.status === 'positiveNotLinked' ? data.tests.find((x) => x.id === status.positiveTestId) : undefined;
  const hivCareHref =
    settings.hivCarePagePath === ''
      ? undefined
      : `${(window as unknown as { getOpenmrsSpaBase?: () => string }).getOpenmrsSpaBase?.() ?? '/openmrs/spa/'}patient/${patientUuid}/chart/${settings.hivCarePagePath.replace(/^\/+/, '')}`;
  const conflicting = 'conflicting' in status ? status.conflicting : null;

  return (
    <>
      <div className="hts-head">
        <h2>{t('hivTesting', 'HIV testing')}</h2>
        <button
          type="button"
          className={`cds--btn ${status.status === 'positiveNotLinked' ? 'cds--btn--tertiary' : 'cds--btn--primary'}`}
          data-hts-record=""
          onClick={() => {
            void launchWorkspace2(RECORD_TEST_WORKSPACE, { patientUuid });
          }}
        >
          {t('recordTest', 'Record a test')}
        </button>
        {status.status === 'positiveNotLinked' && positiveTest !== undefined && (
          <button
            type="button"
            className="cds--btn cds--btn--primary"
            data-hts-record-linkage=""
            onClick={() => {
              void launchWorkspace2(RECORD_LINKAGE_WORKSPACE, {
                patientUuid,
                encounterUuid: positiveTest.id,
                datetime: positiveTest.datetime,
                testingPointName: positiveTest.testingPointName,
              });
            }}
          >
            {t('recordLinkage', 'Record linkage')}
          </button>
        )}
      </div>

      <StatusLine status={status} data={data} />

      {active !== undefined && (
        <p data-hts-enrolment="" data-enrolled={active.dateEnrolled}>
          {t('enrolledSince', 'Enrolled in {{programme}} since {{date}}', {
            programme: active.programName,
            date: shortDay(active.dateEnrolled),
            interpolation: { escapeValue: false },
          })}
          {hivCareHref !== undefined && (
            <>
              {' '}
              <a href={hivCareHref} data-hts-hiv-care-link="">
                {t('openHivCare', 'Open HIV care')}
              </a>
            </>
          )}
        </p>
      )}

      {conflicting !== null && 'positiveDate' in status && (
        <div
          className="hts-status"
          data-tone="amber"
          data-hts-notice="conflicting"
          data-positive-date={status.positiveDate}
          data-later-date={conflicting.laterDate}
        >
          {t(
            'conflicting',
            'Positive on {{positive}}, then {{later}} on {{laterDate}}. The positive result stands on this page; a clinician should review.',
            {
              positive: shortDay(status.positiveDate),
              later: conflicting.laterFinal === 'negative' ? t('negativeLower', 'negative') : t('inconclusiveLower', 'inconclusive'),
              laterDate: shortDay(conflicting.laterDate),
            },
          )}
        </div>
      )}

      <h3>{t('tests', 'Tests')}</h3>
      {data.tests.length === 0 ? (
        <p className="hts-empty" data-hts-tests-empty="">
          {t('noTests', 'No HIV test has been recorded for this client.')}
        </p>
      ) : (
        <table className="hts-table" data-hts-tests="">
          <thead>
            <tr>
              <th>{t('colDate', 'Date')}</th>
              <th>{t('colTestingPoint', 'Testing point')}</th>
              <th>{t('colScreening', 'Screening')}</th>
              <th>{t('colConfirmatory', 'Confirmatory')}</th>
              <th>{t('colFinal', 'Final result')}</th>
              <th>{t('colResultGiven', 'Result given')}</th>
              <th>{t('colLinked', 'Linked to care')}</th>
            </tr>
          </thead>
          <tbody>
            {data.tests.map((row) => (
              <TestLine key={row.id} row={row} />
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function StatusLine({ status, data }: { status: TestingStatus; data: TestingData }) {
  const { t } = useTranslation();
  switch (status.status) {
    case 'neverTested':
      return (
        <div className="hts-status" data-tone="blue" data-hts-status="" data-status="neverTested">
          {t('neverTested', 'No HIV test recorded.')}
        </div>
      );
    case 'negative':
    case 'inconclusive': {
      const common = {
        'data-hts-status': '',
        'data-status': status.status,
        'data-test-date': status.testDate,
        'data-retest-from': status.retestFrom,
        'data-retest-due': String(status.retestDue),
      };
      return (
        <div className="hts-status" data-tone={status.status === 'negative' ? 'blue' : 'amber'} {...common}>
          {status.status === 'negative'
            ? t('lastNegative', 'Last test negative {{date}}.', { date: shortDay(status.testDate) })
            : t('lastInconclusive', 'Last test inconclusive {{date}}.', { date: shortDay(status.testDate) })}{' '}
          {status.status === 'negative'
            ? status.retestDue
              ? t('negativeRetestDue', 'Retest due since {{date}} if the client remains at risk.', { date: shortDay(status.retestFrom) })
              : t('negativeRetestFrom', 'Retest suggested from {{date}} if the client remains at risk.', { date: shortDay(status.retestFrom) })
            : status.retestDue
              ? t('inconclusiveRetestDue', 'Retest due since {{date}}.', { date: shortDay(status.retestFrom) })
              : t('inconclusiveRetestFrom', 'Retest from {{date}}.', { date: shortDay(status.retestFrom) })}
        </div>
      );
    }
    case 'positiveNotLinked': {
      const last = lastNotLinked(data.tests);
      const reasonName =
        last?.reason == null ? '' : (data.tests.find((x) => x.id === last.testId)?.linkageNames[last.reason] ?? '');
      return (
        <div
          className="hts-status"
          data-tone="red"
          data-hts-status=""
          data-status="positiveNotLinked"
          data-test-date={status.positiveDate}
          data-reason-not-linked={status.reasonNotLinked ?? ''}
        >
          <span className="hts-red">{t('hivPositive', 'HIV positive')}</span>{' '}
          {t('onDate', 'on {{date}}.', { date: shortDay(status.positiveDate) })}{' '}
          <strong>{t('notYetLinked', 'Not yet linked to HIV care.')}</strong>
          {last !== undefined && (
            <>
              {' '}
              {reasonName === ''
                ? t('lastNotLinked', 'Last recorded: not linked ({{date}}).', { date: shortDay(localDate(last.recordedAt)) })
                : t('lastNotLinkedReason', 'Last recorded: not linked, reason "{{reason}}" ({{date}}).', {
                    reason: reasonName,
                    date: shortDay(localDate(last.recordedAt)),
                    interpolation: { escapeValue: false },
                  })}
            </>
          )}
        </div>
      );
    }
    case 'positiveLinked':
      return (
        <div
          className="hts-status"
          data-tone="green"
          data-hts-status=""
          data-status="positiveLinked"
          data-test-date={status.positiveDate}
          data-linked-on={status.linkedOn}
          data-linked-by={status.linkedBy}
        >
          <span className="hts-green">{t('positiveOn', 'Positive on {{date}}.', { date: shortDay(status.positiveDate) })}</span>{' '}
          {status.linkedBy === 'recorded'
            ? t('linkedOn', 'Linked to HIV care on {{date}}.', { date: shortDay(status.linkedOn) })
            : t('enrolledOn', 'Enrolled in HIV care on {{date}}.', { date: shortDay(status.linkedOn) })}
        </div>
      );
  }
}

/** A recorded moment as a day on the browser's calendar. */
function localDate(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function TestLine({ row }: { row: TestRow }) {
  const { t } = useTranslation();
  const rapid = (value: TestRow['screening'], name: string) =>
    value === 'reactive' ? t('reactive', 'Reactive') : value === 'nonReactive' ? t('nonReactive', 'Non-reactive') : name;
  const finals = {
    positive: t('positive', 'Positive'),
    negative: t('negative', 'Negative'),
    inconclusive: t('inconclusive', 'Inconclusive'),
  };
  const linkage =
    row.final !== 'positive'
      ? '—'
      : row.linked === 'yes'
        ? t('linkedYes', 'Yes, {{date}}', { date: shortDay(row.linkageDate === '' ? row.datetime.slice(0, 10) : row.linkageDate) })
        : row.linked === 'no'
          ? row.reasonNotLinkedName === ''
            ? t('linkedNo', 'No')
            : t('linkedNoReason', 'No: {{reason}}', { reason: row.reasonNotLinkedName, interpolation: { escapeValue: false } })
          : t('linkedNotKnown', 'Not yet known');
  return (
    <tr
      data-hts-test=""
      data-datetime={row.datetime}
      data-testing-point={row.testingPoint}
      data-screening={row.screening}
      data-confirmatory={row.confirmatory}
      data-final={row.final}
      data-result-given={row.resultGiven}
      data-linked={row.linked}
      data-linkage-date={row.linkageDate}
    >
      <td>{shortMoment(row.datetime)}</td>
      <td>{row.testingPointName}</td>
      <td>{rapid(row.screening, row.screeningName)}</td>
      <td>{row.confirmatory === '' ? <span className="hts-empty">{t('notDone', 'Not done')}</span> : rapid(row.confirmatory, row.confirmatoryName)}</td>
      <td className={row.final === 'positive' ? 'hts-red' : undefined}>{finals[row.final]}</td>
      <td>{row.resultGiven === 'yes' ? t('yes', 'Yes') : row.resultGiven === 'no' ? t('no', 'No') : '—'}</td>
      <td>{linkage}</td>
    </tr>
  );
}
