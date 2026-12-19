// "Admit", "Record a visit" and "Discharge": the three forms, in the patient chart's side panel
// (O3's workspace; the framework's public `Workspace2`). A form that has been touched reports
// unsaved changes, so O3 asks before it is thrown away. Nothing is saved until the button is
// pressed; a refused save leaves the form as it was. The rules are the pure functions of
// src/clinical/; every read and save is the data folder's.
import React, { useEffect, useState, type ReactNode } from 'react';
import { useConfig, useSession, Workspace2 } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { classify, type Oedema } from '../clinical/classification.ts';
import { ageInMonths, dateRefusal, isDay, type DateRefusalReason } from '../clinical/dates.ts';
import {
  curedCriteria,
  measurements,
  nutritionStatus,
  type Episode,
  type NutritionRecord,
  type Outcome,
} from '../clinical/episodes.ts';
import { averageGain, suggestedSachets, weightChange } from '../clinical/growth.ts';
import { measurementRefusal, type MeasurementField } from '../clinical/measurements.ts';
import { readBirthDate, readRecords, saveAdmission, saveDischarge, saveVisit, type Context } from '../data/nutrition.ts';
import type { Settings } from '../settings.ts';
import { SAVED_EVENT, oedemaMark, shortDay, signed, signedForReading, todayOnTheCalendar } from './format.ts';
import { styles } from './styles.ts';

interface WorkspaceProps {
  workspaceProps: { patientUuid: string } | null;
  closeWorkspace: (options?: { closeWindow?: boolean; discardUnsavedChanges?: boolean }) => Promise<boolean>;
}

type Reason = DateRefusalReason | 'range' | 'precision' | 'required';

/** A short group of radio buttons; the group carries the field's `data-nut-field` name. */
function Radios({
  name,
  value,
  options,
  onChange,
  stacked,
}: {
  name: string;
  value: string;
  options: { value: string; label: string; disabled?: boolean }[];
  onChange: (value: string) => void;
  stacked?: boolean;
}) {
  return (
    <div className={`nut-radios${stacked === true ? ' nut-stack' : ''}`} role="radiogroup" data-nut-field={name}>
      {options.map((o) => (
        <label key={o.value} htmlFor={`nut-${name}-${o.value}`} data-disabled={o.disabled === true ? 'true' : 'false'}>
          <input
            type="radio"
            id={`nut-${name}-${o.value}`}
            name={`nut-${name}`}
            value={o.value}
            checked={value === o.value}
            disabled={o.disabled === true}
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
  const range: Record<string, string> = {
    weight: t('rangeWeight', 'Weight must be 1.0 to 30.0 kg.'),
    height: t('rangeHeight', 'Height or length must be 45.0 to 120.0 cm.'),
    muac: t('rangeMuac', 'MUAC must be 70 to 200 mm.'),
    sachets: t('rangeSachets', 'Sachets must be 0 to 100.'),
  };
  const precision: Record<string, string> = {
    weight: t('precisionWeight', 'Weight is given to one decimal at most.'),
    height: t('precisionHeight', 'Height or length is given to one decimal at most.'),
    muac: t('precisionMuac', 'MUAC is a whole number of millimetres.'),
    sachets: t('precisionSachets', 'Sachets are a whole number.'),
  };
  const text: Record<Reason, string> = {
    future: t('dateFuture', 'The date cannot be in the future.'),
    beforeBirth: t('dateBeforeBirth', "The date cannot be before the child's birth date."),
    outsideAge: t('dateOutsideAge', 'The child must be 6 to 59 months old on the date of admission.'),
    notAfterLast: t('dateNotAfterLast', 'The date must be after the latest measurement.'),
    beforeLast: t('dateBeforeLast', 'The date cannot be before the latest measurement or discharge.'),
    range: range[name] ?? '',
    precision: precision[name] ?? '',
    required: t('required', 'This needs an answer.'),
  };
  return (
    <div className="nut-error" data-quiet={quiet === true ? 'true' : 'false'} data-nut-field-error={name} data-reason={reason}>
      {text[reason]}
    </div>
  );
}

/** What a text box holds as a number: `null` when empty, `NaN` when it is not a number. */
const parse = (text: string): number | null => (text.trim() === '' ? null : Number(text.trim().replace(',', '.')));

/** The refusal of a typed number: nothing typed is `required`. */
function refuseNumber(field: MeasurementField, text: string): Reason | undefined {
  const value = parse(text);
  if (value === null) return 'required';
  return measurementRefusal(field, value) ?? undefined;
}

/** The refusal of a typed date: nothing typed is `required`. */
function refuseDate(
  date: string,
  form: 'admit' | 'visit' | 'discharge',
  rules: { today: string; birthDate: string | null; latestMeasurement: string | null; latestDischarge: string | null },
): Reason | undefined {
  if (!isDay(date)) return 'required';
  return dateRefusal(date, { form, ...rules }) ?? undefined;
}

/** What every form reads when it opens: the child's records and birth date. */
function useChild(patientUuid: string, settings: Settings) {
  const [records, setRecords] = useState<NutritionRecord[] | null>(null);
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const [r, b] = await Promise.all([readRecords(patientUuid, settings), readBirthDate(patientUuid)]);
        if (!current) return;
        setRecords(r);
        setBirthDate(b);
      } catch {
        if (current) setFailed(true);
      }
    })();
    return () => {
      current = false;
    };
  }, [patientUuid, settings]);
  return { records, birthDate, failed };
}

