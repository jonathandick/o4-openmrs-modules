// "Start an episode", "Record a session" and "Close the episode": the forms in the patient chart's
// side panel (O3's workspace). A touched form reports unsaved changes, so O3 asks before it is
// thrown away. Nothing is saved until Save is pressed; a refused save leaves the form as it was.
import React, { useEffect, useState } from 'react';
import { useConfig, useSession, Workspace2 } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { CGI_IMPROVEMENT_WORDS, CGI_SEVERITY_WORDS, cgiWords } from '../clinical/cgi.ts';
import { dateRefusal, isDay, nextSessionRefusal, type DateRefusal } from '../clinical/dates.ts';
import { itemNinePositive, phq9Band, phq9Total, type ItemScore } from '../clinical/phq9.ts';
import { readBirthDate, readChoices, saveClosure, saveSession, type Choice } from '../data/mental-health.ts';
import type { Settings } from '../settings.ts';
import { SAVED_EVENT, shortDay, todayOnTheCalendar } from './format.ts';
import { styles } from './styles.ts';

interface WorkspaceProps<P> {
  workspaceProps: P | null;
  closeWorkspace: (options?: { closeWindow?: boolean; discardUnsavedChanges?: boolean }) => Promise<boolean>;
}

type Reason = DateRefusal | 'notAfterSession' | 'required';

