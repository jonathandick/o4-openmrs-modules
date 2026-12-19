// The four forms in the patient chart's side panel (O3's workspace): set the diagnosis, set the plan, record a
// cycle, change the status. A touched form reports unsaved changes, so O3 asks before it is thrown away. Nothing
// is saved until Save is pressed; a refused save leaves the form as it was.
import React, { useEffect, useState, type ReactNode } from 'react';
import { useSession, Workspace2 } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { cycleRefusals, diagnosisRefusals, planRefusals, recordTime, statusRefusals } from '../clinical/forms.ts';
import { ECOG_GRADES } from '../clinical/performance.ts';
import { dueState } from '../clinical/treatment.ts';
import type { Course, PlanRecord, ProgrammeState, Refusal, Status } from '../clinical/types.ts';
import { changeStatus, saveCycle, saveDiagnosis, savePlan, type Choice } from '../data/oncology.ts';
import { STATE_SETTINGS, type Settings } from '../settings.ts';
import { longDay, nowOnTheClock, SAVED_EVENT, shortDay } from './format.ts';
import { styles } from './styles.ts';

type Close = (options?: { closeWindow?: boolean; discardUnsavedChanges?: boolean }) => Promise<boolean>;

interface Handed {
  patientUuid: string;
  enrolmentId: string;
  recorded: ProgrammeState | null;
  recordedStatus: Status | null;
  plan: PlanRecord | null;
  course: Course;
  diagnoses: Choice[];
  deferralReasons: Choice[];
  settings: Settings;
}
interface Props {
  workspaceProps: Handed | null;
  closeWorkspace: Close;
}

/** The form state every form shares: touched, saving, failed. */
function useForm(close: Close, patientUuid: string) {
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setTouched(true);
    setFailed(false);
  };
  const run = async (save: () => Promise<void>) => {
    setSaving(true);
    setFailed(false);
    try {
      await save();
      window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { patientUuid } }));
      await close({ discardUnsavedChanges: true });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };
  return { touched, saving, failed, touch, run };
}

function useToday(): string {
  const [now, setNow] = useState(nowOnTheClock());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(nowOnTheClock());
    }, 15000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