const latestMoment = (records: NutritionRecord[]): string | null =>
  records.length === 0 ? null : records.map((r) => r.datetime).sort().at(-1) ?? null;

/** The frame every form shares: title, the saving message, Cancel and Save. */
function Frame({
  title,
  touched,
  canSave,
  saving,
  failed,
  saveOff,
  onSave,
  closeWorkspace,
  testId,
  children,
}: {
  title: string;
  touched: boolean;
  canSave: boolean;
  saving: boolean;
  failed: boolean;
  saveOff: string;
  onSave: () => void;
  closeWorkspace: WorkspaceProps['closeWorkspace'];
  testId: 'data-nut-admit-form' | 'data-nut-visit-form' | 'data-nut-discharge-form';
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const formAttribute = { [testId]: '' };
  return (
    <Workspace2 title={title} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="nut-form" {...formAttribute}>
        {children}
        {failed && (
          <p className="nut-red" data-nut-save-failed="">
            {t('notSaved', 'The record was not saved. Nothing here is lost: try Save again.')}
          </p>
        )}
        {!canSave && !saving && saveOff !== '' && (
          <p className="nut-quiet" data-nut-save-off="">
            {saveOff}
          </p>
        )}
        <div className="nut-buttons">
          <button type="button" className="cds--btn cds--btn--secondary" data-nut-cancel="" onClick={() => void closeWorkspace()}>
            {t('cancel', 'Cancel')}
          </button>
          <button type="button" className="cds--btn cds--btn--primary" data-nut-save="" disabled={!canSave} onClick={onSave}>
            {t('save', 'Save')}
          </button>
        </div>
      </div>
    </Workspace2>
  );
}

function TextField({
  name,
  label,
  value,
  onChange,
  reason,
  quiet,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  reason: Reason | undefined;
  quiet: boolean;
}) {
  return (
    <div>
      <label className="nut-label" htmlFor={`nut-${name}`}>{label}</label>
      <input
        id={`nut-${name}`}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        data-nut-field={name}
        value={value}
        aria-invalid={reason !== undefined && reason !== 'required'}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
      <FieldError name={name} reason={reason} quiet={quiet && reason === 'required'} />
    </div>
  );
}

function DateField({
  label,
  value,
  onChange,
  reason,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  reason: Reason | undefined;
}) {
  return (
    <div>
      <label className="nut-label" htmlFor="nut-date">{label}</label>
      <input
        id="nut-date"
        type="date"
        data-nut-field="date"
        value={value}
        aria-invalid={reason !== undefined}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
      <FieldError name="date" reason={reason} />
    </div>
  );
}

function useSaving(
  patientUuid: string,
  closeWorkspace: WorkspaceProps['closeWorkspace'],
  action: () => Promise<void>,
) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await action();
      window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { patientUuid } }));
      await closeWorkspace({ discardUnsavedChanges: true });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };
  return { saving, failed, clearFailed: () => { setFailed(false); }, save };
}

