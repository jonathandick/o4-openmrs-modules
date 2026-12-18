// The module's own panels, at the right of the window: the shell they share, the assessment and
// plan, "pushing began", ending the record, and marking something entered in error. Each saves
// only when its button is chosen; a failed save leaves the panel open with what was typed.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { asksForTime, END_REASONS, endProblem, isBirth, type EndReason } from '../clinical/ending.ts';
import { refuseTime } from '../clinical/entry.ts';
import {
  saveEnding,
  savePlan,
  savePushing,
  voidObservations,
  voidRecord,
  type ActiveVisit,
  type LabourRecord,
} from '../data/labour-record.ts';
import type { Settings } from '../settings.ts';
import type { Correction } from './record.tsx';
import { fromField, toField } from './times.ts';

interface ShellProps {
  /** The attribute that names the panel: `data-labour-care-panel`, `data-labour-care-end-form`. */
  attribute: string;
  title: string;
  onClose: () => void;
  buttons: React.ReactNode;
  children: React.ReactNode;
}

export function Panel({ attribute, title, onClose, buttons, children }: ShellProps) {
  const { t } = useTranslation();
  const named = { [attribute]: '' };
  return (
    <aside className="lcg-panel" {...named}>
      <div className="lcg-panel-title">
        <span>{title}</span>
        <button type="button" aria-label={t('close', 'Close')} onClick={onClose}>
          ×
        </button>
      </div>
      <div className="lcg-panel-body">{children}</div>
      <div className="lcg-panel-buttons">{buttons}</div>
    </aside>
  );
}

