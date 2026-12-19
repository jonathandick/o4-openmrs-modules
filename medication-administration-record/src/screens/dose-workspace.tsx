// "Record a dose": the form in the patient chart's side panel (O3's workspace). A touched form
// reports unsaved changes, so O3 asks before it is thrown away. Nothing is saved until Save is
// pressed; a refused save leaves the form as it was.
import React, { useEffect, useState } from 'react';
import { useConfig, useSession, Workspace2 } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { orderKind } from '../clinical/orders.ts';
import { givenTimeRefusal, recordRefusals, recordTime, type Outcome, type TimeRefusal } from '../clinical/recording.ts';
import { windowMinutes } from '../clinical/schedule.ts';
import type { Order } from '../clinical/types.ts';
import { readChoices, readOrders, saveDose, type Choice } from '../data/mar.ts';
import type { Settings } from '../settings.ts';
import { longDay, nowOnTheClock, SAVED_EVENT } from './format.ts';
import { styles } from './styles.ts';

interface Props {
  workspaceProps: { orderId: string; due: string | null; patientUuid: string } | null;
  closeWorkspace: (options?: { closeWindow?: boolean; discardUnsavedChanges?: boolean }) => Promise<boolean>;
}

export function DoseWorkspace({ workspaceProps, closeWorkspace }: Props) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const session = useSession();
  const orderId = workspaceProps?.orderId ?? '';
  const due = workspaceProps?.due ?? null;
  const patientUuid = workspaceProps?.patientUuid ?? '';

  const [order, setOrder] = useState<Order | null>(null);
  const [lists, setLists] = useState<{ notGiven: Choice[]; held: Choice[] }>({ notGiven: [], held: [] });
  const [readFailed, setReadFailed] = useState(false);
  const [now, setNow] = useState(nowOnTheClock());
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | ''>('');
  const [date, setDate] = useState(nowOnTheClock().slice(0, 10));
  const [time, setTime] = useState(nowOnTheClock().slice(11, 16));
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const [orders, notGiven, held] = await Promise.all([
          readOrders(patientUuid, settings),
          readChoices(settings.notGivenReasons),
          readChoices(settings.heldReasons),
        ]);
        if (!current) return;
        setOrder(orders.find((o) => o.id === orderId) ?? null);
        setLists({ notGiven, held });
      } catch {
        if (current) setReadFailed(true);
      }
    })();
    return () => {
      current = false;
    };
  }, [patientUuid, orderId, settings]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(nowOnTheClock());
    }, 15000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setTouched(true);
    setFailed(false);
  };

  const providerUuid = session?.currentProvider?.uuid;
  const kind = order === null ? 'noSetTimes' : orderKind(order);
  const offered: Outcome[] = kind === 'scheduled' ? ['given', 'notGiven', 'held'] : ['given'];
  const reasonList = outcome === 'notGiven' ? lists.notGiven : outcome === 'held' ? lists.held : [];

  const timeProblem: TimeRefusal | null =
    order === null || outcome !== 'given' ? null : givenTimeRefusal(date === '' || time === '' ? null : `${date}T${time}`, { order, due, now });
  const refusals = recordRefusals({
    outcome,
    reason,
    note,
    otherReason: settings.concepts.otherReason,
    kind,
  });
  const noProvider = providerUuid === undefined;
  const canSave = order !== null && refusals.length === 0 && timeProblem === null && !noProvider && !saving;
  const problemOf = (field: 'outcome' | 'reason' | 'note') => refusals.find((r) => r.field === field);

  const save = async () => {
    if (!canSave || order === null || outcome === '') return;
    setSaving(true);
    setFailed(false);
    try {
      await saveDose(
        {
          patientUuid,
          orderId,
          outcome,
          at: recordTime(outcome, `${date}T${time}`, nowOnTheClock()),
          scheduled: due,
          reason: outcome === 'given' ? '' : reason,
          note,
          locationUuid: session?.sessionLocation?.uuid ?? '',
          providerUuid,
        },
        settings,
      );
      window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { patientUuid } }));
      await closeWorkspace({ discardUnsavedChanges: true });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  const timeText: Record<TimeRefusal, string> = {
    required: t('timeRequired', 'The time given needs an answer.'),
    future: t('timeFuture', 'The time cannot be in the future.'),
    beforeStart: t('timeBeforeStart', 'The time cannot be before the order started.'),
    tooEarly: t('timeTooEarly', 'The time is too early: it is more than the window before the due time.'),
  };
  const outcomeLabel: Record<Outcome, string> = {
    given: t('outcomeGiven', 'Given'),
    notGiven: t('outcomeNotGiven', 'Not given'),
    held: t('outcomeHeld', 'Held'),
  };
  const win = order === null ? null : windowMinutes(order.perDay);

  return (
    <Workspace2 title={t('recordADose', 'Record a dose')} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="mar-form" data-mar-dose-form="" data-order={orderId} data-due={due ?? ''}>
        {readFailed && <p className="mar-red">{t('readFailed', 'The medication administration record could not be read. Nothing is shown.')}</p>}
        {order !== null && (
          <div className="mar-summary-order">
            <strong>{order.name}</strong>
            <div>
              {[order.dose === null ? null : `${String(order.dose)}${order.doseUnit === null ? '' : ` ${order.doseUnit}`}`, order.route, order.frequency]
                .filter((x): x is string => x !== null && x !== '')
                .join(' \u00b7 ')}
            </div>
            <div>
              {due !== null
                ? t('dueAt', 'Due {{time}}, {{day}}', { time: due.slice(11, 16), day: longDay(due.slice(0, 10)) })
                : kind === 'asNeeded'
                  ? t('asNeeded', 'As needed')
                  : t('noSetTimes', 'No set times')}
            </div>
          </div>
        )}
        {noProvider && (
          <p className="mar-red" data-mar-no-provider="">
            {t('noProvider', 'Your user has no provider record, so a dose cannot be recorded.')}
          </p>
        )}
        <div>
          <span className="mar-label">{t('outcome', 'Outcome')}</span>
          <div className="mar-radios" role="radiogroup" data-mar-field="outcome">
            {offered.map((o) => (
              <label key={o} htmlFor={`mar-outcome-${o}`}>
                <input
                  type="radio"
                  id={`mar-outcome-${o}`}
                  name="mar-outcome"
                  value={o}
                  checked={outcome === o}
                  onChange={() => {
                    touch(setOutcome)(o);
                    setReason('');
                  }}
                />
                {outcomeLabel[o]}
              </label>
            ))}
          </div>
          {touched && outcome === '' && (
            <div className="mar-error" data-mar-field-error="outcome" data-reason="required">
              {t('required', 'This needs an answer.')}
            </div>
          )}
        </div>
        {outcome === 'given' && (
          <>
            <div>
              <span className="mar-label">{t('timeGiven', 'Time given')}</span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="date"
                  data-mar-field="date"
                  aria-label={t('dateGiven', 'Date given')}
                  value={date}
                  aria-invalid={timeProblem !== null}
                  onChange={(e) => {
                    touch(setDate)(e.target.value);
                  }}
                />
                <input
                  type="time"
                  data-mar-field="time"
                  aria-label={t('timeOfDay', 'Time of day')}
                  value={time}
                  aria-invalid={timeProblem !== null}
                  onChange={(e) => {
                    touch(setTime)(e.target.value);
                  }}
                />
              </div>
              {timeProblem === null && due !== null && win !== null && (
                <div className="mar-quiet">{t('onTimeHint', 'On time: within {{minutes}} minutes of {{time}}.', { minutes: win, time: due.slice(11, 16) })}</div>
              )}
              {timeProblem !== null && (
                <div className="mar-error" data-mar-field-error="time" data-reason={timeProblem}>
                  {timeText[timeProblem]}
                </div>
              )}
            </div>
            <div>
              <span className="mar-label">{t('givenBy', 'Given by')}</span>
              <div data-mar-given-by="">{session?.user?.person?.display ?? session?.user?.display ?? ''}</div>
            </div>
          </>
        )}
        {(outcome === 'notGiven' || outcome === 'held') && (
          <div>
            <label className="mar-label" htmlFor="mar-reason">{t('reason', 'Reason')}</label>
            <select
              id="mar-reason"
              data-mar-field="reason"
              value={reason}
              aria-invalid={problemOf('reason') !== undefined}
              onChange={(e) => {
                touch(setReason)(e.target.value);
              }}
            >
              <option value="">{t('chooseReason', 'Choose a reason')}</option>
              {reasonList.map((r) => (
                <option key={r.uuid} value={r.uuid}>
                  {r.name}
                </option>
              ))}
            </select>
            {problemOf('reason') !== undefined && (
              <div className="mar-error" data-mar-field-error="reason" data-reason="required">
                {t('required', 'This needs an answer.')}
              </div>
            )}
          </div>
        )}
        {outcome !== '' && (
          <div>
            <label className="mar-label" htmlFor="mar-note">
              {problemOf('note') !== undefined || (outcome !== 'given' && reason === settings.concepts.otherReason)
                ? t('noteRequired', 'Note (required)')
                : t('noteOptional', 'Note (optional)')}
            </label>
            <textarea
              id="mar-note"
              data-mar-field="note"
              value={note}
              aria-invalid={problemOf('note') !== undefined}
              onChange={(e) => {
                touch(setNote)(e.target.value);
              }}
            />
            {problemOf('note') !== undefined && (
              <div className="mar-error" data-mar-field-error="note" data-reason="required">
                {t('noteNeeded', 'A note is needed when the reason is "Other".')}
              </div>
            )}
          </div>
        )}
        {failed && (
          <p className="mar-red" data-mar-save-failed="">
            {t('saveFailed', 'The dose was not saved. Nothing was changed; try again.')}
          </p>
        )}
        <div className="mar-buttons">
          <button type="button" className="cds--btn cds--btn--secondary" data-mar-cancel="" onClick={() => void closeWorkspace()}>
            {t('cancel', 'Cancel')}
          </button>
          <button type="button" className="cds--btn cds--btn--primary" data-mar-save="" disabled={!canSave} onClick={() => void save()}>
            {t('save', 'Save')}
          </button>
        </div>
      </div>
    </Workspace2>
  );
}