function useOedemaOptions() {
  const { t } = useTranslation();
  return [
    { value: 'none', label: t('oedemaNone', 'None') },
    { value: 'plus1', label: '+' },
    { value: 'plus2', label: '++' },
    { value: 'plus3', label: '+++' },
  ];
}

export function AdmitWorkspace({ workspaceProps, closeWorkspace }: WorkspaceProps) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const session = useSession();
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const today = todayOnTheCalendar();
  const { records, birthDate } = useChild(patientUuid, settings);
  const oedemaOptions = useOedemaOptions();

  const [touched, setTouched] = useState(false);
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [muac, setMuac] = useState('');
  const [oedema, setOedema] = useState('');
  const [appetite, setAppetite] = useState('');
  const [complications, setComplications] = useState('');
  const [sachets, setSachets] = useState('');

  const status = records === null ? null : nutritionStatus({ records, today, settings });
  const latestDischarge = status?.episodes[0]?.discharge?.datetime.slice(0, 10) ?? null;

  const saver = useSaving(patientUuid, closeWorkspace, async () => {
    const context: Context = {
      patientUuid,
      locationUuid: session?.sessionLocation?.uuid ?? '',
      providerUuid: session?.currentProvider?.uuid,
      date,
      today,
      latestRecord: latestMoment(records ?? []),
    };
    await saveAdmission(
      context,
      {
        weightKg: parse(weight) as number,
        heightCm: parse(height) as number,
        muacMm: parse(muac) as number,
        oedema: oedema as Oedema,
        sachets: parse(sachets) as number,
      },
      settings,
    );
  });
  const touch = (set: (v: string) => void) => (v: string) => {
    set(v);
    setTouched(true);
    saver.clearFailed();
  };

  const dateProblem = refuseDate(date, 'admit', { today, birthDate, latestMeasurement: null, latestDischarge });
  const weightProblem = refuseNumber('weight', weight);
  const heightProblem = refuseNumber('height', height);
  const muacProblem = refuseNumber('muac', muac);
  const muacMm = muacProblem === undefined ? (parse(muac) as number) : null;
  const worked = classify({
    muacMm,
    oedema: oedema === '' ? null : (oedema as Oedema),
    appetite: appetite === '' ? null : (appetite as 'passed' | 'failed'),
    complications: complications === '' ? null : complications === 'yes',
  });
  const askAppetite = worked.ask.includes('appetite');
  const askComplications = worked.ask.includes('complications');
  // The ration is asked of a child who is (or may yet be) admitted: not once the table has turned the child away.
  const askSachets = worked.admit || worked.rule === 'K0' || worked.rule === 'K2';
  const sachetsProblem = askSachets ? refuseNumber('sachets', sachets) : undefined;
  const weightValue = weightProblem === undefined ? (parse(weight) as number) : null;
  const months = birthDate !== null && isDay(date) ? ageInMonths(birthDate, date) : null;

  const problems: Record<string, Reason | undefined> = {
    date: dateProblem,
    weight: weightProblem,
    height: heightProblem,
    muac: muacProblem,
    oedema: oedema === '' ? 'required' : undefined,
    appetite: askAppetite && appetite === '' ? 'required' : undefined,
    complications: askComplications && complications === '' ? 'required' : undefined,
    sachets: sachetsProblem,
  };
  const unanswered = Object.entries(problems).filter(([, why]) => why !== undefined);
  const canSave = worked.admit && unanswered.length === 0 && records !== null && !saver.saving;

  const names: Record<string, string> = {
    date: t('dateOfAdmission', 'Date of admission'),
    weight: t('weight', 'Weight (kg)'),
    height: t('height', 'Height or length (cm)'),
    muac: t('muac', 'MUAC (mm)'),
    oedema: t('oedema', 'Bilateral pitting oedema'),
    appetite: t('appetite', 'Appetite test with RUTF'),
    complications: t('complications', 'Medical complications?'),
    sachets: t('sachets', 'RUTF sachets given'),
  };
  const classificationName = {
    sam: t('classSam', 'Severe acute malnutrition'),
    mam: t('classMam', 'Moderate acute malnutrition'),
    notMalnourished: t('classNone', 'Not acutely malnourished'),
  };
  const reasonOf: Record<string, string> = {
    K1: t('reasonK1', 'Severe oedema (+++)'),
    K2: t('reasonK2', 'Answer the appetite test and the medical complications.'),
    K3: t('reasonK3', 'Appetite test failed or medical complications'),
    K4: worked.criteria.includes('muac') && worked.criteria.includes('oedema')
      ? t('reasonK4Both', 'MUAC under 115 mm and oedema; appetite passed; no complications')
      : worked.criteria.includes('oedema')
        ? t('reasonK4Oedema', 'Oedema + or ++; appetite passed; no complications')
        : t('reasonK4', 'MUAC under 115 mm; appetite passed; no complications'),
    K5: t('reasonK5', 'MUAC 115 to 124 mm, no oedema'),
    K6: t('reasonK6', 'MUAC 125 mm or more, no oedema'),
  };
  const notAdmittedText: Record<string, string> = {
    K1: t('referK1', 'Refer for inpatient care. This programme does not admit the child; nothing will be saved.'),
    K3: t('referK3', 'Refer for inpatient care. This programme does not admit the child; nothing will be saved.'),
    K5: t('notAdmittedMam', 'Not admitted: this programme treats severe acute malnutrition. Moderate acute malnutrition is treated elsewhere (supplementary feeding). Nothing will be saved.'),
    K6: t('notAdmittedNone', 'Not admitted: this programme treats severe acute malnutrition. The child is not acutely malnourished. Nothing will be saved.'),
  };
  const careName = {
    outpatient: t('careOutpatient', 'Outpatient care'),
    inpatient: t('careInpatient', 'Inpatient care'),
  };
  const hint =
    weightValue === null
      ? null
      : suggestedSachets({
          weightKg: weightValue,
          kcalPerKgPerDay: settings.rutfKcalPerKgPerDay,
          kcalPerSachet: settings.rutfKcalPerSachet,
          days: settings.visitIntervalDays,
        });

  const saveOff = !worked.admit
    ? ''
    : t('saveOffAnswer', 'Save is off until these are answered correctly: {{fields}}.', {
        fields: unanswered.map(([name]) => names[name]).join(', '),
        interpolation: { escapeValue: false },
      });

  return (
    <Frame
      title={t('admitTitle', 'Admit to outpatient feeding')}
      touched={touched}
      canSave={canSave}
      saving={saver.saving}
      failed={saver.failed}
      saveOff={saveOff}
      onSave={() => void saver.save()}
      closeWorkspace={closeWorkspace}
      testId="data-nut-admit-form"
    >
      <DateField label={names.date ?? ''} value={date} onChange={touch(setDate)} reason={dateProblem} />
      <p className="nut-quiet" data-nut-age="" data-months={months === null ? '' : String(months)} style={{ margin: 0 }}>
        {months === null ? '' : t('ageOnDate', 'Age on this date: {{months}} months', { months })}
      </p>

      <h4>{t('measurements', 'Measurements')}</h4>
      <TextField name="weight" label={names.weight ?? ''} value={weight} onChange={touch(setWeight)} reason={weightProblem} quiet={!touched} />
      <TextField name="height" label={names.height ?? ''} value={height} onChange={touch(setHeight)} reason={heightProblem} quiet={!touched} />
      <TextField name="muac" label={names.muac ?? ''} value={muac} onChange={touch(setMuac)} reason={muacProblem} quiet={!touched} />
      <div>
        <span className="nut-label">{names.oedema}</span>
        <Radios name="oedema" value={oedema} options={oedemaOptions} onChange={touch(setOedema)} />
        <FieldError name="oedema" reason={problems.oedema} quiet={!touched} />
      </div>

      {(askAppetite || askComplications) && (
        <>
          <h4>{t('outpatientCare', 'Outpatient care')}</h4>
          <div>
            <span className="nut-label">{names.appetite}</span>
            <Radios
              name="appetite"
              value={appetite}
              options={[
                { value: 'passed', label: t('passed', 'Passed') },
                { value: 'failed', label: t('failed', 'Failed') },
              ]}
              onChange={touch(setAppetite)}
            />
            <FieldError name="appetite" reason={problems.appetite} quiet={!touched} />
          </div>
          <div>
            <span className="nut-label">{names.complications}</span>
            <Radios
              name="complications"
              value={complications}
              options={[
                { value: 'yes', label: t('yes', 'Yes') },
                { value: 'no', label: t('no', 'No') },
              ]}
              onChange={touch(setComplications)}
            />
            <FieldError name="complications" reason={problems.complications} quiet={!touched} />
          </div>
        </>
      )}

      <div>
        <span className="nut-label">{t('classification', 'Classification (worked out)')}</span>
        <div
          className="nut-worked"
          data-nut-classification=""
          data-rule={worked.rule}
          data-classification={worked.classification ?? ''}
          data-care={worked.care ?? ''}
        >
          {worked.classification === null ? (
            <span className="nut-empty">{t('noClassification', 'Enter the measurements')}</span>
          ) : (
            <>
              <span className="nut-pill" data-tone={worked.classification === 'sam' ? 'red' : worked.classification === 'mam' ? 'amber' : 'green'}>
                {classificationName[worked.classification]}
              </span>
              {worked.care !== null && (
                <span className="nut-pill" data-tone={worked.care === 'outpatient' ? 'green' : 'amber'}>
                  {careName[worked.care]}
                </span>
              )}
              <div className="nut-quiet">{reasonOf[worked.rule]}</div>
            </>
          )}
        </div>
        {notAdmittedText[worked.rule] !== undefined && (
          <div className="nut-status" data-tone="amber" data-nut-not-admitted="" style={{ marginTop: '0.75rem' }}>
            {notAdmittedText[worked.rule]}
          </div>
        )}
      </div>

      {askSachets && (
        <>
          <h4>{t('ration', 'Ration')}</h4>
          <TextField name="sachets" label={names.sachets ?? ''} value={sachets} onChange={touch(setSachets)} reason={sachetsProblem} quiet={!touched} />
          {hint !== null && (
            <p className="nut-quiet" data-nut-ration-hint="" data-sachets={String(hint)} style={{ margin: 0 }}>
              {t('rationHint', 'Suggested for {{days}} days at {{weight}} kg: {{sachets}} sachets', {
                days: settings.visitIntervalDays,
                weight: (weightValue as number).toFixed(1),
                sachets: hint,
              })}
            </p>
          )}
        </>
      )}
    </Frame>
  );
}

