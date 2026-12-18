// "Record a test" and "Record linkage": the two forms, in the patient chart's side panel (O3's
// workspace; the framework's public `Workspace2`). A form that has been touched reports unsaved
// changes, so O3 asks before it is thrown away. Nothing is saved until the button is pressed; a
// refused save leaves the form as it was.
import React, { useEffect, useState } from 'react';
import { useConfig, useSession, Workspace2 } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { finalResult, type TestResult } from '../clinical/algorithm.ts';
import { addDays, addMonths, dateRefusal, isDay, type DateRefusal } from '../clinical/dates.ts';
import { readBirthDate, readChoices, saveLinkage, saveTest, type Choice } from '../data/hts.ts';
import type { Settings } from '../settings.ts';
import { SAVED_EVENT, shortDay, shortMoment, todayOnTheCalendar } from './format.ts';
import { styles } from './styles.ts';

interface WorkspaceProps<P> {
  workspaceProps: P | null;
  closeWorkspace: (options?: { closeWindow?: boolean; discardUnsavedChanges?: boolean }) => Promise<boolean>;
}

type Reason = DateRefusal | 'required';

/** A short group of radio buttons; the group carries the field's `data-hts-field` name. */
function Radios({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="hts-radios" role="radiogroup" data-hts-field={name}>
      {options.map((o) => (
        <label key={o.value} htmlFor={`hts-${name}-${o.value}`}>
          <input
            type="radio"
            id={`hts-${name}-${o.value}`}
            name={`hts-${name}`}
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
    beforeBirth: t('dateBeforeBirth', "The date cannot be before the client's birth date."),
    beforeTest: t('dateBeforeTest', 'The date cannot be before the date of the test.'),
    required: t('required', 'This needs an answer.'),
  };
  return (
    <div className="hts-error" data-quiet={quiet === true ? 'true' : 'false'} data-hts-field-error={name} data-reason={reason}>
      {text[reason]}
    </div>
  );
}

/** The date refusal of a typed date: nothing typed is `required`. */
function refuseDate(
  date: string,
  rules: { today: string; birthDate: string | null; notBefore: string | null },
): Reason | undefined {
  if (!isDay(date)) return 'required';
  return dateRefusal(date, rules) ?? undefined;
}

export function RecordTestWorkspace({ workspaceProps, closeWorkspace }: WorkspaceProps<{ patientUuid: string }>) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const session = useSession();
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const today = todayOnTheCalendar();

  const [points, setPoints] = useState<Choice[]>([]);
  const [reasons, setReasons] = useState<Choice[]>([]);
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const [testDate, setTestDate] = useState(today);
  const [testingPoint, setTestingPoint] = useState('');
  const [testedBefore, setTestedBefore] = useState('');
  const [consent, setConsent] = useState(false);
  const [screening, setScreening] = useState<TestResult | ''>('');
  const [confirmatory, setConfirmatory] = useState<TestResult | ''>('');
  const [resultGiven, setResultGiven] = useState('');
  const [linked, setLinked] = useState('');
  const [linkageDate, setLinkageDate] = useState(today);
  const [reason, setReason] = useState('');

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const [p, r, b] = await Promise.all([
          readChoices(settings.testingPoints),
          readChoices(settings.notLinkedReasons),
          readBirthDate(patientUuid),
        ]);
        if (!current) return;
        setPoints(p);
        setReasons(r);
        setBirthDate(b);
      } catch {
        // The form stays usable with what it has; a missing birth date only means it is not compared.
      }
    })();
    return () => {
      current = false;
    };
  }, [patientUuid, settings.testingPoints, settings.notLinkedReasons]);

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setTouched(true);
    setFailed(false);
  };

  const worked = finalResult({
    screening: screening === '' ? null : screening,
    confirmatory: confirmatory === '' ? null : confirmatory,
  });
  const final = consent ? worked.final : null;
  const showConfirmatory = consent && screening === 'reactive';
  const showAfter = final !== null;
  const showLinkage = final === 'positive';

  const dateOfTestProblem = refuseDate(testDate, { today, birthDate, notBefore: null });
  const testDay = isDay(testDate) ? testDate : null;
  const linkageProblem = linked === 'yes' ? refuseDate(linkageDate, { today, birthDate: null, notBefore: testDay }) : undefined;
  const required = (shown: boolean, answer: string): Reason | undefined => (shown && answer === '' ? 'required' : undefined);
  const problems: Record<string, Reason | undefined> = {
    testDate: dateOfTestProblem,
    testingPoint: required(true, testingPoint),
    testedBefore: required(true, testedBefore),
    resultGiven: required(showAfter, resultGiven),
    linkedToCare: required(showLinkage, linked),
    linkageDate: showLinkage ? linkageProblem : undefined,
  };
  const unanswered = Object.entries(problems).filter(([, why]) => why !== undefined);
  const canSave = consent && final !== null && unanswered.length === 0 && !saving;

  const retestFrom =
    testDay === null
      ? undefined
      : final === 'inconclusive'
        ? addDays(testDay, settings.inconclusiveRetestDays)
        : final === 'negative'
          ? addMonths(testDay, settings.retestIntervalMonths)
          : undefined;

  const nextText = {
    confirmatory: t('nextConfirmatory', 'The screening test is reactive. Do the confirmatory test and record its result here.'),
    repeatScreening: t('nextRepeatScreening', 'The screening test is invalid. Repeat it with a new test and record that result here.'),
    repeatConfirmatory: t('nextRepeatConfirmatory', 'The confirmatory test is invalid. Repeat it with a new test and record that result here.'),
  };
  const finalText = {
    positive: t('positive', 'Positive'),
    negative: t('negative', 'Negative'),
    inconclusive: t('inconclusive', 'Inconclusive'),
  };
  const finalReason = {
    positive: t('reasonPositive', 'both tests reactive'),
    negative: t('reasonNegative', 'screening test non-reactive'),
    inconclusive: t('reasonInconclusive', 'reactive, then non-reactive'),
  };
  const yesNo = [
    { value: 'yes', label: t('yes', 'Yes') },
    { value: 'no', label: t('no', 'No') },
  ];
  const rapid = [
    { value: 'reactive', label: t('reactive', 'Reactive') },
    { value: 'nonReactive', label: t('nonReactive', 'Non-reactive') },
    { value: 'invalid', label: t('invalid', 'Invalid') },
  ];
  const fieldNames: Record<string, string> = {
    testDate: t('dateOfTest', 'Date of test'),
    testingPoint: t('testingPoint', 'Testing point'),
    testedBefore: t('testedBefore', 'Tested for HIV before?'),
    resultGiven: t('resultGiven', 'Result given to the client?'),
    linkedToCare: t('linkedToCare', 'Linked to HIV care?'),
    linkageDate: t('dateLinked', 'Date linked'),
  };

  const save = async () => {
    if (!canSave || final === null || screening === '' || screening === 'invalid') return;
    setSaving(true);
    setFailed(false);
    try {
      await saveTest(
        {
          patientUuid,
          date: testDate,
          today,
          locationUuid: session?.sessionLocation?.uuid ?? '',
          providerUuid: session?.currentProvider?.uuid,
          testingPoint,
          testedBefore: testedBefore === 'yes',
          screening,
          confirmatory: screening === 'reactive' && confirmatory !== '' && confirmatory !== 'invalid' ? confirmatory : null,
          final,
          resultGiven: resultGiven === 'yes',
          linkage:
            final !== 'positive' || linked === 'notKnown'
              ? undefined
              : linked === 'yes'
                ? { linked: true, date: linkageDate }
                : { linked: false, reason: reason === '' ? undefined : reason },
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
    <Workspace2 title={t('recordTestTitle', 'Record an HIV test')} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="hts-form" data-hts-test-form="">
        <h4>{t('beforeTheTest', 'Before the test')}</h4>
        <div>
          <label className="hts-label" htmlFor="hts-test-date">{fieldNames.testDate}</label>
          <input
            id="hts-test-date"
            type="date"
            data-hts-field="testDate"
            value={testDate}
            aria-invalid={dateOfTestProblem !== undefined}
            onChange={(e) => {
              touch(setTestDate)(e.target.value);
            }}
          />
          <FieldError name="testDate" reason={dateOfTestProblem} />
        </div>
        <div>
          <label className="hts-label" htmlFor="hts-testing-point">{fieldNames.testingPoint}</label>
          <select
            id="hts-testing-point"
            data-hts-field="testingPoint"
            value={testingPoint}
            onChange={(e) => {
              touch(setTestingPoint)(e.target.value);
            }}
          >
            <option value="">—</option>
            {points.map((p) => (
              <option key={p.uuid} value={p.uuid}>
                {p.name}
              </option>
            ))}
          </select>
          <FieldError name="testingPoint" reason={problems.testingPoint} quiet={!touched} />
        </div>
        <div>
          <span className="hts-label">{fieldNames.testedBefore}</span>
          <Radios name="testedBefore" value={testedBefore} options={yesNo} onChange={touch(setTestedBefore)} />
          <FieldError name="testedBefore" reason={problems.testedBefore} quiet={!touched} />
        </div>
        <label className="hts-radios">
          <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}>
            <input
              type="checkbox"
              data-hts-field="consent"
              checked={consent}
              onChange={(e) => {
                touch(setConsent)(e.target.checked);
              }}
            />
            {t('consent', 'The client consents to be tested')}
          </span>
        </label>

        {consent && (
          <>
            <h4>{t('theTest', 'The test')}</h4>
            <div>
              <span className="hts-label">{t('screeningTest', 'Screening test')}</span>
              <Radios
                name="screening"
                value={screening}
                options={rapid}
                onChange={(v) => {
                  touch(setScreening)(v as TestResult);
                  // A confirmatory result chosen and then hidden again is not kept (spec, "The testing algorithm").
                  if (v !== 'reactive') setConfirmatory('');
                }}
              />
            </div>
            {showConfirmatory && (
              <div>
                <span className="hts-label">{t('confirmatoryTest', 'Confirmatory test')}</span>
                <Radios name="confirmatory" value={confirmatory} options={rapid} onChange={(v) => { touch(setConfirmatory)(v as TestResult); }} />
              </div>
            )}
            <div>
              <span className="hts-label">{t('finalResult', 'Final result (worked out)')}</span>
              <div className="hts-final" data-hts-final-result="" data-value={final ?? ''} data-next={worked.next ?? ''}>
                {final === null ? (
                  <>
                    <span className="hts-empty">{t('noResult', 'No result')}</span>
                    {worked.next !== null && screening !== '' && <div className="hts-error">{nextText[worked.next]}</div>}
                  </>
                ) : (
                  <>
                    <span className="hts-pill" data-value={final}>{finalText[final]}</span>
                    <span>{finalReason[final]}</span>
                  </>
                )}
              </div>
              {retestFrom !== undefined && (
                <p data-hts-retest-hint="" data-from={retestFrom} style={{ marginTop: '0.5rem' }}>
                  {final === 'inconclusive'
                    ? t('retestIn', 'Retest in {{days}} days: from {{date}}', { days: settings.inconclusiveRetestDays, date: shortDay(retestFrom) })
                    : t('retestSuggested', 'Retest suggested from {{date}} if the client remains at risk', { date: shortDay(retestFrom) })}
                  .
                </p>
              )}
            </div>
          </>
        )}

        {showAfter && (
          <>
            <h4>{t('afterTheTest', 'After the test')}</h4>
            <div>
              <span className="hts-label">{fieldNames.resultGiven}</span>
              <Radios name="resultGiven" value={resultGiven} options={yesNo} onChange={touch(setResultGiven)} />
              <FieldError name="resultGiven" reason={problems.resultGiven} quiet={!touched} />
            </div>
            {showLinkage && (
              <>
                <div>
                  <span className="hts-label">{fieldNames.linkedToCare}</span>
                  <Radios
                    name="linkedToCare"
                    value={linked}
                    options={[...yesNo, { value: 'notKnown', label: t('notYetKnown', 'Not yet known') }]}
                    onChange={touch(setLinked)}
                  />
                  <FieldError name="linkedToCare" reason={problems.linkedToCare} quiet={!touched} />
                </div>
                {linked === 'yes' && (
                  <div>
                    <label className="hts-label" htmlFor="hts-linkage-date">{fieldNames.linkageDate}</label>
                    <input
                      id="hts-linkage-date"
                      type="date"
                      data-hts-field="linkageDate"
                      value={linkageDate}
                      aria-invalid={problems.linkageDate !== undefined}
                      onChange={(e) => {
                        touch(setLinkageDate)(e.target.value);
                      }}
                    />
                    <FieldError name="linkageDate" reason={problems.linkageDate} />
                  </div>
                )}
                {linked === 'no' && reasons.length > 0 && (
                  <div>
                    <label className="hts-label" htmlFor="hts-reason">{t('reasonNotLinked', 'Reason not linked (optional)')}</label>
                    <select
                      id="hts-reason"
                      data-hts-field="reasonNotLinked"
                      value={reason}
                      onChange={(e) => {
                        touch(setReason)(e.target.value);
                      }}
                    >
                      <option value="">{t('noReason', 'No reason given')}</option>
                      {reasons.map((r) => (
                        <option key={r.uuid} value={r.uuid}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {failed && (
          <p className="hts-red" data-hts-save-failed="">
            {t('notSaved', 'The test was not saved. Nothing here is lost: try Save again.')}
          </p>
        )}
        {!canSave && !saving && (
          <p className="hts-quiet" data-hts-save-off="">
            {!consent
              ? t('saveOffConsent', 'Save is off until the client consents to be tested.')
              : final === null
                ? t('saveOffResult', 'Save is off until the test has a valid result.')
                : t('saveOffAnswer', 'Save is off until these are answered correctly: {{fields}}.', {
                    fields: unanswered.map(([name]) => fieldNames[name]).join(', '),
                    interpolation: { escapeValue: false },
                  })}
          </p>
        )}
        <div className="hts-buttons">
          <button
            type="button"
            className="cds--btn cds--btn--secondary"
            data-hts-cancel=""
            onClick={() => void closeWorkspace()}
          >
            {t('cancel', 'Cancel')}
          </button>
          <button
            type="button"
            className="cds--btn cds--btn--primary"
            data-hts-save=""
            disabled={!canSave}
            onClick={() => void save()}
          >
            {t('save', 'Save')}
          </button>
        </div>
      </div>
    </Workspace2>
  );
}

export function RecordLinkageWorkspace({
  workspaceProps,
  closeWorkspace,
}: WorkspaceProps<{ patientUuid: string; encounterUuid: string; datetime: string; testingPointName: string }>) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const encounterUuid = workspaceProps?.encounterUuid ?? '';
  const datetime = workspaceProps?.datetime ?? '';
  const today = todayOnTheCalendar();

  const [reasons, setReasons] = useState<Choice[]>([]);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [linked, setLinked] = useState('');
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState('');

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const r = await readChoices(settings.notLinkedReasons);
        if (current) setReasons(r);
      } catch {
        // No reasons are offered; the reason is optional.
      }
    })();
    return () => {
      current = false;
    };
  }, [settings.notLinkedReasons]);

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setTouched(true);
    setFailed(false);
  };

  const testDay = datetime.slice(0, 10);
  const dateProblem = linked === 'yes' ? refuseDate(date, { today, birthDate: null, notBefore: testDay === '' ? null : testDay }) : undefined;
  const linkedProblem: Reason | undefined = linked === '' ? 'required' : undefined;
  const canSave = linked !== '' && dateProblem === undefined && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setFailed(false);
    try {
      await saveLinkage(
        {
          patientUuid,
          encounterUuid,
          linkage: linked === 'yes' ? { linked: true, date } : { linked: false, reason: reason === '' ? undefined : reason },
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
    <Workspace2 title={t('recordLinkageTitle', 'Record linkage to HIV care')} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="hts-form" data-hts-linkage-form="">
        <div>
          <span className="hts-label">{t('positiveTest', 'Positive test')}</span>
          <div className="hts-final" data-hts-linkage-test="" data-datetime={datetime}>
            {shortMoment(datetime)}
            {workspaceProps?.testingPointName ? `, ${workspaceProps.testingPointName}` : ''}
          </div>
        </div>
        <div>
          <span className="hts-label">{t('linkedToCare', 'Linked to HIV care?')}</span>
          <Radios
            name="linkedToCare"
            value={linked}
            options={[
              { value: 'yes', label: t('yes', 'Yes') },
              { value: 'no', label: t('no', 'No') },
            ]}
            onChange={touch(setLinked)}
          />
          <FieldError name="linkedToCare" reason={linkedProblem} quiet={!touched} />
        </div>
        {linked === 'yes' && (
          <div>
            <label className="hts-label" htmlFor="hts-linkage-date">{t('dateLinked', 'Date linked')}</label>
            <input
              id="hts-linkage-date"
              type="date"
              data-hts-field="linkageDate"
              value={date}
              aria-invalid={dateProblem !== undefined}
              onChange={(e) => {
                touch(setDate)(e.target.value);
              }}
            />
            {dateProblem === 'beforeTest' ? (
              <div className="hts-error" data-hts-field-error="linkageDate" data-reason="beforeTest">
                {t('dateBeforeTestOn', 'The date cannot be before the test ({{date}}).', { date: shortDay(testDay) })}
              </div>
            ) : (
              <FieldError name="linkageDate" reason={dateProblem} />
            )}
          </div>
        )}
        {linked === 'no' && reasons.length > 0 && (
          <div>
            <label className="hts-label" htmlFor="hts-reason">{t('reasonNotLinked', 'Reason not linked (optional)')}</label>
            <select
              id="hts-reason"
              data-hts-field="reasonNotLinked"
              value={reason}
              onChange={(e) => {
                touch(setReason)(e.target.value);
              }}
            >
              <option value="">{t('noReason', 'No reason given')}</option>
              {reasons.map((r) => (
                <option key={r.uuid} value={r.uuid}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {failed && (
          <p className="hts-red" data-hts-save-failed="">
            {t('linkageNotSaved', 'The linkage was not saved. Nothing here is lost: try Save again.')}
          </p>
        )}
        <div className="hts-buttons">
          <button
            type="button"
            className="cds--btn cds--btn--secondary"
            data-hts-cancel=""
            onClick={() => void closeWorkspace()}
          >
            {t('cancel', 'Cancel')}
          </button>
          <button
            type="button"
            className="cds--btn cds--btn--primary"
            data-hts-linkage-save=""
            disabled={!canSave}
            onClick={() => void save()}
          >
            {t('save', 'Save')}
          </button>
        </div>
      </div>
    </Workspace2>
  );
}
