// The HIV care page in the patient chart's main area. The chart hands it the patient. This file
// decides which state is shown; the rules are the pure functions of src/clinical/ (put together in
// model.ts) and every read and save is the data folder's.
import React, { useCallback, useEffect, useState } from 'react';
import { launchWorkspace2, useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { VL_THRESHOLD_NOTE, SUPPRESSION_THRESHOLD, type Reading } from '../clinical/viral-load.ts';
import { readPanel, type PanelData, type RawViralLoad } from '../data/hiv-care.ts';
import { missingSettings, type Settings } from '../settings.ts';
import { shortDay, spaced, todayOnTheCalendar } from './format.ts';
import { buildModel, type PanelModel } from './model.ts';
import { styles } from './styles.ts';
import { SAVED_EVENT } from './workspaces.tsx';

type Shown = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; data: PanelData };

/** The window of the chart's side panel and its two workspaces (routes.json). */
export const ENROL_WORKSPACE = 'hiv-care-panel-enrol';
export const DISCONTINUE_WORKSPACE = 'hiv-care-panel-discontinue';

export function HivCare({ patientUuid }: { patientUuid: string }) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const missing = missingSettings(settings);
  const settingsReady = missing.length === 0;
  const [shown, setShown] = useState<Shown>({ state: 'loading' });
  const today = todayOnTheCalendar();

  const read = useCallback(async () => {
    try {
      setShown({ state: 'ready', data: await readPanel(patientUuid, settings, todayOnTheCalendar()) });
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
  const data = shown.state === 'ready' ? shown.data : undefined;
  const model = data === undefined ? undefined : buildModel(data, settings, today);

  return (
    <div className="hcp" data-hiv-care="" data-state={state} data-enrolment={model?.state}>
      <style>{styles}</style>

      {state === 'settings-missing' && (
        <>
          <h2>{t('hivCare', 'HIV care')}</h2>
          <div className="hcp-box" data-hiv-care-settings-missing="">
            <p>
              {t(
                'settingsMissing',
                'HIV care is not set up on this site, so nothing is read. These settings have no value:',
              )}
            </p>
            <ul>
              {missing.map((name) => (
                <li key={name} data-hiv-care-missing-setting={name}>
                  <code>{name}</code>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {state === 'loading' && <p>{t('loading', 'Reading the HIV care record')}</p>}

      {state === 'failed' && (
        <>
          <h2>{t('hivCare', 'HIV care')}</h2>
          <p className="hcp-red">{t('readFailed', 'The HIV care record could not be read. Nothing is shown.')}</p>
        </>
      )}

      {model !== undefined && data !== undefined && (
        <Ready patientUuid={patientUuid} data={data} model={model} />
      )}
    </div>
  );
}

function reasonText(t: ReturnType<typeof useTranslation>['t'], reading: Reading) {
  switch (reading) {
    case 'undetectable':
      return t('readingUndetectable', 'Undetectable');
    case 'suppressed':
      return t('readingSuppressed', 'Suppressed');
    case 'notSuppressed':
      return t('readingNotSuppressed', 'Not suppressed');
    default:
      return '';
  }
}

function Ready({ patientUuid, data, model }: { patientUuid: string; data: PanelData; model: PanelModel }) {
  const { t } = useTranslation();
  const noResult = t('noResult', 'No result yet');
  const vlText = (r: RawViralLoad) =>
    typeof r.value === 'number' ? `${spaced(r.value)} ${r.units ?? ''}`.trim() : r.value.display;
  const vlValue = (r: RawViralLoad) => String(typeof r.value === 'number' ? r.value : r.value.display);
  const latest = model.latestVl;
  const read = model.latestRead;

  const empty = (label: string, name: string, text: string, extra?: Record<string, string>) => (
    <div className="hcp-field" data-hiv-care-field={name} data-empty="true" {...extra}>
      <span className="hcp-label">{label}</span>
      <span className="hcp-empty">{text}</span>
    </div>
  );
  const dated = (label: string, name: string, value: string, shown: string, date: string, sub?: string) => (
    <div className="hcp-field" data-hiv-care-field={name} data-value={value} data-date={date}>
      <span className="hcp-label">{label}</span>
      <span className="hcp-value">{shown}</span>
      {sub !== undefined && <span className="hcp-sub"> · {sub}</span>}
    </div>
  );

  const notSuppressedNotice = read?.reading === 'notSuppressed';
  const overdueNotice = model.overdue && model.due !== undefined;

  return (
    <>
      <div className="hcp-head">
        <h2>{t('hivCare', 'HIV care')}</h2>
        {model.state === 'active' ? (
          <span className="hcp-tag" data-tone="green" data-hiv-care-enrolment-tag="">
            {t('enrolledSince', 'Enrolled since {{date}}', { date: shortDay(model.active?.enrolled ?? '') })}
          </span>
        ) : (
          <span className="hcp-tag" data-tone="grey" data-hiv-care-enrolment-tag="">
            {t('notEnrolled', 'Not enrolled in HIV care')}
          </span>
        )}
        {model.state === 'active' && model.active !== undefined ? (
          <button
            type="button"
            className="cds--btn cds--btn--tertiary"
            data-hiv-care-discontinue=""
            onClick={() => {
              void launchWorkspace2(DISCONTINUE_WORKSPACE, {
                patientUuid,
                enrolmentId: model.active?.id,
                enrolled: model.active?.enrolled,
              });
            }}
          >
            {t('discontinue', 'Discontinue')}
          </button>
        ) : (
          <button
            type="button"
            className="cds--btn cds--btn--primary"
            data-hiv-care-enrol=""
            onClick={() => {
              void launchWorkspace2(ENROL_WORKSPACE, { patientUuid });
            }}
          >
            {t('enrolInHivCare', 'Enrol in HIV care')}
          </button>
        )}
      </div>

      {model.previous !== undefined && (
        <div className="hcp-notice" data-tone="blue" data-hiv-care-notice="previouslyEnrolled">
          {t('previouslyEnrolled', 'Previously enrolled: {{from}} to {{to}}', {
            from: shortDay(model.previous.enrolled),
            to: shortDay(model.previous.completed),
          })}
          {model.previous.reasonName !== '' && ` · ${model.previous.reasonName}`}.
        </div>
      )}

      {notSuppressedNotice && read !== undefined && (
        <div className="hcp-notice" data-tone="red" data-hiv-care-notice="notSuppressed">
          <strong>{t('notSuppressedLead', 'Viral load not suppressed:')}</strong>{' '}
          {t('notSuppressedBody', '{{value}} on {{date}} (over {{limit}}).', {
            value: vlText(read),
            date: shortDay(read.obsDatetime.slice(0, 10)),
            limit: SUPPRESSION_THRESHOLD,
            interpolation: { escapeValue: false },
          })}
          {model.due !== undefined &&
            ` ${t('nextDueIs', 'Next viral load due {{date}}.', { date: shortDay(model.due.due) })}`}
        </div>
      )}

      {overdueNotice && model.due !== undefined && (
        <div className="hcp-notice" data-tone="amber" data-hiv-care-notice="overdue">
          <strong>{t('overdueLead', 'Viral load overdue:')}</strong>{' '}
          {t('overdueDue', 'due {{date}},', { date: shortDay(model.due.due) })}{' '}
          {model.due.basis === 'art6' &&
            t('overdueArt6', '6 months after ART was started ({{from}}). None recorded since.', {
              from: shortDay(data.artStartDate?.value ?? ''),
            })}
          {model.due.basis === 'art12' &&
            t('overdueArt12', '12 months after ART was started ({{from}}). Only the 6-month test is recorded.', {
              from: shortDay(data.artStartDate?.value ?? ''),
            })}
          {model.due.basis === 'last12' &&
            t('overdueLast12', '12 months after the last one ({{from}}). None recorded since.', {
              from: shortDay(model.due.from ?? ''),
            })}
          {model.due.basis === 'notSuppressed3' &&
            t('overdueRepeat', '3 months after the last one ({{from}}), which was not suppressed. None recorded since.', {
              from: shortDay(model.due.from ?? ''),
            })}
        </div>
      )}

      <div className="hcp-grid">
        {data.diagnosisDate === undefined
          ? empty(t('diagnosisDate', 'Date of HIV diagnosis'), 'diagnosisDate', noResult)
          : dated(
              t('diagnosisDate', 'Date of HIV diagnosis'),
              'diagnosisDate',
              data.diagnosisDate.value,
              shortDay(data.diagnosisDate.value),
              data.diagnosisDate.date,
            )}
        {data.artStartDate === undefined
          ? empty(t('artStart', 'Started ART'), 'artStartDate', noResult)
          : dated(
              t('artStart', 'Started ART'),
              'artStartDate',
              data.artStartDate.value,
              shortDay(data.artStartDate.value),
              data.artStartDate.date,
            )}
        {data.whoStage === undefined
          ? empty(t('whoStage', 'WHO stage'), 'whoStage', noResult)
          : dated(
              t('whoStage', 'WHO stage'),
              'whoStage',
              data.whoStage.value,
              data.whoStage.value,
              data.whoStage.date,
              shortDay(data.whoStage.date),
            )}
        {data.cd4 === undefined
          ? empty(t('cd4', 'Latest CD4'), 'cd4', noResult)
          : dated(
              t('cd4', 'Latest CD4'),
              'cd4',
              String(data.cd4.value),
              `${spaced(data.cd4.value)} ${data.cd4.units ?? ''}`.trim(),
              data.cd4.date,
              shortDay(data.cd4.date),
            )}

        {latest === undefined ? (
          empty(t('latestViralLoad', 'Latest viral load'), 'viralLoad', noResult)
        ) : (
          <div
            className="hcp-field"
            data-hiv-care-field="viralLoad"
            data-value={vlValue(latest)}
            data-date={latest.obsDatetime.slice(0, 10)}
            data-reading={latest.reading}
          >
            <span className="hcp-label">{t('latestViralLoad', 'Latest viral load')}</span>
            <span className={`hcp-value${latest.reading === 'notSuppressed' ? ' hcp-red' : ''}`}>{vlText(latest)}</span>
            <span className="hcp-sub"> · {shortDay(latest.obsDatetime.slice(0, 10))}</span>
            {latest.reading !== 'unread' && (
              <span className="hcp-pill" data-reading={latest.reading}>
                {reasonText(t, latest.reading)}
              </span>
            )}
          </div>
        )}
        {model.due === undefined ? (
          <div
            className="hcp-field"
            data-hiv-care-field="viralLoadDue"
            data-empty="true"
            data-overdue="false"
            data-reason={model.dueReason}
          >
            <span className="hcp-label">{t('viralLoadDue', 'Next viral load due')}</span>
            <span className="hcp-empty">
              {model.dueReason === 'noArtStart'
                ? t('notWorkedOutNoArt', 'Not worked out: no ART start date recorded')
                : t('notWorkedOutNotEnrolled', 'Not worked out: not enrolled')}
            </span>
          </div>
        ) : (
          <div
            className="hcp-field"
            data-hiv-care-field="viralLoadDue"
            data-value={model.due.due}
            data-date={model.due.due}
            data-overdue={String(model.overdue)}
          >
            <span className="hcp-label">{t('viralLoadDue', 'Next viral load due')}</span>
            <span className={`hcp-value${model.overdue ? ' hcp-amber' : ''}`}>
              {shortDay(model.due.due)}
              {model.overdue && ` · ${t('overdueLower', 'overdue')}`}
            </span>
            {model.overdue && (
              <span className="hcp-pill" data-overdue="true">
                {t('overdue', 'Overdue')}
              </span>
            )}
          </div>
        )}

        {model.arvs.length === 0 ? (
          empty(t('arvs', 'Current ARVs (active orders)'), 'regimen', t('noneOrdered', 'None ordered'))
        ) : (
          <div
            className="hcp-field"
            data-hiv-care-field="regimen"
            data-value={model.arvs.map((a) => a.name).join(', ')}
            data-date={model.arvs.map((a) => a.since).sort()[0]}
          >
            <span className="hcp-label">{t('arvs', 'Current ARVs (active orders)')}</span>
            {model.arvs.map((a) => (
              <div key={a.concept} data-hiv-care-arv="" data-concept={a.concept} data-since={a.since}>
                <span className="hcp-value">{a.name}</span>
                <span className="hcp-sub"> {t('since', 'since {{date}}', { date: shortDay(a.since) })}</span>
              </div>
            ))}
          </div>
        )}
        {data.appointment !== undefined ? (
          <div
            className="hcp-field"
            data-hiv-care-field="nextAppointment"
            data-value={data.appointment.date}
            data-date={data.appointment.date}
            data-source="appointment"
          >
            <span className="hcp-label">{t('nextAppointment', 'Next appointment')}</span>
            <span className="hcp-value">{shortDay(data.appointment.date)}{data.appointment.time ? `, ${data.appointment.time}` : ''}</span>
            {data.appointment.service !== '' && <span className="hcp-sub"> · {data.appointment.service}</span>}
          </div>
        ) : data.returnVisitDate !== undefined ? (
          <div
            className="hcp-field"
            data-hiv-care-field="nextAppointment"
            data-value={data.returnVisitDate.value}
            data-date={data.returnVisitDate.value}
            data-source="returnVisitDate"
          >
            <span className="hcp-label">{t('nextAppointment', 'Next appointment')}</span>
            <span className="hcp-value">{shortDay(data.returnVisitDate.value)}</span>
            <span className="hcp-sub"> · {t('returnVisitSource', 'return visit date recorded on a form')}</span>
          </div>
        ) : (
          empty(t('nextAppointment', 'Next appointment'), 'nextAppointment', t('noneBooked', 'None booked'))
        )}
      </div>

      <h3>{t('vlHistory', 'Viral load: last 5')}</h3>
      {model.rows.length === 0 ? (
        <p className="hcp-empty" data-hiv-care-vl-none="">
          {t('noVl', 'No viral load recorded.')}
        </p>
      ) : (
        <>
          <table className="hcp-table" data-hiv-care-vl-history="">
            <thead>
              <tr>
                <th>{t('date', 'Date')}</th>
                <th>{t('result', 'Result')}</th>
                <th>{t('reading', 'Reading')}</th>
              </tr>
            </thead>
            <tbody>
              {model.rows.slice(0, 5).map((r) => (
                <tr
                  key={`${r.obsDatetime}-${typeof r.value}`}
                  data-hiv-care-vl-row=""
                  data-date={r.obsDatetime}
                  data-value={vlValue(r)}
                  data-reading={r.reading}
                  data-latest={String(r.latest)}
                >
                  <td>
                    {shortDay(r.obsDatetime.slice(0, 10))}
                    {r.latest && <span className="hcp-quiet"> · {t('latest', 'Latest')}</span>}
                  </td>
                  <td>{vlText(r)}</td>
                  <td className={r.reading === 'notSuppressed' ? 'hcp-red' : undefined}>
                    {r.reading === 'notSuppressed' && `${reasonText(t, r.reading)} (>${String(SUPPRESSION_THRESHOLD)})`}
                    {r.reading === 'suppressed' && `${reasonText(t, r.reading)} (≤${String(SUPPRESSION_THRESHOLD)})`}
                    {r.reading === 'undetectable' && reasonText(t, r.reading)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hcp-quiet">
            <span data-hiv-care-vl-count="" data-value={String(model.rows.length)}>
              {t('vlCount', '{{count}} results in all', { count: model.rows.length })}
            </span>
            {'. '}
            {t('thresholdsNote', VL_THRESHOLD_NOTE)}
          </p>
        </>
      )}

      {model.past.length > 0 && (
        <>
          <h3>{t('enrolments', 'Enrolments')}</h3>
          <table className="hcp-table" data-hiv-care-enrolments="">
            <thead>
              <tr>
                <th>{t('programme', 'Programme')}</th>
                <th>{t('enrolled', 'Enrolled')}</th>
                <th>{t('discontinued', 'Discontinued')}</th>
                <th>{t('reasonColumn', 'Reason')}</th>
              </tr>
            </thead>
            <tbody>
              {model.past.map((e) => (
                <tr
                  key={e.id}
                  data-hiv-care-enrolment=""
                  data-enrolled={e.enrolled}
                  data-completed={e.completed}
                  data-reason={e.reasonId}
                >
                  <td>{e.programName}</td>
                  <td>{shortDay(e.enrolled)}</td>
                  <td>{shortDay(e.completed)}</td>
                  <td>{e.reasonName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