/** The open episode of a child in the programme, or `null`. */
function openEpisode(records: NutritionRecord[] | null, today: string, settings: Settings): Episode | null {
  if (records === null) return null;
  const { episodes, status } = nutritionStatus({ records, today, settings });
  return status.status === 'inProgramme' ? (episodes[0] ?? null) : null;
}

export function VisitWorkspace({ workspaceProps, closeWorkspace }: WorkspaceProps) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const session = useSession();
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const today = todayOnTheCalendar();
  const { records, birthDate } = useChild(patientUuid, settings);
  const oedemaOptions = useOedemaOptions();

  const [touched, setTouched] = useState(false);
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState('');
  const [muac, setMuac] = useState('');
  const [oedema, setOedema] = useState('');
  const [sachets, setSachets] = useState('');

  const episode = openEpisode(records, today, settings);
  const all = episode === null ? [] : measurements(episode);
  const last = all[all.length - 1] ?? null;
  const lastDay = last?.datetime.slice(0, 10) ?? null;

  const saver = useSaving(patientUuid, closeWorkspace, async () => {
    const context: Context = {
      patientUuid,
      locationUuid: session?.sessionLocation?.uuid ?? '',
      providerUuid: session?.currentProvider?.uuid,
      date,
      today,
      latestRecord: latestMoment(records ?? []),
    };
    await saveVisit(
      context,
      { weightKg: parse(weight) as number, muacMm: parse(muac) as number, oedema: oedema as Oedema, sachets: parse(sachets) as number },
      settings,
    );
  });
  const touch = (set: (v: string) => void) => (v: string) => {
    set(v);
    setTouched(true);
    saver.clearFailed();
  };

  const dateProblem = refuseDate(date, 'visit', { today, birthDate, latestMeasurement: lastDay, latestDischarge: null });
  const weightProblem = refuseNumber('weight', weight);
  const muacProblem = refuseNumber('muac', muac);
  const sachetsProblem = refuseNumber('sachets', sachets);
  const problems: Record<string, Reason | undefined> = {
    date: dateProblem,
    weight: weightProblem,
    muac: muacProblem,
    oedema: oedema === '' ? 'required' : undefined,
    sachets: sachetsProblem,
  };
  const unanswered = Object.entries(problems).filter(([, why]) => why !== undefined);
  const canSave = episode !== null && unanswered.length === 0 && !saver.saving;
  const names: Record<string, string> = {
    date: t('dateOfVisit', 'Date of visit'),
    weight: t('weight', 'Weight (kg)'),
    muac: t('muac', 'MUAC (mm)'),
    oedema: t('oedema', 'Bilateral pitting oedema'),
    sachets: t('sachets', 'RUTF sachets given'),
  };

  const weightValue = weightProblem === undefined ? (parse(weight) as number) : null;
  const admission = episode?.admission ?? null;
  const sinceLast = weightValue !== null && last !== null ? weightChange(weightValue, last.weightKg) : null;
  const sinceAdmission = weightValue !== null && admission !== null ? weightChange(weightValue, admission.weightKg) : null;
  const gain =
    weightValue !== null && admission !== null && admission.weightKg !== null && isDay(date)
      ? averageGain({ weightKg: weightValue, date, admissionKg: admission.weightKg, admissionDate: admission.datetime.slice(0, 10) })
      : null;
  const gainDays = admission !== null && isDay(date) ? Math.round((Date.parse(date) - Date.parse(admission.datetime.slice(0, 10))) / 86_400_000) : 0;
  const hint =
    weightValue === null
      ? null
      : suggestedSachets({
          weightKg: weightValue,
          kcalPerKgPerDay: settings.rutfKcalPerKgPerDay,
          kcalPerSachet: settings.rutfKcalPerSachet,
          days: settings.visitIntervalDays,
        });

  return (
    <Frame
      title={t('visitTitle', 'Record a visit')}
      touched={touched}
      canSave={canSave}
      saving={saver.saving}
      failed={saver.failed}
      saveOff={t('saveOffAnswer', 'Save is off until these are answered correctly: {{fields}}.', {
        fields: unanswered.map(([name]) => names[name]).join(', '),
        interpolation: { escapeValue: false },
      })}
      onSave={() => void saver.save()}
      closeWorkspace={closeWorkspace}
      testId="data-nut-visit-form"
    >
      <DateField label={names.date ?? ''} value={date} onChange={touch(setDate)} reason={dateProblem} />
      <TextField name="weight" label={names.weight ?? ''} value={weight} onChange={touch(setWeight)} reason={weightProblem} quiet={!touched} />
      <div>
        <span className="nut-label">{t('weightChange', 'Weight change (worked out)')}</span>
        <div
          className="nut-worked"
          data-nut-weight-change=""
          data-since-last={signed(sinceLast)}
          data-since-admission={signed(sinceAdmission)}
          data-g-per-kg-day={signed(gain)}
        >
          {weightValue === null ? (
            <span className="nut-empty">{t('typeWeight', 'Type the weight')}</span>
          ) : (
            <>
              <div>
                {sinceLast !== null && lastDay !== null && (
                  <span className={sinceLast < 0 ? 'nut-red' : undefined}>
                    {t('sinceLast', '{{kg}} kg since {{date}}', { kg: signedForReading(sinceLast), date: shortDay(lastDay) })}
                  </span>
                )}
                {sinceLast !== null && sinceAdmission !== null && ' · '}
                {sinceAdmission !== null && (
                  <span className={sinceAdmission < 0 ? 'nut-red' : undefined}>
                    {t('sinceAdmissionKg', '{{kg}} kg since admission', { kg: signedForReading(sinceAdmission) })}
                  </span>
                )}
              </div>
              {gain !== null && (
                <div className="nut-quiet">
                  {t('averageGainDays', 'Average {{gain}} g/kg/day over {{days}} days', { gain: signedForReading(gain), days: gainDays })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <TextField name="muac" label={names.muac ?? ''} value={muac} onChange={touch(setMuac)} reason={muacProblem} quiet={!touched} />
      <div>
        <span className="nut-label">{names.oedema}</span>
        <Radios name="oedema" value={oedema} options={oedemaOptions} onChange={touch(setOedema)} />
        <FieldError name="oedema" reason={problems.oedema} quiet={!touched} />
      </div>
      <TextField name="sachets" label={names.sachets ?? ''} value={sachets} onChange={touch(setSachets)} reason={sachetsProblem} quiet={!touched} />
      {hint !== null && (
        <p className="nut-quiet" data-nut-ration-hint="" data-sachets={String(hint)} style={{ margin: 0 }}>
          {t('rationHint', 'Suggested for {{days}} days at {{weight}} kg: {{sachets}} sachets', {
            days: settings.visitIntervalDays,
            weight: (weightValue as number).toFixed(1),
            sachets: hint,
          })}
        </p>
      )}
    </Frame>
  );
}

export function DischargeWorkspace({ workspaceProps, closeWorkspace }: WorkspaceProps) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const session = useSession();
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const today = todayOnTheCalendar();
  const { records, birthDate } = useChild(patientUuid, settings);

  const [touched, setTouched] = useState(false);
  const [date, setDate] = useState(today);
  const [outcome, setOutcome] = useState('');

  const episode = openEpisode(records, today, settings);
  const all = episode === null ? [] : measurements(episode);
  const last = all[all.length - 1] ?? null;
  const cured = episode === null ? { met: false, dates: [] as string[] } : curedCriteria(episode);

  const saver = useSaving(patientUuid, closeWorkspace, async () => {
    const context: Context = {
      patientUuid,
      locationUuid: session?.sessionLocation?.uuid ?? '',
      providerUuid: session?.currentProvider?.uuid,
      date,
      today,
      latestRecord: latestMoment(records ?? []),
    };
    await saveDischarge(context, outcome as Outcome, settings);
  });
  const touch = (set: (v: string) => void) => (v: string) => {
    set(v);
    setTouched(true);
    saver.clearFailed();
  };

  const dateProblem = refuseDate(date, 'discharge', {
    today,
    birthDate,
    latestMeasurement: last?.datetime.slice(0, 10) ?? null,
    latestDischarge: null,
  });
  // D2: "cured" only when D1 is met, whatever is chosen.
  const outcomeProblem: Reason | undefined = outcome === '' || (outcome === 'cured' && !cured.met) ? 'required' : undefined;
  const canSave = episode !== null && dateProblem === undefined && outcomeProblem === undefined && !saver.saving;
  const names: Record<string, string> = {
    date: t('dateOfDischarge', 'Date of discharge'),
    outcome: t('outcome', 'Outcome'),
  };

  // The two latest measurements, newest first, with what fails in them.
  const latestTwo = [...all].slice(-2).reverse();
  const failing = latestTwo.find((m) => m.muacMm === null || m.muacMm < 125 || m.oedema !== 'none');
  const failText = (m: NutritionRecord) => {
    const day = shortDay(m.datetime.slice(0, 10));
    if (m.muacMm === null || m.muacMm < 125) return t('failMuac', 'MUAC {{muac}} mm on {{date}}.', { muac: m.muacMm ?? '—', date: day });
    return t('failOedema', 'Oedema {{mark}} on {{date}}.', { mark: oedemaMark(m.oedema), date: day });
  };

  return (
    <Frame
      title={t('dischargeTitle', 'Discharge')}
      touched={touched}
      canSave={canSave}
      saving={saver.saving}
      failed={saver.failed}
      saveOff={t('saveOffOutcome', 'Save is off until the date and the outcome are chosen correctly.')}
      onSave={() => void saver.save()}
      closeWorkspace={closeWorkspace}
      testId="data-nut-discharge-form"
    >
      <DateField label={names.date ?? ''} value={date} onChange={touch(setDate)} reason={dateProblem} />
      <div>
        <span className="nut-label">{t('curedCriteria', 'Cured criteria (worked out)')}</span>
        <div className="nut-worked" data-nut-cured-rule="" data-met={String(cured.met)} data-dates={cured.dates.join(' ')}>
          <span className="nut-pill" data-tone={cured.met ? 'green' : 'grey'}>
            {cured.met ? t('met', 'Met') : t('notMet', 'Not met')}
          </span>
          <div className="nut-quiet">
            {cured.met
              ? t('curedMetText', 'MUAC {{first}} mm on {{firstDate}} and {{second}} mm on {{secondDate}}, no oedema at either.', {
                  first: latestTwo[1]?.muacMm ?? '—',
                  firstDate: shortDay(latestTwo[1]?.datetime.slice(0, 10) ?? ''),
                  second: latestTwo[0]?.muacMm ?? '—',
                  secondDate: shortDay(latestTwo[0]?.datetime.slice(0, 10) ?? ''),
                })
              : `${failing === undefined ? '' : `${failText(failing)} `}${
                  all.length < 2
                    ? t('curedNeedsTwo', 'Only the admission is measured so far. Cured needs 125 mm or more and no oedema at the two latest measurements.')
                    : t('curedNeeds', 'Cured needs 125 mm or more and no oedema at the two latest measurements.')
                }`}
          </div>
        </div>
      </div>
      <div>
        <span className="nut-label">{names.outcome}</span>
        <Radios
          name="outcome"
          value={outcome}
          stacked
          options={[
            cured.met
              ? { value: 'cured', label: t('outcomeCuredLabel', 'Cured') }
              : { value: 'cured', label: t('outcomeCuredNotOffered', 'Cured (not offered)'), disabled: true },
            { value: 'defaulted', label: t('outcomeDefaultedLabel', 'Defaulted') },
            { value: 'transferred', label: t('outcomeTransferredLabel', 'Transferred') },
            { value: 'nonResponder', label: t('outcomeNonResponderLabel', 'Non-responder') },
            { value: 'died', label: t('outcomeDiedLabel', 'Died') },
          ]}
          onChange={touch(setOutcome)}
        />
        <FieldError name="outcome" reason={outcomeProblem} quiet={!touched} />
      </div>
    </Frame>
  );
}
