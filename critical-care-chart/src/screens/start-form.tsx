// "Start critical care chart": the start time (now, changeable; not before the admission, not in
// the future) and, optionally, the weight. The latest weight on record is shown beside it.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readNumber, refuseStart, type DictionaryLimits } from '../clinical/entry.ts';
import { saveStart, type ActiveVisit, type Weight } from '../data/critical-care.ts';
import type { Settings } from '../settings.ts';
import { dayOnly, fromField, shortDay, toField } from './times.ts';

interface Props {
  patientUuid: string;
  visit: ActiveVisit;
  settings: Settings;
  admittedAt: number;
  weight: Weight | undefined;
  weightLimits: DictionaryLimits | undefined;
  now: number;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}

export function StartForm({ patientUuid, visit, settings, admittedAt, weight, weightLimits, now, onCancel, onSaved }: Props) {
  const { t } = useTranslation();
  const [startText, setStartText] = useState(() => toField(Date.now()));
  const [weightText, setWeightText] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const startAt = fromField(startText);
  const timeRefusal = refuseStart(startAt, Math.max(now, Date.now()), admittedAt);
  const read = readNumber('weight', weightText, { allowDecimal: true, lowAbsolute: weightLimits?.lowAbsolute, hiAbsolute: weightLimits?.hiAbsolute });
  const weightKg = 'value' in read ? read.value : undefined;
  // The weight has no row of its own, so its own sanity limits are here.
  const weightProblem =
    'refused' in read || (weightKg !== undefined && (weightKg <= 0 || weightKg > 500))
      ? t('weightProblem', 'The weight must be a number of kilograms from 1 to 500.')
      : undefined;
  const timeProblem =
    timeRefusal === 'missing'
      ? t('needStart', 'Give the time the chart starts.')
      : timeRefusal === 'inTheFuture'
        ? t('startInFuture', 'The start cannot be in the future.')
        : timeRefusal === 'beforeStart'
          ? t('startBeforeAdmission', 'The start cannot be before the admission.')
          : undefined;
  const reason = timeProblem ?? weightProblem;

  async function save() {
    if (reason !== undefined || startAt === undefined) return;
    setSaving(true);
    setFailed(false);
    try {
      await saveStart(patientUuid, visit, settings, startAt, weightKg);
      await onSaved();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <div className="cc-box cc-form" data-critical-care-start-form="">
      <h3>{t('startTitle', 'Start critical care chart')}</h3>
      <div className="cc-field">
        <label htmlFor="cc-start-at">{t('startAt', 'Chart starts at')}</label>
        <input
          id="cc-start-at"
          type="datetime-local"
          data-critical-care-field="startAt"
          value={startText}
          onChange={(e) => {
            setStartText(e.target.value);
          }}
        />
      </div>
      <div className="cc-field">
        <label htmlFor="cc-weight">{t('weightForUrine', 'Weight (kg), for urine per kg')}</label>
        <input
          id="cc-weight"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          data-critical-care-field="weight"
          data-refused={weightProblem === undefined ? 'false' : 'true'}
          value={weightText}
          onChange={(e) => {
            setWeightText(e.target.value);
          }}
        />
        <p className="cc-quiet" data-critical-care-latest-weight="">
          {weight === undefined
            ? t('noWeightOnRecord', 'No weight on record. Leave empty to start without one; urine per kg is then not worked out.')
            : t(
                'latestWeight',
                'Latest weight on record: {{kg}} kg, {{day}}. Leave empty to start without one; urine per kg is then not worked out.',
                { kg: weight.kg, day: `${shortDay(weight.time)} ${dayOnly(weight.time).slice(-4)}` },
              )}
        </p>
      </div>
      {reason !== undefined && (
        <p className="cc-red" data-critical-care-start-reason="">
          {reason}
        </p>
      )}
      {failed && (
        <p className="cc-red" data-critical-care-save-failed="">
          {t('startFailed', 'The chart was not started. Nothing is lost: try again.')}
        </p>
      )}
      <div>
        <button type="button" className="cds--btn cds--btn--secondary" onClick={onCancel}>
          {t('cancel', 'Cancel')}
        </button>
        <button
          type="button"
          className="cds--btn cds--btn--primary"
          data-critical-care-start-save=""
          disabled={reason !== undefined || saving}
          onClick={() => void save()}
        >
          {t('startChart', 'Start chart')}
        </button>
      </div>
    </div>
  );
}