function Radios({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <div className="mhf-radios" role="radiogroup" data-mhf-field={name}>
      {options.map((o) => (
        <label key={o.value} htmlFor={`mhf-${name}-${o.value}`}>
          <input
            type="radio"
            id={`mhf-${name}-${o.value}`}
            name={`mhf-${name}`}
            value={o.value}
            checked={value === o.value}
            onChange={() => {
              onChange(o.value);
            }}
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}

function FieldError({ name, reason, quiet }: { name: string; reason: Reason | undefined; quiet?: boolean }) {
  const { t } = useTranslation();
  if (reason === undefined) return null;
  const text: Record<Reason, string> = {
    future: t('dateFuture', 'The date cannot be in the future.'),
    beforeBirth: t('dateBeforeBirth', "The date cannot be before the patient's birth date."),
    beforeEarlier: t('dateBeforeEarlier', 'The date cannot be before the latest recorded date of this care.'),
    notAfterSession: t('notAfterSession', 'The next session must be after the date of this session.'),
    required: t('required', 'This needs an answer.'),
  };
  return (
    <div className="mhf-error" data-quiet={quiet === true ? 'true' : 'false'} data-mhf-field-error={name} data-reason={reason}>
      {text[reason]}
    </div>
  );
}

function refuseDate(date: string, rules: { today: string; birthDate: string | null; notBefore: string | null }): Reason | undefined {
  if (!isDay(date)) return 'required';
  return dateRefusal(date, rules) ?? undefined;
}

const ratingOptions = (table: Array<{ value: number; words: string }>, notAssessed: string) => [
  { value: 'notAssessed', label: notAssessed },
  ...table.map((l) => ({ value: String(l.value), label: `${String(l.value)} \u00b7 ${l.words}` })),
];

function Buttons({ saveAttr, canSave, onCancel, onSave }: { saveAttr: string; canSave: boolean; onCancel: () => void; onSave: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="mhf-buttons">
      <button type="button" className="cds--btn cds--btn--secondary" data-mhf-cancel="" onClick={onCancel}>
        {t('cancel', 'Cancel')}
      </button>
      <button type="button" className="cds--btn cds--btn--primary" {...{ [saveAttr]: '' }} disabled={!canSave} onClick={onSave}>
        {t('save', 'Save')}
      </button>
    </div>
  );
}

export function SessionWorkspace({
  workspaceProps,
  closeWorkspace,
}: WorkspaceProps<{ patientUuid: string; kind: 'baseline' | 'followUp'; notBefore: string | null }>) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const session = useSession();
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const kind = workspaceProps?.kind ?? 'baseline';
  const notBefore = workspaceProps?.notBefore ?? null;
  const today = todayOnTheCalendar();

  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [date, setDate] = useState(today);
  const [items, setItems] = useState<Array<string>>(Array.from({ length: 9 }, () => ''));
  const [evidence, setEvidence] = useState('');
  const [cgiS, setCgiS] = useState('notAssessed');
  const [cgiI, setCgiI] = useState('notAssessed');
  const [plan, setPlan] = useState('');
  const [next, setNext] = useState('');

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const b = await readBirthDate(patientUuid);
        if (current) setBirthDate(b);
      } catch {
        // A missing birth date only means it is not compared.
      }
    })();
    return () => {
      current = false;
    };
  }, [patientUuid]);

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setTouched(true);
    setFailed(false);
  };

  const scores: ItemScore[] = items.map((v) => (v === '' ? null : (Number(v) as 0 | 1 | 2 | 3)));
  const answered = scores.filter((s) => s !== null).length;
  const total = phq9Total(scores);
  const band = phq9Band(total);
  const item9Positive = itemNinePositive(scores[8] ?? null);

  const dateProblem = refuseDate(date, { today, birthDate, notBefore });
  const nextProblem: Reason | undefined =
    next === '' ? undefined : !isDay(next) ? 'required' : (nextSessionRefusal(next, date) ?? undefined);
  const problems: Record<string, Reason | undefined> = {
    date: dateProblem,
    ...Object.fromEntries(items.map((v, i) => [`item${String(i + 1)}`, v === '' ? ('required' as const) : undefined])),
    evidence: evidence === '' ? 'required' : undefined,
    nextSession: nextProblem,
  };
  const unanswered = Object.entries(problems).filter(([, why]) => why !== undefined);
  const canSave = unanswered.length === 0 && total !== null && !saving;

  const bandName: Record<string, string> = {
    minimal: t('bandMinimal', 'None\u2013minimal'),
    mild: t('bandMild', 'Mild'),
    moderate: t('bandModerate', 'Moderate'),
    moderatelySevere: t('bandModeratelySevere', 'Moderately severe'),
    severe: t('bandSevere', 'Severe'),
  };
  const answerOptions = [
    { value: '0', label: t('answer0Score', 'Not at all (0)') },
    { value: '1', label: t('answer1Score', 'Several days (1)') },
    { value: '2', label: t('answer2Score', 'More than half the days (2)') },
    { value: '3', label: t('answer3Score', 'Nearly every day (3)') },
  ];
  const questions = [
    t('item1', 'Little interest or pleasure in doing things'),
    t('item2', 'Feeling down, depressed, or hopeless'),
    t('item3', 'Trouble falling or staying asleep, or sleeping too much'),
    t('item4', 'Feeling tired or having little energy'),
    t('item5', 'Poor appetite or overeating'),
    t('item6', 'Feeling bad about yourself, or that you are a failure or have let yourself or your family down'),
    t('item7', 'Trouble concentrating on things'),
    t('item8', 'Moving or speaking slowly, or being fidgety or restless'),
    t('item9', 'Thoughts that you would be better off dead, or of hurting yourself in some way'),
  ];
  const fieldNames: Record<string, string> = {
    date: t('dateOfSession', 'Date of session'),
    evidence: t('evidenceLabel', 'Evidence of suicide risk'),
    nextSession: t('nextSessionLabel', 'Next session'),
    ...Object.fromEntries(questions.map((_, i) => [`item${String(i + 1)}`, t('itemN', 'PHQ-9 item {{n}}', { n: i + 1 })])),
  };

  const save = async () => {
    if (!canSave || total === null) return;
    setSaving(true);
    setFailed(false);
    try {
      await saveSession(
        {
          patientUuid,
          date,
          today,
          locationUuid: session?.sessionLocation?.uuid ?? '',
          providerUuid: session?.currentProvider?.uuid,
          items: scores as Array<0 | 1 | 2 | 3>,
          total,
          evidence: evidence as 'none' | 'thoughts' | 'behaviour',
          cgiS: cgiS === 'notAssessed' ? null : Number(cgiS),
          cgiI: kind === 'followUp' && cgiI !== 'notAssessed' ? Number(cgiI) : null,
          plan,
          nextSession: next,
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

  const title = kind === 'baseline' ? t('startTitle', 'Start an episode: baseline assessment') : t('recordTitle', 'Record a session');

  return (
    <Workspace2 title={title} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="mhf-form" data-mhf-session-form="" data-kind={kind}>
        <div>
          <label className="mhf-label" htmlFor="mhf-date">{fieldNames.date}</label>
          <input
            id="mhf-date"
            type="date"
            data-mhf-field="date"
            value={date}
            aria-invalid={dateProblem !== undefined}
            onChange={(e) => {
              touch(setDate)(e.target.value);
            }}
          />
          <FieldError name="date" reason={dateProblem} />
        </div>

        <h4>{t('phq9Heading', 'PHQ-9: over the last two weeks, how often has the patient been bothered by...')}</h4>
        {questions.map((q, i) => (
          <div className="mhf-item" key={q}>
            <span className="mhf-label">
              <strong>{i + 1}.</strong> {q}
            </span>
            <Radios
              name={`item${String(i + 1)}`}
              value={items[i] ?? ''}
              options={answerOptions}
              onChange={(v) => {
                touch(setItems)(items.map((old, k) => (k === i ? v : old)));
              }}
            />
            <FieldError name={`item${String(i + 1)}`} reason={problems[`item${String(i + 1)}`]} quiet />
          </div>
        ))}
        {item9Positive && (
          <div className="mhf-banner" data-tone="red" data-mhf-item9-notice="">
            <strong>{t('item9Title', 'Item 9 is above "Not at all".')}</strong>{' '}
            {t(
              'item9Text',
              "Before the patient leaves, ask directly about thoughts, plans and acts of self-harm, and follow the site's suicide risk protocol. Record what you find below.",
            )}
          </div>
        )}
        <div>
          <span className="mhf-label">{t('totalLabel', 'PHQ-9 total (worked out)')}</span>
          <div className="mhf-total" data-mhf-total="" data-value={total ?? ''} data-band={band ?? ''}>
            {total === null ? (
              <span className="mhf-quiet">
                {t('totalWaiting', 'Shown when all nine items are answered ({{n}} of 9)', { n: answered })}
              </span>
            ) : (
              <>
                <strong>{total}</strong>
                <span className="mhf-pill">{band === null ? '' : bandName[band]}</span>
              </>
            )}
          </div>
        </div>

        <h4>{t('riskHeading', 'Suicide risk')}</h4>
        <div>
          <span className="mhf-label">{fieldNames.evidence}</span>
          <Radios
            name="evidence"
            value={evidence}
            options={[
              { value: 'none', label: t('evidenceNone', 'None') },
              { value: 'thoughts', label: t('evidenceThoughts', 'Suicidal thoughts') },
              { value: 'behaviour', label: t('evidenceBehaviour', 'Suicidal behaviour') },
            ]}
            onChange={touch(setEvidence)}
          />
          <FieldError name="evidence" reason={problems.evidence} quiet={!touched} />
        </div>

        <h4>{t('impressionHeading', "Clinician's impression")}</h4>
        <div>
          <label className="mhf-label" htmlFor="mhf-cgis">{t('cgiSLabel', 'CGI-S: how ill is the patient now?')}</label>
          <select
            id="mhf-cgis"
            data-mhf-field="cgiS"
            value={cgiS}
            onChange={(e) => {
              touch(setCgiS)(e.target.value);
            }}
          >
            {ratingOptions(CGI_SEVERITY_WORDS, t('notAssessed', 'Not assessed')).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        {kind === 'followUp' && (
          <div>
            <label className="mhf-label" htmlFor="mhf-cgii">{t('cgiILabel', 'CGI-I: compared with the start of this episode')}</label>
            <select
              id="mhf-cgii"
              data-mhf-field="cgiI"
              value={cgiI}
              onChange={(e) => {
                touch(setCgiI)(e.target.value);
              }}
            >
              {ratingOptions(CGI_IMPROVEMENT_WORDS, t('notAssessed', 'Not assessed')).map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        )}

        <h4>{t('planHeading', 'Plan')}</h4>
        <div>
          <label className="mhf-label" htmlFor="mhf-plan">{t('planLabel', 'Plan (optional)')}</label>
          <textarea
            id="mhf-plan"
            data-mhf-field="plan"
            value={plan}
            onChange={(e) => {
              touch(setPlan)(e.target.value);
            }}
          />
        </div>
        <div>
          <label className="mhf-label" htmlFor="mhf-next">{t('nextLabel', 'Next session (optional)')}</label>
          <input
            id="mhf-next"
            type="date"
            data-mhf-field="nextSession"
            value={next}
            aria-invalid={nextProblem !== undefined}
            onChange={(e) => {
              touch(setNext)(e.target.value);
            }}
          />
          <FieldError name="nextSession" reason={nextProblem} />
        </div>

        {failed && (
          <p className="mhf-red" data-mhf-save-failed="">
            {t('notSaved', 'The session was not saved. Nothing here is lost: try Save again.')}
          </p>
        )}
        {!canSave && !saving && (
          <p className="mhf-quiet" data-mhf-save-off="">
            {t('saveOff', 'Save is off until these are answered correctly: {{fields}}.', {
              fields: unanswered.map(([name]) => fieldNames[name]).join(', '),
              interpolation: { escapeValue: false },
            })}
          </p>
        )}
        <Buttons
          saveAttr="data-mhf-save"
          canSave={canSave}
          onCancel={() => void closeWorkspace()}
          onSave={() => void save()}
        />
      </div>
    </Workspace2>
  );
}

interface CloseProps {
  patientUuid: string;
  notBefore: string | null;
  start: string;
  sessions: number;
  baselineScore: number | null;
  latestScore: number | null;
  cgiS: number | null;
  cgiI: number | null;
}

export function CloseWorkspace({ workspaceProps, closeWorkspace }: WorkspaceProps<CloseProps>) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const session = useSession();
  const p = workspaceProps;
  const patientUuid = p?.patientUuid ?? '';
  const today = todayOnTheCalendar();

  const [reasons, setReasons] = useState<Choice[]>([]);
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const [r, b] = await Promise.all([readChoices(settings.closureReasons), readBirthDate(patientUuid)]);
        if (!current) return;
        setReasons(r);
        setBirthDate(b);
      } catch {
        // The reasons stay empty; Save stays off.
      }
    })();
    return () => {
      current = false;
    };
  }, [patientUuid, settings.closureReasons]);

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setTouched(true);
    setFailed(false);
  };

  const dateProblem = refuseDate(date, { today, birthDate, notBefore: p?.notBefore ?? null });
  const problems: Record<string, Reason | undefined> = { date: dateProblem, reason: reason === '' ? 'required' : undefined };
  const unanswered = Object.entries(problems).filter(([, why]) => why !== undefined);
  const canSave = unanswered.length === 0 && !saving;
  const fieldNames: Record<string, string> = {
    date: t('dateOfClosure', 'Date of closure'),
    reason: t('reasonLabel', 'Reason for closing'),
  };

  const rating = (kind: 'severity' | 'improvement', v: number | null) =>
    v === null ? t('notAssessed', 'Not assessed') : `${String(v)}${cgiWords(kind, v) === null ? '' : ` \u00b7 ${cgiWords(kind, v) ?? ''}`}`;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setFailed(false);
    try {
      await saveClosure(
        {
          patientUuid,
          date,
          today,
          locationUuid: session?.sessionLocation?.uuid ?? '',
          providerUuid: session?.currentProvider?.uuid,
          reason,
          note,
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

  return (
    <Workspace2 title={t('closeTitle', 'Close the episode')} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="mhf-form" data-mhf-close-form="">
        <div className="mhf-summary" data-mhf-close-summary="">
          <div>{t('summaryStart', 'Episode started {{date}}, {{count}} sessions', { date: shortDay(p?.start ?? ''), count: p?.sessions ?? 0, defaultValue_one: 'Episode started {{date}}, {{count}} session' })}</div>
          <div>
            {t('summaryPhq', 'PHQ-9: baseline {{baseline}}, latest {{latest}}', {
              baseline: p?.baselineScore ?? '\u2014',
              latest: p?.latestScore ?? '\u2014',
            })}
          </div>
          <div>
            CGI-S {rating('severity', p?.cgiS ?? null)} {'\u00b7'} CGI-I {rating('improvement', p?.cgiI ?? null)}
          </div>
        </div>
        <div>
          <label className="mhf-label" htmlFor="mhf-close-date">{fieldNames.date}</label>
          <input
            id="mhf-close-date"
            type="date"
            data-mhf-field="date"
            value={date}
            aria-invalid={dateProblem !== undefined}
            onChange={(e) => {
              touch(setDate)(e.target.value);
            }}
          />
          <FieldError name="date" reason={dateProblem} />
        </div>
        <div>
          <label className="mhf-label" htmlFor="mhf-close-reason">{fieldNames.reason}</label>
          <select
            id="mhf-close-reason"
            data-mhf-field="reason"
            value={reason}
            onChange={(e) => {
              touch(setReason)(e.target.value);
            }}
          >
            <option value="">{'\u2014'}</option>
            {reasons.map((r) => (
              <option key={r.uuid} value={r.uuid}>
                {r.name}
              </option>
            ))}
          </select>
          <FieldError name="reason" reason={problems.reason} quiet={!touched} />
        </div>
        <div>
          <label className="mhf-label" htmlFor="mhf-close-note">{t('noteLabel', 'Note (optional)')}</label>
          <textarea
            id="mhf-close-note"
            data-mhf-field="note"
            value={note}
            onChange={(e) => {
              touch(setNote)(e.target.value);
            }}
          />
        </div>
        {failed && (
          <p className="mhf-red" data-mhf-save-failed="">
            {t('closeNotSaved', 'The closure was not saved. Nothing here is lost: try Save again.')}
          </p>
        )}
        {!canSave && !saving && (
          <p className="mhf-quiet" data-mhf-save-off="">
            {t('saveOff', 'Save is off until these are answered correctly: {{fields}}.', {
              fields: unanswered.map(([name]) => fieldNames[name]).join(', '),
              interpolation: { escapeValue: false },
            })}
          </p>
        )}
        <Buttons saveAttr="data-mhf-close-save" canSave={canSave} onCancel={() => void closeWorkspace()} onSave={() => void save()} />
      </div>
    </Workspace2>
  );
}
