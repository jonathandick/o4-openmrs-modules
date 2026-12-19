// The Nutrition page in the patient chart's main area. The chart hands it the patient. This file
// decides which state is shown; the rules are the pure functions of src/clinical/ and every read
// is the data folder's. Everything on it is read from the backend: nothing is mocked.
import React, { useCallback, useEffect, useState } from 'react';
import { launchWorkspace2, useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { classify } from '../clinical/classification.ts';
import { daysBetween } from '../clinical/dates.ts';
import {
  measurements,
  nutritionStatus,
  type Episode,
  type Flag,
  type NutritionRecord,
  type Outcome,
} from '../clinical/episodes.ts';
import { averageGain, weightChange } from '../clinical/growth.ts';
import { readRecords } from '../data/nutrition.ts';
import { missingSettings, type Settings } from '../settings.ts';
import {
  ADMIT_WORKSPACE,
  DISCHARGE_WORKSPACE,
  SAVED_EVENT,
  VISIT_WORKSPACE,
  oedemaMark,
  shortDay,
  signed,
  signedForReading,
  todayOnTheCalendar,
} from './format.ts';
import { styles } from './styles.ts';

type Shown = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; records: NutritionRecord[] };

export function Nutrition({ patientUuid }: { patientUuid: string }) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const missing = missingSettings(settings);
  const settingsReady = missing.length === 0;
  const [shown, setShown] = useState<Shown>({ state: 'loading' });

  const read = useCallback(async () => {
    try {
      setShown({ state: 'ready', records: await readRecords(patientUuid, settings) });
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
  const title = t('title', 'Outpatient therapeutic feeding');

  return (
    <div className="nut" data-nut="" data-state={state}>
      <style>{styles}</style>

      {state === 'settings-missing' && (
        <>
          <h2>{title}</h2>
          <div className="nut-box" data-nut-settings-missing="">
            <p>{t('settingsMissing', 'Nutrition follow-up is not set up on this site, so nothing is read. These settings have no value:')}</p>
            <ul>
              {missing.map((name) => (
                <li key={name} data-nut-missing-setting={name}>
                  <code>{name}</code>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {state === 'loading' && <p>{t('loading', 'Reading the nutrition records')}</p>}

      {state === 'failed' && (
        <>
          <h2>{title}</h2>
          <p className="nut-red" data-nut-read-failed="">
            {t('readFailed', 'The nutrition records could not be read. Nothing is shown.')}
          </p>
        </>
      )}

      {shown.state === 'ready' && settingsReady && <Ready patientUuid={patientUuid} records={shown.records} settings={settings} />}
    </div>
  );
}

function Ready({ patientUuid, records, settings }: { patientUuid: string; records: NutritionRecord[]; settings: Settings }) {
  const { t } = useTranslation();
  const today = todayOnTheCalendar();
  const { episodes, outside, status } = nutritionStatus({ records, today, settings });
  const latest = episodes[0];
  const earlier = episodes.slice(1);
  const open = (name: string) => {
    void launchWorkspace2(name, { patientUuid });
  };

  return (
    <>
      <div className="nut-head">
        <h2>{t('title', 'Outpatient therapeutic feeding')}</h2>
        {status.status === 'inProgramme' && (
          <>
            <button type="button" className="cds--btn cds--btn--tertiary" data-nut-discharge="" onClick={() => { open(DISCHARGE_WORKSPACE); }}>
              {t('discharge', 'Discharge')}
            </button>
            <button type="button" className="cds--btn cds--btn--primary" data-nut-record-visit="" onClick={() => { open(VISIT_WORKSPACE); }}>
              {t('recordVisit', 'Record a visit')}
            </button>
          </>
        )}
        {status.status !== 'inProgramme' && (
          <button type="button" className="cds--btn cds--btn--primary" data-nut-admit="" onClick={() => { open(ADMIT_WORKSPACE); }}>
            {t('admit', 'Admit')}
          </button>
        )}
      </div>

      <StatusLine status={status} />

      {status.status === 'inProgramme' && status.flags.map((flag) => <FlagNotice key={flag.flag} flag={flag} />)}

      {outside.length > 0 && (
        <div className="nut-status" data-tone="amber" data-nut-notice="outsideEpisode" data-dates={outside.map((r) => r.datetime.slice(0, 10)).join(' ')}>
          {t('outsideEpisode', '{{count}} visit or discharge records outside any admission are not shown ({{dates}}).', {
            count: outside.length,
            dates: outside.map((r) => shortDay(r.datetime.slice(0, 10))).join(', '),
            interpolation: { escapeValue: false },
          })}
        </div>
      )}

      {latest !== undefined && <Summary episode={latest} curedMet={status.status === 'inProgramme' ? status.curedMet : null} />}

      <h3>{t('visits', 'Visits')}</h3>
      {latest === undefined ? (
        <p className="nut-empty" data-nut-visits-empty="">
          {t('noAdmission', 'No admission is recorded for this child.')}
        </p>
      ) : (
        <VisitsTable episode={latest} />
      )}

      {earlier.length > 0 && (
        <>
          <h3>{t('earlierEpisodes', 'Earlier episodes')}</h3>
          {earlier.map((episode) => (
            <EarlierEpisode key={episode.admission.id} episode={episode} />
          ))}
        </>
      )}
    </>
  );
}

function useOutcomeNames(): Record<Outcome | 'notRecorded', string> {
  const { t } = useTranslation();
  return {
    cured: t('outcomeCured', 'cured'),
    defaulted: t('outcomeDefaulted', 'defaulted'),
    transferred: t('outcomeTransferred', 'transferred'),
    nonResponder: t('outcomeNonResponder', 'non-responder'),
    died: t('outcomeDied', 'died'),
    notRecorded: t('outcomeNotRecorded', 'not recorded'),
  };
}

function StatusLine({ status }: { status: ReturnType<typeof nutritionStatus>['status'] }) {
  const { t } = useTranslation();
  const outcomes = useOutcomeNames();
  if (status.status === 'notEnrolled') {
    return (
      <div className="nut-status" data-tone="blue" data-nut-status="" data-status="notEnrolled">
        {t('notEnrolled', 'Not in the outpatient feeding programme.')}
      </div>
    );
  }
  if (status.status === 'inProgramme') {
    return (
      <div
        className="nut-status"
        data-tone="blue"
        data-nut-status=""
        data-status="inProgramme"
        data-admitted-on={status.admittedOn}
        data-week={String(status.week)}
        data-next-visit={status.nextVisit}
        data-visit-overdue={String(status.overdue)}
        data-cured-met={String(status.curedMet)}
      >
        <strong>
          {t('inProgramme', 'In the programme since {{date}}, week {{week}}.', { date: shortDay(status.admittedOn), week: status.week })}
        </strong>{' '}
        {status.overdue
          ? t('nextVisitWas', 'Next visit was due {{date}}.', { date: shortDay(status.nextVisit) })
          : t('nextVisitDue', 'Next visit due {{date}}.', { date: shortDay(status.nextVisit) })}
      </div>
    );
  }
  return (
    <div
      className="nut-status"
      data-tone={status.outcome === 'cured' ? 'green' : 'blue'}
      data-nut-status=""
      data-status="discharged"
      data-admitted-on={status.admittedOn}
      data-discharged-on={status.dischargedOn}
      data-outcome={status.outcome}
    >
      <strong>
        {t('discharged', 'Discharged {{outcome}} on {{date}}, after {{weeks}} weeks (admitted {{admitted}}).', {
          outcome: outcomes[status.outcome],
          date: shortDay(status.dischargedOn),
          weeks: status.weeks,
          admitted: shortDay(status.admittedOn),
        })}
      </strong>
    </div>
  );
}

function FlagNotice({ flag }: { flag: Flag }) {
  const { t } = useTranslation();
  switch (flag.flag) {
    case 'weightLoss':
      return (
        <div className="nut-status" data-tone="red" data-nut-flag="weightLoss" data-dates={flag.dates.join(' ')}>
          <strong>{t('flagWeightLoss', 'Weight lost at two visits in a row')}</strong>{' '}
          {t('flagWeightLossDates', '({{first}} and {{second}}). Assess the child; consider inpatient care.', {
            first: shortDay(flag.dates[0]),
            second: shortDay(flag.dates[1]),
          })}
        </div>
      );
    case 'severeOedema':
      return (
        <div className="nut-status" data-tone="red" data-nut-flag="severeOedema" data-date={flag.date}>
          <strong>{t('flagSevereOedema', 'Severe oedema (+++) at the visit of {{date}}.', { date: shortDay(flag.date) })}</strong>{' '}
          {t('flagSevereOedemaAdvice', 'Refer for inpatient care.')}
        </div>
      );
    case 'missedVisit':
      return (
        <div className="nut-status" data-tone="amber" data-nut-flag="missedVisit" data-days={String(flag.days)}>
          <strong>{t('flagMissedVisit', 'No visit for {{days}} days.', { days: flag.days })}</strong>{' '}
          {t('flagMissedVisitAdvice', 'Trace the child; a child who does not return may be discharged as defaulted.')}
        </div>
      );
    case 'slowResponse':
      return (
        <div className="nut-status" data-tone="amber" data-nut-flag="slowResponse" data-weeks={String(flag.weeks)}>
          <strong>{t('flagSlowResponse', '{{weeks}} weeks without reaching the cured criteria.', { weeks: flag.weeks })}</strong>{' '}
          {t('flagSlowResponseAdvice', 'Review the child; consider a non-responder outcome or a transfer.')}
        </div>
      );
  }
}

function Summary({ episode, curedMet }: { episode: Episode; curedMet: boolean | null }) {
  const { t } = useTranslation();
  const { admission } = episode;
  const all = measurements(episode);
  const last = all[all.length - 1] as NutritionRecord;
  const criteria = classify({ muacMm: admission.muacMm, oedema: admission.oedema, appetite: null, complications: null }).criteria;
  const hasLater = last !== admission && last.weightKg !== null && admission.weightKg !== null;
  const kg = hasLater ? weightChange(last.weightKg as number, admission.weightKg) : null;
  const gain = hasLater
    ? averageGain({
        weightKg: last.weightKg as number,
        date: last.datetime.slice(0, 10),
        admissionKg: admission.weightKg as number,
        admissionDate: admission.datetime.slice(0, 10),
      })
    : null;
  const days = daysBetween(admission.datetime.slice(0, 10), last.datetime.slice(0, 10));
  const oedemaText =
    admission.oedema === null || admission.oedema === 'none' ? t('noOedema', 'no oedema') : t('oedemaGrade', 'oedema {{mark}}', { mark: oedemaMark(admission.oedema) });
  return (
    <div className="nut-cards">
      <div
        data-nut-admission=""
        data-weight={admission.weightKg?.toFixed(1) ?? ''}
        data-height={admission.heightCm?.toFixed(1) ?? ''}
        data-muac-mm={String(admission.muacMm ?? '')}
        data-oedema={admission.oedema ?? ''}
        data-criteria={criteria.join(' ')}
      >
        <small>{t('admittedWith', 'Admitted with')}</small>{' '}
        <strong>{t('sam', 'Severe acute malnutrition')}</strong>{' '}
        <small>
          {t('admissionLine', 'MUAC {{muac}} mm, {{oedema}} · {{weight}} kg · {{height}} cm', {
            muac: admission.muacMm ?? '—',
            oedema: oedemaText,
            weight: admission.weightKg?.toFixed(1) ?? '—',
            height: admission.heightCm?.toFixed(1) ?? '—',
          })}
        </small>
      </div>
      <div data-nut-gain="" data-kg={signed(kg)} data-g-per-kg-day={signed(gain)}>
        <small>{t('sinceAdmission', 'Weight since admission')}</small>
        {kg === null ? (
          <strong>—</strong>
        ) : (
          <strong className={kg < 0 ? 'nut-red' : undefined}>{t('kgSince', '{{kg}} kg', { kg: signedForReading(kg) })}</strong>
        )}
        <small>
          {gain === null
            ? t('noGain', 'No visit yet')
            : t('averageGain', 'average {{gain}} g/kg/day over {{days}} days', { gain: signedForReading(gain), days })}
        </small>
        {curedMet !== null && (
          <small data-nut-cured={String(curedMet)}>
            {curedMet ? t('curedMet', 'Cured criteria met.') : t('curedNotMet', 'Cured criteria not met.')}
          </small>
        )}
      </div>
    </div>
  );
}

function VisitsTable({ episode }: { episode: Episode }) {
  const { t } = useTranslation();
  const oldestFirst = measurements(episode);
  const rows = oldestFirst
    .map((record, i) => ({
      record,
      change: i === 0 || record.weightKg === null ? null : weightChange(record.weightKg, oldestFirst[i - 1]?.weightKg ?? null),
    }))
    .reverse();
  return (
    <table className="nut-table" data-nut-visits="">
      <thead>
        <tr>
          <th>{t('colDate', 'Date')}</th>
          <th />
          <th className="num">{t('colWeight', 'Weight (kg)')}</th>
          <th className="num">{t('colChange', 'Change')}</th>
          <th className="num">{t('colMuac', 'MUAC (mm)')}</th>
          <th>{t('colOedema', 'Oedema')}</th>
          <th className="num">{t('colSachets', 'RUTF sachets')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ record, change }) => (
          <tr
            key={record.id}
            data-nut-visit=""
            data-date={record.datetime.slice(0, 10)}
            data-kind={record.kind === 'admission' ? 'admission' : 'followUp'}
            data-weight={record.weightKg?.toFixed(1) ?? ''}
            data-weight-change={signed(change)}
            data-muac-mm={String(record.muacMm ?? '')}
            data-oedema={record.oedema ?? ''}
            data-sachets={String(record.sachets ?? '')}
          >
            <td>{shortDay(record.datetime.slice(0, 10))}</td>
            <td>{record.kind === 'admission' ? t('admission', 'Admission') : t('visit', 'Visit')}</td>
            <td className="num">{record.weightKg?.toFixed(1) ?? '—'}</td>
            <td className={`num${change !== null && change < 0 ? ' nut-red' : ''}`}>{change === null ? '—' : signedForReading(change)}</td>
            <td className="num">{record.muacMm ?? '—'}</td>
            <td>{record.oedema === null ? '—' : record.oedema === 'none' ? t('oedemaNone', 'None') : oedemaMark(record.oedema)}</td>
            <td className="num">{record.sachets ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function EarlierEpisode({ episode }: { episode: Episode }) {
  const { t } = useTranslation();
  const outcomes = useOutcomeNames();
  const admittedOn = episode.admission.datetime.slice(0, 10);
  const dischargedOn = episode.discharge?.datetime.slice(0, 10) ?? '';
  const outcome = episode.outcome ?? 'notRecorded';
  return (
    <p data-nut-earlier-episode="" data-admitted-on={admittedOn} data-outcome={outcome} data-discharged-on={dischargedOn}>
      {episode.discharge === null
        ? t('earlierNoOutcome', 'Admitted {{admitted}} · outcome not recorded', { admitted: shortDay(admittedOn) })
        : t('earlierDischarged', 'Admitted {{admitted}} · discharged {{outcome}} on {{date}}', {
            admitted: shortDay(admittedOn),
            outcome: outcomes[outcome],
            date: shortDay(dischargedOn),
          })}
    </p>
  );
}

