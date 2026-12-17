// "Record observations": the side panel. The time of observation is now and can be changed.
// Only what is filled in is saved, and nothing is saved until "Save". A value that meets the
// Guide's alert is marked as it is typed. A failed save leaves the panel as it was.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GUIDE_INSTRUCTION } from '../clinical/alert-table.ts';
import { isAlert, lineFor } from '../clinical/alerts.ts';
import { readNumber, refuseTime } from '../clinical/entry.ts';
import { saveObservations, type ActiveVisit } from '../data/labour-record.ts';
import type { Settings } from '../settings.ts';
import { ROW_NAMES } from './rows.ts';
import { fromField, toField } from './times.ts';

interface Props {
  patientUuid: string;
  visit: ActiveVisit;
  settings: Settings;
  activeLabourDiagnosedAt: number;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

const FIELDS = ['baselineFhr', 'contractionsPer10Min'] as const;
type Field = (typeof FIELDS)[number];

export function EntryPanel({
  patientUuid,
  visit,
  settings,
  activeLabourDiagnosedAt,
  onClose,
  onSaved,
}: Props) {
  const { t } = useTranslation();
  const [observedAt, setObservedAt] = useState(() => toField(Date.now()));
  const [typed, setTyped] = useState<Record<Field, string>>({
    baselineFhr: '',
    contractionsPer10Min: '',
  });
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refused, setRefused] = useState(false);

  const read = {
    baselineFhr: readNumber('baselineFhr', typed.baselineFhr),
    contractionsPer10Min: readNumber('contractionsPer10Min', typed.contractionsPer10Min),
  };
  const at = fromField(observedAt);
  const timeRefusal =
    at === undefined ? 'missing' : refuseTime(at, Date.now(), activeLabourDiagnosedAt);
  const timeProblem =
    timeRefusal === 'missing'
      ? t('needObservedAt', 'Give the time of observation.')
      : timeRefusal === 'inTheFuture'
        ? t('observedInFuture', 'The time of observation cannot be in the future.')
        : timeRefusal === 'beforeActiveLabour'
          ? t(
              'observedBeforeLabour',
              'The time of observation cannot be before active labour was diagnosed.',
            )
          : undefined;

  const problem = (field: Field): string | undefined => {
    const result = read[field];
    if (!('refused' in result)) return undefined;
    return result.refused === 'outOfRange'
      ? t('outOfRange', 'This cannot be a measurement: it must be from {{min}} to {{max}}.', result)
      : t('notWholeNumber', 'This is not a whole number.');
  };
  const alerting = FIELDS.filter((field) => {
    const result = read[field];
    return 'value' in result && isAlert(field, result.value);
  });
  const anyRefused = timeProblem !== undefined || FIELDS.some((f) => problem(f) !== undefined);

  async function save() {
    if (anyRefused || at === undefined) {
      setRefused(true);
      return;
    }
    const values: { baselineFhr?: number; contractionsPer10Min?: number } = {};
    for (const field of FIELDS) {
      const result = read[field];
      if ('value' in result) values[field] = result.value;
    }
    setSaving(true);
    setFailed(false);
    try {
      await saveObservations(patientUuid, visit, settings, at, values);
      await onSaved();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  const field = (name: Field, unit: string) => {
    const [id, english] = ROW_NAMES[name] ?? [name, name];
    const isAlerting = alerting.includes(name);
    const wrong = problem(name);
    return (
      <div className="lcg-field">
        <label htmlFor={`lcg-${name}`}>
          {t(id, english)}
          {unit}
        </label>
        <input
          id={`lcg-${name}`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          data-labour-care-field={name}
          data-alert={isAlerting ? 'true' : 'false'}
          value={typed[name]}
          onChange={(e) => {
            setTyped({ ...typed, [name]: e.target.value });
            setRefused(false);
          }}
        />
        {isAlerting && (
          <div className="lcg-red" data-labour-care-field-alert={name}>
            {t('alertPrinted', 'Alert: {{alert}}', {
              alert: lineFor(name).printed,
              interpolation: { escapeValue: false },
            })}
          </div>
        )}
        {wrong !== undefined && (
          <div className="lcg-red" data-labour-care-field-error={name}>
            {wrong}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="lcg-panel" data-labour-care-panel="">
      <div className="lcg-panel-title">
        <span>{t('recordObservations', 'Record observations')}</span>
        <button type="button" aria-label={t('close', 'Close')} onClick={onClose}>
          ×
        </button>
      </div>
      <div className="lcg-panel-body">
        <div className="lcg-field">
          <label htmlFor="lcg-observed-at">{t('timeOfObservation', 'Time of observation')}</label>
          <input
            id="lcg-observed-at"
            type="datetime-local"
            data-labour-care-field="observedAt"
            value={observedAt}
            onChange={(e) => {
              setObservedAt(e.target.value);
              setRefused(false);
            }}
          />
          {timeProblem !== undefined && (
            <div className="lcg-red" data-labour-care-field-error="observedAt">
              {timeProblem}
            </div>
          )}
        </div>
        <p className="lcg-quiet">
          {t('fillOnlyObserved', 'Fill in only what was observed. Empty fields are not saved.')}
        </p>
        <h4>{t('sectionBaby', 'Baby')}</h4>
        {field('baselineFhr', ' (bpm)')}
        <h4>{t('sectionLabourProgress', 'Labour progress')}</h4>
        {field('contractionsPer10Min', '')}
        {alerting.length > 0 && (
          <div className="lcg-alerts" data-labour-care-panel-alerts="">
            <h3>
              {alerting.length === 1
                ? t('oneValueAlert', "1 value meets the Guide's alert criteria")
                : t('manyValuesAlert', "{{count}} values meet the Guide's alert criteria", {
                    count: alerting.length,
                  })}
            </h3>
            <p>
              {t('checkThenSave', 'Check the values. If they are right, save.')}{' '}
              {t('guideInstruction', GUIDE_INSTRUCTION)}.
            </p>
          </div>
        )}
        {refused && anyRefused && (
          <p className="lcg-red" data-labour-care-save-refused="">
            {t('notSavedRefused', 'Not saved. Correct what is marked above.')}
          </p>
        )}
        {failed && (
          <p className="lcg-red" data-labour-care-save-failed="">
            {t('notSaved', 'The entry was not saved. Nothing here is lost: try Save again.')}
          </p>
        )}
      </div>
      <div className="lcg-panel-buttons">
        <button
          type="button"
          className="cds--btn cds--btn--secondary"
          data-labour-care-cancel=""
          onClick={onClose}
        >
          {t('cancel', 'Cancel')}
        </button>
        <button
          type="button"
          className="cds--btn cds--btn--primary"
          data-labour-care-save=""
          disabled={saving}
          onClick={() => void save()}
        >
          {t('save', 'Save')}
        </button>
      </div>
    </aside>
  );
}