function Shell({
  title,
  form,
  touched,
  failed,
  canSave,
  saving,
  save,
  close,
  needsProvider,
  children,
}: {
  title: string;
  form: string;
  touched: boolean;
  failed: boolean;
  canSave: boolean;
  saving: boolean;
  save: () => void;
  close: Close;
  needsProvider: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const session = useSession();
  const noProvider = needsProvider && session?.currentProvider?.uuid === undefined;
  return (
    <Workspace2 title={title} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="onc-form" data-onc-form={form}>
        {children}
        {needsProvider && !noProvider && (
          <div>
            <span className="onc-label">{t('recordedBy', 'Recorded by')}</span>
            <div data-onc-recorded-by="">{session?.user?.person?.display ?? session?.user?.display ?? ''}</div>
          </div>
        )}
        {noProvider && (
          <p className="onc-red" data-onc-no-provider="">
            {t('noProvider', 'Your user has no provider record, so nothing can be recorded.')}
          </p>
        )}
        {failed && (
          <p className="onc-red" data-onc-save-failed="">
            {t('saveFailed', 'It was not saved. Nothing was changed; try again.')}
          </p>
        )}
        <div className="onc-buttons">
          <button type="button" className="cds--btn cds--btn--secondary" data-onc-cancel="" onClick={() => void close()}>
            {t('cancel', 'Cancel')}
          </button>
          <button type="button" className="cds--btn cds--btn--primary" data-onc-save="" disabled={!canSave || noProvider || saving} onClick={save}>
            {t('save', 'Save')}
          </button>
        </div>
      </div>
    </Workspace2>
  );
}

/** One field's label, input and error. */
function Field({ name, label, error, children }: { name: string; label: string; error: Refusal | undefined; children: ReactNode }) {
  const { t } = useTranslation();
  const text: Record<Refusal['reason'], string> = {
    required: t('errRequired', 'This needs an answer.'),
    future: t('errFuture', 'The date cannot be in the future.'),
    tooLong: t('errTooLong', 'This is too long.'),
    range: t('errRange', 'This is out of range.'),
    beforeCurrent: t('errBeforeCurrent', 'The date cannot be before the current one began.'),
    beforePlan: t('errBeforePlan', 'The date cannot be before the plan started.'),
    beforeLast: t('errBeforeLast', 'The date must be after the last cycle given.'),
    notAfter: t('errNotAfter', 'The new date must be after the date of this record.'),
  };
  return (
    <div>
      <label className="onc-label" htmlFor={`onc-${name}`}>
        {label}
      </label>
      {children}
      {error !== undefined && (
        <div className="onc-error" data-onc-field-error={name} data-reason={error.reason}>
          {error.reason === 'range' && name === 'cycles'
            ? t('errCyclesRange', 'A whole number from 1 to 30.')
            : error.reason === 'range' && name === 'length'
              ? t('errLengthRange', 'A whole number of days from 7 to 90.')
              : text[error.reason]}
        </div>
      )}
    </div>
  );
}

const errorOf = (list: Refusal[], field: string, touched: boolean): Refusal | undefined =>
  list.find((r) => r.field === field && (touched || r.reason !== 'required'));

const locationOf = (session: ReturnType<typeof useSession>): string => session?.sessionLocation?.uuid ?? '';

// ---- Set diagnosis (F3) ----
export function DiagnosisWorkspace({ workspaceProps, closeWorkspace }: Props) {
  const { t } = useTranslation();
  const session = useSession();
  const now = useToday();
  const today = now.slice(0, 10);
  const h = workspaceProps;
  const f = useForm(closeWorkspace, h?.patientUuid ?? '');
  const [diagnosis, setDiagnosis] = useState('');
  const [diagnosed, setDiagnosed] = useState('');
  const [stage, setStage] = useState('');
  const [note, setNote] = useState('');
  const refusals = diagnosisRefusals({ diagnosis, diagnosed, note, today });
  const save = () => {
    if (h === null) return;
    void f.run(() =>
      saveDiagnosis(
        { patientUuid: h.patientUuid, at: recordTime(today, nowOnTheClock()), locationUuid: locationOf(session), providerUuid: session?.currentProvider?.uuid },
        { diagnosis, diagnosed, stage, note },
        h.settings,
      ),
    );
  };
  return (
    <Shell
      title={t('setDiagnosis', 'Set diagnosis')}
      form="diagnosis"
      touched={f.touched}
      failed={f.failed}
      canSave={h !== null && refusals.length === 0}
      saving={f.saving}
      save={save}
      close={closeWorkspace}
      needsProvider
    >
      <Field name="diagnosis" label={t('diagnosisLabel', 'Diagnosis')} error={errorOf(refusals, 'diagnosis', f.touched)}>
        <select id="onc-diagnosis" data-onc-field="diagnosis" value={diagnosis} onChange={(e) => { f.touch(setDiagnosis)(e.target.value); }}>
          <option value="">{t('chooseDiagnosis', 'Choose a diagnosis')}</option>
          {(h?.diagnoses ?? []).map((d) => (
            <option key={d.uuid} value={d.uuid}>{d.name}</option>
          ))}
        </select>
      </Field>
      <Field name="diagnosed" label={t('dateOfDiagnosis', 'Date of diagnosis')} error={errorOf(refusals, 'diagnosed', f.touched)}>
        <input id="onc-diagnosed" type="date" data-onc-field="diagnosed" value={diagnosed} onChange={(e) => { f.touch(setDiagnosed)(e.target.value); }} />
      </Field>
      <Field name="stage" label={t('stageOptional', 'Stage (optional)')} error={undefined}>
        <select id="onc-stage" data-onc-field="stage" value={stage} onChange={(e) => { f.touch(setStage)(e.target.value); }}>
          <option value="">{t('noStage', 'Not recorded')}</option>
          {['I', 'II', 'III', 'IV'].map((s) => (
            <option key={s} value={s}>{t('stage', 'Stage {{stage}}', { stage: s })}</option>
          ))}
        </select>
      </Field>
      <Field name="note" label={t('stageNote', 'Stage note (optional)')} error={errorOf(refusals, 'note', f.touched)}>
        <textarea id="onc-note" data-onc-field="note" value={note} onChange={(e) => { f.touch(setNote)(e.target.value); }} />
      </Field>
    </Shell>
  );
}

// ---- Set plan (F4) ----
export function PlanWorkspace({ workspaceProps, closeWorkspace }: Props) {
  const { t } = useTranslation();
  const session = useSession();
  const now = useToday();
  const today = now.slice(0, 10);
  const h = workspaceProps;
  const f = useForm(closeWorkspace, h?.patientUuid ?? '');
  const [name, setName] = useState('');
  const [intent, setIntent] = useState('');
  const [cycles, setCycles] = useState('');
  const [length, setLength] = useState('');
  const [date, setDate] = useState(today);
  const current = h?.plan ?? null;
  const refusals = planRefusals({ name, intent, cycles, length, date, current, today });
  const save = () => {
    if (h === null || (intent !== 'curative' && intent !== 'palliative')) return;
    void f.run(() =>
      savePlan(
        { patientUuid: h.patientUuid, at: recordTime(date, nowOnTheClock()), locationUuid: locationOf(session), providerUuid: session?.currentProvider?.uuid },
        { name, intent, cycles: Number(cycles.trim()), length: Number(length.trim()) },
        h.settings,
      ),
    );
  };
  return (
    <Shell
      title={t('setPlan', 'Set plan')}
      form="plan"
      touched={f.touched}
      failed={f.failed}
      canSave={h !== null && refusals.length === 0}
      saving={f.saving}
      save={save}
      close={closeWorkspace}
      needsProvider
    >
      {current !== null && h !== null && (
        <div className="onc-summary" data-onc-replaces="">
          {t('replaces', 'This replaces {{name}} ({{given}} of {{total}} cycles given). Cycles are counted again from 1 under the new plan.', {
            name: current.name ?? '',
            given: h.course.given,
            total: h.course.planned,
          })}
        </div>
      )}
      <p className="onc-quiet">{t('noDrugs', 'A plan is a name, an intent, a number of cycles and a cycle length. No drug or dose is recorded.')}</p>
      <Field name="name" label={t('planName', 'Plan name')} error={errorOf(refusals, 'name', f.touched)}>
        <input id="onc-name" type="text" data-onc-field="name" value={name} onChange={(e) => { f.touch(setName)(e.target.value); }} />
      </Field>
      <div>
        <span className="onc-label">{t('intent', 'Treatment intent')}</span>
        <div className="onc-radios" role="radiogroup" data-onc-field="intent">
          {(['curative', 'palliative'] as const).map((i) => (
            <label key={i} htmlFor={`onc-intent-${i}`}>
              <input type="radio" id={`onc-intent-${i}`} name="onc-intent" value={i} checked={intent === i} onChange={() => { f.touch(setIntent)(i); }} />
              {i === 'curative' ? t('curative', 'Curative') : t('palliative', 'Palliative')}
            </label>
          ))}
        </div>
        {errorOf(refusals, 'intent', f.touched) !== undefined && (
          <div className="onc-error" data-onc-field-error="intent" data-reason="required">{t('errRequired', 'This needs an answer.')}</div>
        )}
      </div>
      <Field name="cycles" label={t('numberOfCycles', 'Number of cycles')} error={errorOf(refusals, 'cycles', f.touched)}>
        <input id="onc-cycles" type="text" inputMode="numeric" data-onc-field="cycles" value={cycles} onChange={(e) => { f.touch(setCycles)(e.target.value); }} />
      </Field>
      <Field name="length" label={t('cycleLength', 'Cycle length in days')} error={errorOf(refusals, 'length', f.touched)}>
        <input id="onc-length" type="text" inputMode="numeric" data-onc-field="length" value={length} onChange={(e) => { f.touch(setLength)(e.target.value); }} />
      </Field>
      <Field name="date" label={t('startDate', 'Start date')} error={errorOf(refusals, 'date', f.touched)}>
        <input id="onc-date" type="date" data-onc-field="date" value={date} onChange={(e) => { f.touch(setDate)(e.target.value); }} />
      </Field>
    </Shell>
  );
}

// ---- Record a cycle (F5) ----
export function CycleWorkspace({ workspaceProps, closeWorkspace }: Props) {
  const { t } = useTranslation();
  const session = useSession();
  const now = useToday();
  const today = now.slice(0, 10);
  const h = workspaceProps;
  const f = useForm(closeWorkspace, h?.patientUuid ?? '');
  const [outcome, setOutcome] = useState('');
  const [date, setDate] = useState(today);
  const [ecog, setEcog] = useState('');
  const [reason, setReason] = useState('');
  const [newDate, setNewDate] = useState('');
  const [note, setNote] = useState('');
  const plan = h?.plan ?? null;
  const out = outcome === 'given' || outcome === 'deferred' ? outcome : null;
  const refusals =
    plan === null || h === null
      ? [{ field: 'outcome', reason: 'required' } as Refusal]
      : cycleRefusals({ outcome: out, date, reason, newDate, note, otherReason: h.settings.concepts.otherReason, plan, last: h.course.last, today });
  const next = h?.course.next ?? null;
  const state = next?.due == null ? null : dueState(next.due, today);
  const save = () => {
    if (h === null || out === null) return;
    void f.run(() =>
      saveCycle(
        { patientUuid: h.patientUuid, at: recordTime(date, nowOnTheClock()), locationUuid: locationOf(session), providerUuid: session?.currentProvider?.uuid },
        { outcome: out, reason, newDate, ecog, note },
        h.settings,
      ),
    );
  };
  const noteRequired = out === 'deferred' && reason !== '' && reason === h?.settings.concepts.otherReason;
  return (
    <Shell
      title={t('recordCycle', 'Record a cycle')}
      form="cycle"
      touched={f.touched}
      failed={f.failed}
      canSave={h !== null && refusals.length === 0}
      saving={f.saving}
      save={save}
      close={closeWorkspace}
      needsProvider
    >
      {plan !== null && next !== null && (
        <div className="onc-summary">
          <strong data-onc-cycle-number={String(next.number)}>
            {t('cycleOfPlan', 'Cycle {{n}} of {{total}} · {{plan}}', { n: next.number, total: h?.course.planned ?? 0, plan: plan.name ?? '' })}
          </strong>
          <div>
            {next.due === null
              ? t('cycle1NotGiven', 'Cycle 1 not yet given')
              : `${t('nextDue', 'Cycle {{n}} due {{date}}', { n: next.number, date: longDay(next.due) })}${
                  state === null ? '' : state.dueState === 'overdue' ? ` \u00b7 ${t('overdue', 'Overdue · {{days}} days', { days: state.daysLate ?? 0 })}` : state.dueState === 'due' ? ` \u00b7 ${t('due', 'Due')}` : ` \u00b7 ${t('notYetDueShort', 'Not yet due')}`
                }`}
          </div>
        </div>
      )}
      <div>
        <span className="onc-label">{t('outcome', 'Outcome')}</span>
        <div className="onc-radios" role="radiogroup" data-onc-field="outcome">
          {(['given', 'deferred'] as const).map((o) => (
            <label key={o} htmlFor={`onc-outcome-${o}`}>
              <input type="radio" id={`onc-outcome-${o}`} name="onc-outcome" value={o} checked={outcome === o} onChange={() => { f.touch(setOutcome)(o); setReason(''); setNewDate(''); }} />
              {o === 'given' ? t('given', 'Given') : t('deferred', 'Deferred')}
            </label>
          ))}
        </div>
        {errorOf(refusals, 'outcome', f.touched) !== undefined && (
          <div className="onc-error" data-onc-field-error="outcome" data-reason="required">{t('errRequired', 'This needs an answer.')}</div>
        )}
      </div>
      <Field name="date" label={t('date', 'Date')} error={errorOf(refusals, 'date', f.touched)}>
        <input id="onc-date" type="date" data-onc-field="date" value={date} onChange={(e) => { f.touch(setDate)(e.target.value); }} />
      </Field>
      <Field name="ecog" label={t('ecogOptional', 'ECOG performance status (optional)')} error={undefined}>
        <select id="onc-ecog" data-onc-field="ecog" value={ecog} onChange={(e) => { f.touch(setEcog)(e.target.value); }}>
          <option value="">{t('ecogNone', 'Not recorded')}</option>
          {ECOG_GRADES.filter((g) => g.grade <= 4).map((g) => (
            <option key={g.grade} value={String(g.grade)}>{`${String(g.grade)} \u2013 ${g.words}`}</option>
          ))}
        </select>
      </Field>
      {out === 'deferred' && (
        <>
          <Field name="reason" label={t('reason', 'Reason')} error={errorOf(refusals, 'reason', f.touched)}>
            <select id="onc-reason" data-onc-field="reason" value={reason} onChange={(e) => { f.touch(setReason)(e.target.value); }}>
              <option value="">{t('chooseReason', 'Choose a reason')}</option>
              {(h?.deferralReasons ?? []).map((r) => (
                <option key={r.uuid} value={r.uuid}>{r.name}</option>
              ))}
            </select>
          </Field>
          <Field name="newDate" label={t('newDateLabel', 'New date for the cycle')} error={errorOf(refusals, 'newDate', f.touched)}>
            <input id="onc-newDate" type="date" data-onc-field="newDate" value={newDate} onChange={(e) => { f.touch(setNewDate)(e.target.value); }} />
          </Field>
        </>
      )}
      {out !== null && (
        <Field name="note" label={noteRequired ? t('noteRequired', 'Note (required)') : t('noteOptional', 'Note (optional)')} error={errorOf(refusals, 'note', f.touched)}>
          <textarea id="onc-note" data-onc-field="note" value={note} onChange={(e) => { f.touch(setNote)(e.target.value); }} />
        </Field>
      )}
    </Shell>
  );
}

// ---- Change status (F6) ----
export function StatusWorkspace({ workspaceProps, closeWorkspace }: Props) {
  const { t } = useTranslation();
  const now = useToday();
  const today = now.slice(0, 10);
  const h = workspaceProps;
  const f = useForm(closeWorkspace, h?.patientUuid ?? '');
  const [status, setStatus] = useState('');
  const [date, setDate] = useState(today);
  const recorded = h?.recorded ?? null;
  const refusals = statusRefusals({ status, date, recorded, today });
  const names: Record<Status, string> = {
    onTreatment: t('statusOnTreatment', 'On treatment'),
    followUp: t('statusFollowUp', 'In follow-up'),
    palliativeCare: t('statusPalliativeCare', 'Palliative care'),
    lostToFollowUp: t('statusLostToFollowUp', 'Lost to follow-up'),
    died: t('statusDied', 'Died'),
  };
  const save = () => {
    const chosen = STATE_SETTINGS.find((s) => s === status);
    if (h === null || chosen === undefined) return;
    void f.run(() => changeStatus(h.enrolmentId, chosen, date, h.settings));
  };
  return (
    <Shell
      title={t('changeStatus', 'Change status')}
      form="status"
      touched={f.touched}
      failed={f.failed}
      canSave={h !== null && refusals.length === 0}
      saving={f.saving}
      save={save}
      close={closeWorkspace}
      needsProvider={false}
    >
      <div className="onc-summary" data-onc-recorded-status="">
        {recorded === null || recorded.status === null
          ? t('recordedNone', 'Recorded: none')
          : t('recordedAs', 'Recorded: {{status}} since {{date}}', { status: names[recorded.status], date: shortDay(recorded.start) })}
      </div>
      <Field name="status" label={t('newStatus', 'New status')} error={errorOf(refusals, 'status', f.touched)}>
        <select id="onc-status" data-onc-field="status" value={status} onChange={(e) => { f.touch(setStatus)(e.target.value); }}>
          <option value="">{t('chooseStatus', 'Choose a status')}</option>
          {STATE_SETTINGS.filter((s) => s !== recorded?.status).map((s) => (
            <option key={s} value={s}>{names[s]}</option>
          ))}
        </select>
      </Field>
      <Field name="date" label={status === 'died' ? t('dateOfDeath', 'Date of death') : t('date', 'Date')} error={errorOf(refusals, 'date', f.touched)}>
        <input id="onc-date" type="date" data-onc-field="date" value={date} onChange={(e) => { f.touch(setDate)(e.target.value); }} />
      </Field>
      {status === 'died' && (
        <p className="onc-quiet" data-onc-died-note="">
          {t('diedNote', "Died completes the patient's oncology programme. It does not mark the patient deceased in the record: use 'Mark patient deceased' in the patient banner's actions for that.")}
        </p>
      )}
    </Shell>
  );
}
