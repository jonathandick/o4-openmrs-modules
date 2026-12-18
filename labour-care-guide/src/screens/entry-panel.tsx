// "Record observations": the side panel. The time of observation is now and can be changed.
// Only what is filled in is saved, and nothing is saved until "Save". A value that meets the
// Guide's alert is marked as it is typed. A failed save leaves the panel as it was.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ALERT_TABLE, GUIDE_INSTRUCTION } from '../clinical/alert-table.ts';
import { isAlert, lineFor } from '../clinical/alerts.ts';
import { readNumber, refuseTime } from '../clinical/entry.ts';
import { saveObservations, type ActiveVisit } from '../data/labour-record.ts';
import type { Settings } from '../settings.ts';
import { Panel } from './panels.tsx';
import { ROW_NAMES, SECTION_NAMES, UNITS } from './rows.ts';
import { fromField, toField } from './times.ts';

interface Props {
  patientUuid: string;
  visit: ActiveVisit;
  settings: Settings;
  activeLabourDiagnosedAt: number;
  /** In the second stage the cervix is not recorded (the Guide: "not recorded"). */
  secondStage: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function EntryPanel({
  patientUuid,
  visit,
  settings,
  activeLabourDiagnosedAt,
  secondStage,
  onClose,
  onSaved,
}: Props) {
  const { t } = useTranslation();
  const lines = ALERT_TABLE.filter((line) => !(secondStage && line.key === 'cervix'));
  const [observedAt, setObservedAt] = useState(() => toField(Date.now()));
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refused, setRefused] = useState(false);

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

  const isCoded = (key: string) => {
    const kind = lineFor(key).rule.kind;
    return kind === 'coded' || kind === 'never';
  };
  /** The value of a field: a number, a code, nothing (left empty) or a refusal. */
  const read = (key: string) => {
    const text = typed[key] ?? '';
    if (isCoded(key)) return text === '' ? ({ empty: true } as const) : ({ value: text } as const);
    return readNumber(key, text);
  };
  const problem = (key: string): string | undefined => {
    const result = read(key);
    if (!('refused' in result)) return undefined;
    return result.refused === 'outOfRange'
      ? t('outOfRange', 'This cannot be a measurement: it must be from {{min}} to {{max}}.', result)
      : result.refused === 'notWhole'
        ? t('notWholeNumber', 'This is not a whole number.')
        : t('notANumber', 'This is not a number.');
  };
  const alerting = lines.filter((line) => {
    const result = read(line.key);
    return 'value' in result && isAlert(line.key, result.value);
  });
  const anyRefused = timeProblem !== undefined || lines.some((line) => problem(line.key) !== undefined);

  async function save() {
    if (anyRefused || at === undefined) {
      setRefused(true);
      return;
    }
    const values: Record<string, number | string> = {};
    for (const line of lines) {
      const result = read(line.key);
      if ('value' in result) values[line.key] = result.value;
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

  let section: string | undefined;
  return (
    <Panel
      attribute="data-labour-care-panel"
      title={t('recordObservations', 'Record observations')}
      onClose={onClose}
      buttons={
        <>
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
        </>
      }
    >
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
      {lines.map((line) => {
        const heading = line.section !== section;
        section = line.section;
        const [sectionId, sectionEnglish] = SECTION_NAMES[line.section];
        const [nameId, nameEnglish] = ROW_NAMES[line.key] ?? [line.key, line.key];
        const isAlerting = alerting.includes(line);
        const wrong = problem(line.key);
        const unit = UNITS[line.key];
        const options =
          line.rule.kind === 'coded' || line.rule.kind === 'never' ? line.rule.values : undefined;
        const set = (value: string) => {
          setTyped({ ...typed, [line.key]: value });
          setRefused(false);
        };
        return (
          <React.Fragment key={line.key}>
            {heading && <h4>{t(sectionId, sectionEnglish)}</h4>}
            <div className="lcg-field">
              <label htmlFor={`lcg-${line.key}`}>
                {t(nameId, nameEnglish)}
                {unit === undefined ? '' : ` (${unit})`}
              </label>
              {options === undefined ? (
                <input
                  id={`lcg-${line.key}`}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  data-labour-care-field={line.key}
                  data-alert={isAlerting ? 'true' : 'false'}
                  value={typed[line.key] ?? ''}
                  onChange={(e) => {
                    set(e.target.value);
                  }}
                />
              ) : (
                <select
                  id={`lcg-${line.key}`}
                  data-labour-care-field={line.key}
                  data-alert={isAlerting ? 'true' : 'false'}
                  value={typed[line.key] ?? ''}
                  onChange={(e) => {
                    set(e.target.value);
                  }}
                >
                  <option value="">—</option>
                  {options.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              )}
              {isAlerting && (
                <div className="lcg-red" data-labour-care-field-alert={line.key}>
                  {t('alertPrinted', 'Alert: {{alert}}', {
                    alert: line.printed,
                    interpolation: { escapeValue: false },
                  })}
                </div>
              )}
              {wrong !== undefined && (
                <div className="lcg-red" data-labour-care-field-error={line.key}>
                  {wrong}
                </div>
              )}
            </div>
          </React.Fragment>
        );
      })}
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
    </Panel>
  );
}