interface Common {
  patientUuid: string;
  visit: ActiveVisit;
  settings: Settings;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

/** Runs a save, keeping the panel open with a message when the backend refuses it. */
function useSave(onSaved: () => Promise<void>) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = async (job: () => Promise<void>) => {
    setSaving(true);
    setFailed(false);
    try {
      await job();
      await onSaved();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };
  return { saving, failed, run };
}

const buttons = (
  cancel: string,
  onClose: () => void,
  saveLabel: string,
  saveAttribute: string,
  disabled: boolean,
  onSave: () => void,
) => {
  const named = { [saveAttribute]: '' };
  return (
    <>
      <button type="button" className="cds--btn cds--btn--secondary" onClick={onClose}>
        {cancel}
      </button>
      <button
        type="button"
        className="cds--btn cds--btn--primary"
        {...named}
        disabled={disabled}
        onClick={onSave}
      >
        {saveLabel}
      </button>
    </>
  );
};

/** Section 7 of the Guide: what was found and what was decided. The app never proposes a plan. */
export function PlanForm({
  patientUuid,
  visit,
  settings,
  onClose,
  onSaved,
  answering,
}: Common & { answering: string[] }) {
  const { t } = useTranslation();
  const [assessment, setAssessment] = useState('');
  const [plan, setPlan] = useState('');
  const { saving, failed, run } = useSave(onSaved);
  const filled = assessment.trim() !== '' || plan.trim() !== '';
  return (
    <Panel
      attribute="data-labour-care-plan-form"
      title={t('assessmentAndPlan', 'Assessment and plan')}
      onClose={onClose}
      buttons={buttons(
        t('cancel', 'Cancel'),
        onClose,
        t('save', 'Save'),
        'data-labour-care-plan-save',
        !filled || saving,
        () => void run(() => savePlan(patientUuid, visit, settings, Date.now(), assessment, plan)),
      )}
    >
      {answering.length > 0 && (
        <div className="lcg-field">
          <p className="lcg-quiet">{t('planAnswers', 'This assessment and plan answers:')}</p>
          <ul style={{ margin: '0 0 0 1.25rem', listStyle: 'disc' }}>
            {answering.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="lcg-field">
        <label htmlFor="lcg-assessment">{t('assessment', 'Assessment')}</label>
        <textarea
          id="lcg-assessment"
          data-labour-care-field="assessment"
          value={assessment}
          onChange={(e) => {
            setAssessment(e.target.value);
          }}
        />
      </div>
      <div className="lcg-field">
        <label htmlFor="lcg-plan">{t('plan', 'Plan, decided with the woman')}</label>
        <textarea
          id="lcg-plan"
          data-labour-care-field="plan"
          value={plan}
          onChange={(e) => {
            setPlan(e.target.value);
          }}
        />
      </div>
      {failed && (
        <p className="lcg-red" data-labour-care-plan-failed="">
          {t('planNotSaved', 'The assessment and plan was not saved. Nothing here is lost: try Save again.')}
        </p>
      )}
    </Panel>
  );
}

/** "Pushing began": marks the start of the second stage on the grid. */
export function PushingForm({
  patientUuid,
  visit,
  settings,
  onClose,
  onSaved,
  activeLabourDiagnosedAt,
}: Common & { activeLabourDiagnosedAt: number }) {
  const { t } = useTranslation();
  const [when, setWhen] = useState(() => toField(Date.now()));
  const { saving, failed, run } = useSave(onSaved);
  const at = fromField(when);
  const refusal = at === undefined ? 'missing' : refuseTime(at, Date.now(), activeLabourDiagnosedAt);
  const problem =
    refusal === 'missing'
      ? t('needPushingAt', 'Give the time pushing began.')
      : refusal === 'inTheFuture'
        ? t('pushingInFuture', 'The time pushing began cannot be in the future.')
        : refusal === 'beforeActiveLabour'
          ? t('pushingBeforeLabour', 'Pushing cannot begin before active labour was diagnosed.')
          : undefined;
  return (
    <Panel
      attribute="data-labour-care-event-form"
      title={t('pushingBegan', 'Pushing began')}
      onClose={onClose}
      buttons={buttons(
        t('cancel', 'Cancel'),
        onClose,
        t('save', 'Save'),
        'data-labour-care-event-save',
        problem !== undefined || saving,
        () => {
          if (at !== undefined) void run(() => savePushing(patientUuid, visit, settings, at));
        },
      )}
    >
      <p className="lcg-quiet">
        {t(
          'pushingExplained',
          'From this time the columns of the grid are 15 minutes, as on the Guide.',
        )}
      </p>
      <div className="lcg-field">
        <label htmlFor="lcg-pushing-at">{t('pushingAt', 'Time pushing began')}</label>
        <input
          id="lcg-pushing-at"
          type="datetime-local"
          data-labour-care-field="at"
          value={when}
          onChange={(e) => {
            setWhen(e.target.value);
          }}
        />
        {problem !== undefined && (
          <div className="lcg-red" data-labour-care-field-error="at">
            {problem}
          </div>
        )}
      </div>
      {failed && (
        <p className="lcg-red" data-labour-care-event-failed="">
          {t('eventNotSaved', 'This was not saved. Nothing here is lost: try Save again.')}
        </p>
      )}
    </Panel>
  );
}

/** How the record ends: five reasons, none chosen beforehand (rule E3). */
export function EndForm({
  patientUuid,
  visit,
  settings,
  record,
  onClose,
  onSaved,
}: Common & { record: LabourRecord }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<EndReason | ''>('');
  const [when, setWhen] = useState(() => toField(Date.now()));
  const [to, setTo] = useState('');
  const [why, setWhy] = useState('');
  const { saving, failed, run } = useSave(onSaved);
  const labels: Record<EndReason, string> = {
    spontaneousVaginalBirth: t('reasonSpontaneous', 'Spontaneous vaginal birth'),
    assistedVaginalBirth: t('reasonAssisted', 'Assisted vaginal birth (vacuum or forceps)'),
    caesareanBirth: t('reasonCaesarean', 'Caesarean birth'),
    transferred: t('reasonTransferred', 'Transferred to another facility'),
    startedInError: t('reasonStartedInError', 'Started in error'),
  };
  const at = fromField(when);
  const chosen = reason === '' ? undefined : reason;
  const problem = endProblem(chosen, at, why, Date.now(), record.start.activeLabourDiagnosedAt);
  const timeProblem =
    chosen !== undefined && asksForTime(chosen)
      ? problem === 'noTime'
        ? t('needEndedAt', 'Give the date and time.')
        : problem === 'inTheFuture'
          ? t('endedInFuture', 'The time cannot be in the future.')
          : problem === 'beforeActiveLabour'
            ? t('endedBeforeLabour', 'The time cannot be before active labour was diagnosed.')
            : undefined
      : undefined;

  const save = () => {
    if (chosen === undefined || problem !== undefined) return;
    if (chosen === 'startedInError') {
      void run(() => voidRecord(patientUuid, visit, settings, record, why.trim()));
    } else if (at !== undefined) {
      void run(() => saveEnding(patientUuid, visit, settings, chosen, at, to));
    }
  };

  return (
    <Panel
      attribute="data-labour-care-end-form"
      title={t('endRecord', 'End the record')}
      onClose={onClose}
      buttons={buttons(
        t('cancel', 'Cancel'),
        onClose,
        t('save', 'Save'),
        'data-labour-care-end-save',
        problem !== undefined || saving,
        save,
      )}
    >
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="lcg-quiet">{t('howEnded', 'How did the record end?')}</legend>
        {END_REASONS.map((r) => (
          <label key={r} className="lcg-radio">
            <input
              type="radio"
              name="lcg-end-reason"
              data-labour-care-field="endReason"
              value={r}
              checked={reason === r}
              onChange={() => {
                setReason(r);
              }}
            />{' '}
            {labels[r]}
          </label>
        ))}
      </fieldset>
      {chosen !== undefined && asksForTime(chosen) && (
        <div className="lcg-field" style={{ marginTop: '1rem' }}>
          <label htmlFor="lcg-ended-at">
            {isBirth(chosen)
              ? t('timeOfBirth', 'Date and time of birth')
              : t('timeLeft', 'Date and time she left')}
          </label>
          <input
            id="lcg-ended-at"
            type="datetime-local"
            data-labour-care-field="endedAt"
            value={when}
            onChange={(e) => {
              setWhen(e.target.value);
            }}
          />
          {timeProblem !== undefined && (
            <div className="lcg-red" data-labour-care-field-error="endedAt">
              {timeProblem}
            </div>
          )}
        </div>
      )}
      {chosen === 'transferred' && (
        <div className="lcg-field">
          <label htmlFor="lcg-transferred-to">
            {t('transferredTo', 'Where to (may be left empty)')}
          </label>
          <input
            id="lcg-transferred-to"
            type="text"
            data-labour-care-field="transferredTo"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
            }}
          />
        </div>
      )}
      {chosen === 'startedInError' && (
        <>
          <div className="lcg-warning" data-labour-care-end-warning="">
            {t(
              'startedInErrorWarning',
              'Every observation and entry of this record will be marked entered in error with the reason you type. They stay readable, struck through, on this page. The pulse, blood pressure and temperature recorded in it will no longer show on the chart\'s Vitals & Biometrics page. A new record can then be started.',
            )}
          </div>
          <div className="lcg-field">
            <label htmlFor="lcg-end-why">{t('errorReason', 'Reason (required)')}</label>
            <input
              id="lcg-end-why"
              type="text"
              data-labour-care-field="errorReason"
              value={why}
              onChange={(e) => {
                setWhy(e.target.value);
              }}
            />
          </div>
        </>
      )}
      {failed && (
        <p className="lcg-red" data-labour-care-end-failed="">
          {t('endNotSaved', 'The record was not ended. Nothing here is lost: try Save again.')}
        </p>
      )}
    </Panel>
  );
}

/** "Entered in error": a reason is required; the observation stays on the record, struck through. */
export function ErrorForm({
  patientUuid,
  visit,
  settings,
  correction,
  onClose,
  onSaved,
}: Common & { correction: Correction }) {
  const { t } = useTranslation();
  const [why, setWhy] = useState('');
  const { saving, failed, run } = useSave(onSaved);
  return (
    <Panel
      attribute="data-labour-care-error-form"
      title={t('enteredInError', 'Entered in error')}
      onClose={onClose}
      buttons={buttons(
        t('cancel', 'Cancel'),
        onClose,
        t('markEnteredInError', 'Mark entered in error'),
        'data-labour-care-error-save',
        why.trim() === '' || saving,
        () => void run(() => voidObservations(patientUuid, visit, settings, correction.uuids, why.trim())),
      )}
    >
      <p>
        {t('errorExplained', 'Mark {{what}} as entered in error. It stays on the record, struck through. The right value is a new observation.', {
          what: correction.what,
          interpolation: { escapeValue: false },
        })}
      </p>
      <div className="lcg-field">
        <label htmlFor="lcg-error-why">{t('errorReason', 'Reason (required)')}</label>
        <textarea
          id="lcg-error-why"
          data-labour-care-field="errorReason"
          value={why}
          onChange={(e) => {
            setWhy(e.target.value);
          }}
        />
      </div>
      {failed && (
        <p className="lcg-red" data-labour-care-error-failed="">
          {t('errorNotSaved', 'This was not saved. Nothing here is lost: try again.')}
        </p>
      )}
    </Panel>
  );
}
