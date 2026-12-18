// The side panel on the page's right: record a result, mark an order not done, read a result.
// It is the module's own, not O3's patient-chart workspace. A half-filled panel is lost when the
// user leaves the page; Cancel closes it without asking.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { doneAtRefusal, isBlank } from '../clinical/checks.ts';
import type { Order, Result } from '../data/orders.ts';
import type { NotDoneReason } from '../settings.ts';
import { kindName, longTime, patientLine, shortDate, studyLine, urgencyName } from './format.ts';

function Frame({ name, id, title, onClose, children }: { name: string; id: string; title: string; onClose: () => void; children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <aside className="piw-panel" data-piw-panel={name} data-id={id} aria-label={title}>
      <header>
        <span>{title}</span>
        <button type="button" aria-label={t('close', 'Close')} data-piw-close-icon="" onClick={onClose}>
          ✕
        </button>
      </header>
      <div className="piw-panel-body">{children}</div>
    </aside>
  );
}

function Mocked() {
  const { t } = useTranslation();
  return (
    <span className="piw-tag" data-mocked="">
      {t('mocked', 'mocked')}
    </span>
  );
}

function Error({ name, reason, text }: { name: string; reason: string; text: string }) {
  return (
    <div className="piw-error" data-piw-field-error={name} data-reason={reason}>
      {text}
    </div>
  );
}

function Refused({ text }: { text: string | undefined }) {
  if (text === undefined) return null;
  return (
    <p className="piw-refused" data-piw-refused="">
      {text}
    </p>
  );
}

