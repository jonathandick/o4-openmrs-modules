// The Oncology status page in the patient chart's main area. This file decides which state is shown; the
// rules are the pure functions of src/clinical/ and every read is the data folder's.
import React, { useCallback, useEffect, useState } from 'react';
import { launchWorkspace2, useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { currentEnrolment, recordedState } from '../clinical/enrolment.ts';
import { offers } from '../clinical/forms.ts';
import { ECOG_GRADES, latestEcog } from '../clinical/performance.ts';
import { LOST_TO_FOLLOW_UP, patientStatus, showNext } from '../clinical/status.ts';
import { daysBetween } from '../clinical/time.ts';
import { course as workOutCourse, currentDiagnosis, currentPlan, GRACE_DAYS } from '../clinical/treatment.ts';
import type { Status } from '../clinical/types.ts';
import { readEverything, type Everything } from '../data/oncology.ts';
import { missingSettings, type Settings } from '../settings.ts';
import { longDay, nowOnTheClock, SAVED_EVENT, shortDay, WORKSPACES } from './format.ts';
import { styles } from './styles.ts';

type Shown = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; data: Everything };

export function OncologyPage({ patientUuid }: { patientUuid: string }) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const missing = missingSettings(settings);
  const settingsReady = missing.length === 0;
  const [shown, setShown] = useState<Shown>({ state: 'loading' });
  const [now, setNow] = useState(nowOnTheClock());

  const read = useCallback(async () => {
    try {
      setShown({ state: 'ready', data: await readEverything(patientUuid, settings) });
    } catch {
      setShown({ state: 'failed' });
    }
  }, [patientUuid, settings]);

  useEffect(() => {
    if (settingsReady) void read();
  }, [settingsReady, read]);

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

  // The days are worked out again every minute from the clock, without reading the backend.
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(nowOnTheClock());
    }, 60000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const state = !settingsReady ? 'settings-missing' : shown.state === 'ready' ? (currentEnrolment(shown.data.enrolments, now.slice(0, 10)) === null ? 'not-enrolled' : 'ready') : shown.state;

  return (
    <div className="onc" data-onc="" data-state={state}>
      <style>{styles}</style>
      <h2>{t('oncologyStatus', 'Oncology status')}</h2>
      {state === 'settings-missing' && (
        <div className="onc-box" data-onc-settings-missing="">
          <p>{t('settingsMissing', 'Oncology status is not set up on this site, so nothing is read. These settings have no value:')}</p>
          <ul>
            {missing.map((name) => (
              <li key={name} data-onc-missing-setting={name}>
                <code>{name}</code>
              </li>
            ))}
          </ul>
        </div>
      )}
      {state === 'loading' && <p>{t('loading', 'Reading the oncology record')}</p>}
      {state === 'failed' && (
        <p className="onc-red" data-onc-read-failed="">
          {t('readFailed', 'The oncology record could not be read. Nothing is shown.')}
        </p>
      )}
      {state === 'not-enrolled' && (
        <p data-onc-not-enrolled="">
          {t('notEnrolled', "This patient is not in the oncology programme. Enrol them from the chart's Programmes to use this page.")}
        </p>
      )}
      {state === 'ready' && shown.state === 'ready' && <Ready patientUuid={patientUuid} data={shown.data} today={now.slice(0, 10)} settings={settings} />}
    </div>
  );
}

function Ready({ patientUuid, data, today, settings }: { patientUuid: string; data: Everything; today: string; settings: Settings }) {
  const { t } = useTranslation();
  const found = currentEnrolment(data.enrolments, today);
  if (found === null) return null;
  const { enrolment, active } = found;
  const recorded = recordedState(enrolment.states, today);
  const plan = currentPlan(data.records.plans);
  const crs = workOutCourse({ plan, cycles: data.records.cycles, today });
  const st = patientStatus({
    recorded,
    enrolled: enrolment.enrolled,
    dead: data.person.dead,
    deathDate: data.person.deathDate,
    next: crs.next,
    lastContact: data.lastContact,
    today,
  });
  const next = showNext({ recorded: st.recorded, status: st.status }) ? crs.next : null;
  const diagnosis = currentDiagnosis(data.records.diagnoses);
  const ecog = latestEcog(data.ecog);
  const off = offers({ active, status: st.status, recorded: st.recorded, plan, course: crs });

  const statusName: Record<Status | 'notRecorded', string> = {
    onTreatment: t('statusOnTreatment', 'On treatment'),
    followUp: t('statusFollowUp', 'In follow-up'),
    palliativeCare: t('statusPalliativeCare', 'Palliative care'),
    lostToFollowUp: t('statusLostToFollowUp', 'Lost to follow-up'),
    died: t('statusDied', 'Died'),
    notRecorded: t('statusNotRecorded', 'Status not recorded'),
  };
  const intentName = { curative: t('curative', 'Curative'), palliative: t('palliative', 'Palliative') };
  const reasonName = (id: string | null, fallback: string | null): string =>
    (id === null ? null : (data.deferralReasons.find((r) => r.uuid === id)?.name ?? null)) ?? fallback ?? '';

  const launch = (which: keyof typeof WORKSPACES) => {
    void launchWorkspace2(WORKSPACES[which], {
      patientUuid,
      enrolmentId: enrolment.id,
      recorded,
      recordedStatus: st.recorded,
      plan,
      course: crs,
      diagnoses: data.diagnoses,
      deferralReasons: data.deferralReasons,
      settings,
    });
  };

  const grade = ecog === null ? null : ECOG_GRADES.find((g) => g.grade === ecog.value);
  const lostFrom = LOST_TO_FOLLOW_UP;

  return (
    <>
      {!active && (
        <div className="onc-banner" data-onc-completed="" data-date={enrolment.completed ?? ''}>
          {t('completed', 'Oncology programme completed on {{date}}. Nothing can be recorded on this page.', { date: shortDay(enrolment.completed ?? '') })}
        </div>
      )}
      <div className="onc-grid">
        <section
          className="onc-card"
          data-onc-status=""
          data-status={st.status}
          data-since={st.since ?? ''}
          data-worked-out={st.workedOut?.rule ?? ''}
          data-days={st.workedOut === null ? '' : String(st.workedOut.days)}
          data-recorded={st.recorded ?? 'none'}
          data-enrolled={enrolment.enrolled}
        >
          <h3>{t('status', 'Status')}</h3>
          <div className={st.workedOut === null ? 'onc-big' : 'onc-big onc-red'}>
            {statusName[st.status]}
            {st.workedOut !== null && (
              <span className="onc-tag" data-tone="red">
                {t('workedOut', 'Worked out, not recorded')}
              </span>
            )}
          </div>
          {st.since !== null && <div className="onc-quiet">{t('since', 'since {{date}}', { date: shortDay(st.since) })}</div>}
          {st.workedOut?.rule === 'L1' && (
            <div className="onc-red" data-onc-reason="">
              {t('lostL1', 'Cycle {{n}} was due {{date}}, {{days}} days ago (more than {{limit}}).', {
                n: crs.next?.number ?? '',
                date: shortDay(st.workedOut.from),
                days: st.workedOut.days,
                limit: lostFrom[0].days,
              })}
            </div>
          )}
          {st.workedOut?.rule === 'L2' && (
            <div className="onc-red" data-onc-reason="">
              {t('lostL2', 'No visit since {{date}}, {{days}} days ago (more than {{limit}}).', {
                date: shortDay(st.workedOut.from),
                days: st.workedOut.days,
                limit: lostFrom[1].days,
              })}
            </div>
          )}
          {st.workedOut !== null && (
            <div className="onc-quiet">
              {recorded === null || st.recorded === null
                ? t('recordedNone', 'Recorded: none')
                : t('recordedAs', 'Recorded: {{status}} since {{date}}', { status: statusName[st.recorded], date: shortDay(recorded.start) })}
            </div>
          )}
          <div className="onc-quiet">{t('enrolledOn', 'Oncology programme, enrolled {{date}}', { date: shortDay(enrolment.enrolled) })}</div>
          {off.status && (
            <div className="onc-actions">
              <button type="button" data-onc-action="status" onClick={() => { launch('status'); }}>
                {t('changeStatus', 'Change status')}
              </button>
            </div>
          )}
        </section>

        <section
          className="onc-card"
          data-onc-diagnosis=""
          data-diagnosis={diagnosis?.diagnosisId ?? ''}
          data-diagnosed={diagnosis?.diagnosed ?? ''}
          data-stage={diagnosis?.stage ?? ''}
        >
          <h3>{t('diagnosis', 'Diagnosis')}</h3>
          {diagnosis === null ? (
            <div className="onc-big">{t('diagnosisNotRecorded', 'Diagnosis not recorded')}</div>
          ) : (
            <>
              <div className="onc-big">{diagnosis.diagnosisName || (data.diagnoses.find((d) => d.uuid === diagnosis.diagnosisId)?.name ?? '')}</div>
              <div>{diagnosis.stage === null ? t('stageNotRecorded', 'Stage not recorded') : t('stage', 'Stage {{stage}}', { stage: diagnosis.stage })}</div>
              <div className="onc-quiet">
                {diagnosis.diagnosed === null
                  ? t('diagnosedNot', 'date of diagnosis not recorded')
                  : t('diagnosedOn', 'diagnosed {{date}}', { date: shortDay(diagnosis.diagnosed) })}
              </div>
              {diagnosis.note !== null && <div className="onc-quiet">&ldquo;{diagnosis.note}&rdquo;</div>}
            </>
          )}
          {off.diagnosis && (
            <div className="onc-actions">
              <button type="button" data-onc-action="diagnosis" onClick={() => { launch('diagnosis'); }}>
                {t('setDiagnosis', 'Set diagnosis')}
              </button>
            </div>
          )}
        </section>

        <section className="onc-card onc-wide">
          <h3>{t('treatment', 'Treatment')}</h3>
          {plan === null ? (
            <div className="onc-big">{t('noPlan', 'No treatment plan')}</div>
          ) : (
            <>
              <div
                data-onc-plan=""
                data-name={plan.name ?? ''}
                data-intent={plan.intent ?? ''}
                data-cycles={String(plan.cycles ?? '')}
                data-length={String(plan.lengthDays ?? '')}
                data-day={plan.at.slice(0, 10)}
              >
                <strong>{plan.name}</strong> &middot; {plan.intent === null ? '' : intentName[plan.intent]} &middot;{' '}
                {t('planShape', '{{n}} cycles, every {{days}} days', { n: plan.cycles ?? 0, days: plan.lengthDays ?? 0 })} &middot;{' '}
                {t('planFrom', 'from {{date}}', { date: shortDay(plan.at.slice(0, 10)) })}
              </div>
              <div
                data-onc-course=""
                data-given={String(crs.given)}
                data-planned={String(crs.planned)}
                data-last={crs.last ?? ''}
                data-complete={String(crs.complete)}
              >
                <span className="onc-big">
                  {crs.given === 0
                    ? t('noCycleYet', 'No cycle given yet')
                    : crs.moreThanPlanned
                      ? t('cycleOfMore', 'Cycle {{n}} of {{total}} (more than planned)', { n: crs.given, total: crs.planned })
                      : t('cycleOf', 'Cycle {{n}} of {{total}}', { n: crs.given, total: crs.planned })}
                </span>
                {crs.last !== null && <span className="onc-quiet"> &middot; {t('lastCycle', 'last cycle {{date}}', { date: shortDay(crs.last) })}</span>}
              </div>
              {crs.complete && <div className="onc-green">{t('allGiven', 'All {{n}} cycles given', { n: crs.planned })}</div>}
              {next !== null && (
                <div
                  data-onc-next=""
                  data-number={String(next.number)}
                  data-due={next.due ?? ''}
                  data-due-state={next.dueState ?? ''}
                  data-days-late={next.daysLate === null ? '' : String(next.daysLate)}
                  data-deferred={next.deferral?.at.slice(0, 10) ?? ''}
                >
                  {next.due === null ? (
                    <span>{t('cycle1NotGiven', 'Cycle 1 not yet given')}</span>
                  ) : (
                    <>
                      <span>{t('nextDue', 'Cycle {{n}} due {{date}}', { n: next.number, date: longDay(next.due) })}</span>{' '}
                      {next.dueState === 'notYetDue' && (
                        <span className="onc-tag" data-tone="blue">
                          {t('notYetDue', 'Not yet due · in {{days}} days', { days: daysBetween(today, next.due) })}
                        </span>
                      )}
                      {next.dueState === 'due' && (
                        <span className="onc-tag" data-tone="green">
                          {t('due', 'Due')}
                        </span>
                      )}
                      {next.dueState === 'overdue' && (
                        <span className="onc-tag" data-tone="red">
                          {t('overdue', 'Overdue · {{days}} days', { days: next.daysLate ?? 0 })}
                        </span>
                      )}
                    </>
                  )}
                  {next.deferral !== null && (
                    <div className="onc-quiet">
                      {t('deferredOn', 'Deferred on {{date}}: {{reason}}', {
                        date: shortDay(next.deferral.at.slice(0, 10)),
                        reason: reasonName(next.deferral.reasonId, next.deferral.reasonName),
                      })}
                    </div>
                  )}
                </div>
              )}
              {crs.rows.length > 0 && (
                <table className="onc-table">
                  <thead>
                    <tr>
                      <th>{t('colCycle', 'Cycle')}</th>
                      <th>{t('colDate', 'Date')}</th>
                      <th>{t('colOutcome', 'Outcome')}</th>
                      <th>{t('colDetail', 'Reason, new date and note')}</th>
                      <th>{t('colEcog', 'ECOG')}</th>
                      <th>{t('colBy', 'Recorded by')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {crs.rows.map(({ record, day, number }) => (
                      <tr
                        key={record.id}
                        data-onc-cycle=""
                        data-number={number === null ? '' : String(number)}
                        data-day={day}
                        data-outcome={record.outcome ?? ''}
                        data-reason={record.reasonId ?? ''}
                        data-new-date={record.newDate ?? ''}
                        data-ecog={record.ecog === null ? '' : String(record.ecog)}
                        data-by={record.by ?? ''}
                      >
                        <td>{number === null ? '\u2013' : number}</td>
                        <td>{shortDay(day)}</td>
                        <td>{record.outcome === 'given' ? t('given', 'Given') : t('deferred', 'Deferred')}</td>
                        <td>
                          {[
                            record.outcome === 'deferred' ? reasonName(record.reasonId, record.reasonName) : '',
                            record.newDate === null ? '' : t('newDate', 'new date {{date}}', { date: shortDay(record.newDate) }),
                            record.note ?? '',
                          ]
                            .filter((x) => x !== '')
                            .join(' \u00b7 ')}
                        </td>
                        <td>{record.ecog === null ? '' : record.ecog}</td>
                        <td>{record.by ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
          {(off.cycle || off.plan) && (
            <div className="onc-actions">
              {off.cycle && (
                <button type="button" data-onc-action="cycle" onClick={() => { launch('cycle'); }}>
                  {t('recordCycle', 'Record a cycle')}
                </button>
              )}
              {off.plan && (
                <button type="button" data-onc-action="plan" onClick={() => { launch('plan'); }}>
                  {t('setPlan', 'Set plan')}
                </button>
              )}
            </div>
          )}
        </section>

        <section
          className="onc-card"
          data-onc-ecog=""
          data-grade={ecog === null ? '' : String(ecog.value)}
          data-date={ecog === null ? '' : ecog.at.slice(0, 10)}
        >
          <h3>{t('performance', 'Performance status')}</h3>
          {ecog === null || grade === undefined ? (
            <div className="onc-big">{t('ecogNotRecorded', 'Performance status not recorded')}</div>
          ) : (
            <>
              <div className="onc-big">{t('ecogGrade', 'ECOG {{grade}}', { grade: ecog.value })}</div>
              <div className="onc-quiet">
                {shortDay(ecog.at.slice(0, 10))} &middot; {t('daysAgo', '{{days}} days ago', { days: daysBetween(ecog.at.slice(0, 10), today) })}
              </div>
              <div>{grade.words}</div>
            </>
          )}
        </section>
      </div>
      <p className="onc-note">
        {t(
          'rulesNote',
          'A cycle is due on its due date and overdue more than {{grace}} days after it. A patient on treatment counts as lost to follow-up when a cycle is more than {{l1}} days overdue; any patient, when there has been no visit of any kind for more than {{l2}} days. The stage is the overall stage only.',
          { grace: GRACE_DAYS.days, l1: lostFrom[0].days, l2: lostFrom[1].days },
        )}
      </p>
    </>
  );
}