export function RecordPanel({
  order,
  now,
  refused,
  onSave,
  onCancel,
}: {
  order: Order;
  now: string;
  refused: string | undefined;
  onSave: (doneAt: string, result: Result) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const imaging = order.kind === 'imaging';
  const [doneAt, setDoneAt] = useState(now);
  const [findings, setFindings] = useState('');
  const [impression, setImpression] = useState('');
  const [note, setNote] = useState('');
  const [complications, setComplications] = useState<'none' | 'yes' | ''>('');
  const [complicationsText, setComplicationsText] = useState('');

  const startedAt = order.startedAt ?? now;
  const timeRefusal = doneAt === '' ? 'required' : doneAtRefusal(doneAt, { startedAt, now });
  const required = (text: string) => isBlank(text);
  const problems: string[] = [];
  if (timeRefusal !== null) problems.push('doneAt');
  if (imaging && required(findings)) problems.push('findings');
  if (!imaging && required(note)) problems.push('procedureNote');
  if (!imaging && complications === '') problems.push('complications');
  if (!imaging && complications === 'yes' && required(complicationsText)) problems.push('complicationsText');

  const save = () => {
    const result: Result = imaging
      ? { findings: findings.trim(), ...(isBlank(impression) ? {} : { impression: impression.trim() }) }
      : complications === 'yes'
        ? { procedureNote: note.trim(), complications: 'yes', complicationsText: complicationsText.trim() }
        : { procedureNote: note.trim(), complications: 'none' };
    onSave(doneAt, result);
  };

  const requiredText = t('errRequired', 'Required.');
  return (
    <Frame name="record" id={order.id} title={t('recordTitle', 'Record result: {{order}}', { order: order.name })} onClose={onCancel}>
      <div className="piw-ro">
        <label>{t('patient', 'Patient')}</label>
        {order.patient.name} · {patientLine(t, order.patient)}
      </div>
      <div className="piw-ro">
        <label>{t('order', 'Order')}</label>
        {t('recordOrderLine', '{{order}} · {{urgency}} · started {{started}}', {
          order: order.name,
          urgency: urgencyName(t, order.urgency).toLowerCase(),
          started: longTime(t, startedAt),
        })}
      </div>
      {imaging && order.study !== null && (
        <div className="piw-ro" data-piw-study="">
          <label>{t('images', 'Images')}</label>
          {studyLine(t, order.study, true)} <Mocked />
        </div>
      )}
      <div className="piw-field">
        <label htmlFor="piw-done-at">{t('doneAt', 'Done at')}</label>
        <input
          id="piw-done-at"
          type="datetime-local"
          data-piw-field="doneAt"
          data-invalid={timeRefusal !== null}
          value={doneAt}
          onChange={(e) => {
            setDoneAt(e.target.value);
          }}
        />
        {timeRefusal === 'beforeStart' && (
          <Error name="doneAt" reason="beforeStart" text={t('errBeforeStart', 'Cannot be before the order was started ({{time}}).', { time: startedAt.slice(11, 16) })} />
        )}
        {timeRefusal === 'future' && <Error name="doneAt" reason="future" text={t('errFuture', 'Cannot be in the future.')} />}
        {timeRefusal === 'required' && <Error name="doneAt" reason="required" text={requiredText} />}
      </div>
      {imaging ? (
        <>
          <div className="piw-field">
            <label htmlFor="piw-findings">{t('findings', 'Findings')}</label>
            <textarea
              id="piw-findings"
              data-piw-field="findings"
              data-invalid={required(findings)}
              value={findings}
              onChange={(e) => {
                setFindings(e.target.value);
              }}
            />
            {required(findings) && <Error name="findings" reason="required" text={t('errFindings', 'Findings are required.')} />}
          </div>
          <div className="piw-field">
            <label htmlFor="piw-impression">{t('impression', 'Impression (optional)')}</label>
            <textarea
              id="piw-impression"
              data-piw-field="impression"
              value={impression}
              onChange={(e) => {
                setImpression(e.target.value);
              }}
            />
          </div>
        </>
      ) : (
        <>
          <div className="piw-field">
            <label htmlFor="piw-note">{t('procedureNote', 'What was done and found')}</label>
            <textarea
              id="piw-note"
              data-piw-field="procedureNote"
              data-invalid={required(note)}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
              }}
            />
            {required(note) && <Error name="procedureNote" reason="required" text={t('errProcedureNote', 'What was done and found is required.')} />}
          </div>
          <fieldset className="piw-field" data-piw-field="complications">
            <legend>{t('complicationsQuestion', 'Complications?')}</legend>
            {(['none', 'yes'] as const).map((value) => (
              <label key={value} htmlFor={`piw-complications-${value}`} className="piw-radio">
                <input
                  id={`piw-complications-${value}`}
                  type="radio"
                  name="piw-complications"
                  value={value}
                  checked={complications === value}
                  onChange={() => {
                    setComplications(value);
                  }}
                />{' '}
                {value === 'none' ? t('complicationsNone', 'None') : t('complicationsYes', 'Yes')}
              </label>
            ))}
            {complications === '' && <Error name="complications" reason="required" text={t('errComplications', 'Say whether there were complications.')} />}
          </fieldset>
          {complications === 'yes' && (
            <div className="piw-field">
              <label htmlFor="piw-complications-text">{t('complicationsLabel', 'Complications')}</label>
              <textarea
                id="piw-complications-text"
                data-piw-field="complicationsText"
                data-invalid={required(complicationsText)}
                value={complicationsText}
                onChange={(e) => {
                  setComplicationsText(e.target.value);
                }}
              />
              {required(complicationsText) && (
                <Error name="complicationsText" reason="required" text={t('errComplicationsText', 'Describe the complications.')} />
              )}
            </div>
          )}
        </>
      )}
      <Refused text={refused} />
      <div className="piw-buttons">
        <button type="button" className="piw-btn" data-piw-cancel="" onClick={onCancel}>
          {t('cancel', 'Cancel')}
        </button>
        <button type="button" className="piw-btn" data-primary="" data-piw-save="" disabled={problems.length > 0} onClick={save}>
          {t('save', 'Save')}
        </button>
      </div>
    </Frame>
  );
}

export function NotDonePanel({
  order,
  reasons,
  otherReason,
  refused,
  onSave,
  onCancel,
}: {
  order: Order;
  reasons: NotDoneReason[];
  otherReason: string;
  refused: string | undefined;
  onSave: (reason: string, note: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const needsNote = reason !== '' && reason === otherReason;
  const noteMissing = needsNote && isBlank(note);
  const chosen = reasons.find((r) => r.id === reason);
  return (
    <Frame name="notDone" id={order.id} title={t('notDoneTitle', 'Not done: {{order}}', { order: order.name })} onClose={onCancel}>
      <div className="piw-ro">
        <label>{t('patient', 'Patient')}</label>
        {order.patient.name} · {patientLine(t, order.patient)}
      </div>
      <fieldset className="piw-field" data-piw-field="reason">
        <legend>{t('reasonLabel', 'Reason')}</legend>
        {reasons.map((r, i) => (
          <label key={r.id} htmlFor={`piw-reason-${String(i)}`} className="piw-radio">
            <input
              id={`piw-reason-${String(i)}`}
              type="radio"
              name="piw-reason"
              value={r.id}
              checked={reason === r.id}
              onChange={() => {
                setReason(r.id);
              }}
            />{' '}
            {r.label}
          </label>
        ))}
      </fieldset>
      <div className="piw-field">
        <label htmlFor="piw-note">{needsNote ? t('noteRequired', 'Note (required for "Other")') : t('noteOptional', 'Note (optional)')}</label>
        <textarea
          id="piw-note"
          data-piw-field="note"
          data-invalid={noteMissing}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
          }}
        />
        {noteMissing && <Error name="note" reason="required" text={t('errNote', 'Say in a few words why it was not done.')} />}
      </div>
      <Refused text={refused} />
      <div className="piw-buttons">
        <button type="button" className="piw-btn" data-piw-cancel="" onClick={onCancel}>
          {t('cancel', 'Cancel')}
        </button>
        <button
          type="button"
          className="piw-btn"
          data-primary=""
          data-piw-save=""
          disabled={chosen === undefined || noteMissing}
          onClick={() => {
            if (chosen !== undefined) onSave(chosen.label, note);
          }}
        >
          {t('save', 'Save')}
        </button>
      </div>
    </Frame>
  );
}

export function ViewPanel({ order, onClose }: { order: Order; onClose: () => void }) {
  const { t } = useTranslation();
  const result = order.result;
  const sameDay = order.startedAt !== null && order.doneAt !== null && order.startedAt.slice(0, 10) === order.doneAt.slice(0, 10);
  const startedDone =
    order.startedAt === null || order.doneAt === null
      ? ''
      : order.startedBy === order.doneBy
        ? t('startedDoneSame', '{{started}} · {{done}}, by {{by}}', {
            started: longTime(t, order.startedAt),
            done: sameDay ? order.doneAt.slice(11, 16) : longTime(t, order.doneAt),
            by: order.doneBy,
          })
        : t('startedDoneDifferent', '{{started}} by {{startedBy}} · {{done}} by {{doneBy}}', {
            started: longTime(t, order.startedAt),
            startedBy: order.startedBy,
            done: longTime(t, order.doneAt),
            doneBy: order.doneBy,
          });
  return (
    <Frame name="view" id={order.id} title={t('viewTitle', 'Result: {{order}}', { order: order.name })} onClose={onClose}>
      <div className="piw-ro">
        <label>{t('patient', 'Patient')}</label>
        {order.patient.name} · {patientLine(t, order.patient)}
      </div>
      <div className="piw-ro" data-piw-ordered="">
        <label>{t('colOrdered', 'Ordered')}</label>
        {t('viewOrdered', '{{when}}, {{urgency}}, by {{by}}. Reason: {{reason}}', {
          when: longTime(t, order.orderedAt),
          urgency: urgencyName(t, order.urgency).toLowerCase(),
          by: order.orderedBy,
          reason: order.reason,
        })}
        {order.scheduledDate !== null && ` (${t('scheduledFor', 'for {{date}}', { date: shortDate(t, order.scheduledDate) })})`}
        <span className="piw-sub">{kindName(t, order.kind)}</span>
      </div>
      <div className="piw-ro">
        <label>{t('startedDone', 'Started · done')}</label>
        {startedDone}
      </div>
      {order.kind === 'imaging' && order.study !== null && (
        <div className="piw-ro" data-piw-view-field="study">
          <label>{t('images', 'Images')}</label>
          {studyLine(t, order.study, true)} <Mocked />
          <span className="piw-sub">{t('noImagingSystem', 'No imaging system is connected; the images cannot be opened.')}</span>
        </div>
      )}
      {result?.findings !== undefined && (
        <div className="piw-ro" data-piw-view-field="findings">
          <label>{t('findings', 'Findings')}</label>
          {result.findings}
        </div>
      )}
      {result?.impression !== undefined && result.impression !== '' && (
        <div className="piw-ro" data-piw-view-field="impression">
          <label>{t('impressionPlain', 'Impression')}</label>
          {result.impression}
        </div>
      )}
      {result?.procedureNote !== undefined && (
        <div className="piw-ro" data-piw-view-field="procedureNote">
          <label>{t('procedureNote', 'What was done and found')}</label>
          {result.procedureNote}
        </div>
      )}
      {result !== null && order.kind === 'procedure' && (
        <div className="piw-ro" data-piw-view-field="complications">
          {t('complicationsLine', 'Complications: {{value}}', {
            value: result.complications === 'yes' ? (result.complicationsText ?? '') : t('complicationsNoneLower', 'none'),
          })}
        </div>
      )}
      <div className="piw-buttons">
        <button type="button" className="piw-btn" data-piw-close="" onClick={onClose}>
          {t('close', 'Close')}
        </button>
      </div>
    </Frame>
  );
}
