// Starting the record: what the Guide's header holds. Nothing is saved until "Start record".
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { mayStart, readNumber, refuseTime, START_DILATATION } from '../clinical/entry.ts';
import { saveStart, type ActiveVisit, type StartOfRecord } from '../data/labour-record.ts';
import type { Settings } from '../settings.ts';
import { fromField, toField } from './times.ts';

interface Props {
  patientUuid: string;
  visit: ActiveVisit;
  settings: Settings;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}

export function StartForm({ patientUuid, visit, settings, onCancel, onSaved }: Props) {
  const { t } = useTranslation();
  const [diagnosedAt, setDiagnosedAt] = useState(() => toField(Date.now()));
  const [dilatation, setDilatation] = useState('');
  const [parity, setParity] = useState('');
  const [onset, setOnset] = useState<StartOfRecord['onset'] | ''>('');
  const [membranes, setMembranes] = useState<StartOfRecord['membranes'] | ''>('');
  const [membranesAt, setMembranesAt] = useState('');
  const [riskFactors, setRiskFactors] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const at = fromField(diagnosedAt);
  const cm = /^\d+$/.test(dilatation.trim()) ? Number(dilatation.trim()) : undefined;
  const cervix = readNumber('cervix', dilatation);
  const para = /^\d{1,2}$/.test(parity.trim()) ? Number(parity.trim()) : undefined;
  const rupturedAt = fromField(membranesAt);

  // Why the record cannot be started yet, if it cannot. The first reason is the one shown.
  let reason: string | undefined;
  if (cm !== undefined && cm < START_DILATATION) {
    reason = t(
      'startsAtFive',
      'The Guide starts in active labour: cervical dilatation of 5 cm or more. It is not started in the latent phase.',
    );
  } else if (at === undefined) {
    reason = t('needDiagnosedAt', 'Give the date and time active labour was diagnosed.');
  } else if (refuseTime(at, Date.now()) !== undefined) {
    reason = t('diagnosedInFuture', 'The time active labour was diagnosed cannot be in the future.');
  } else if (dilatation.trim() === '') {
    reason = t('needDilatation', 'Give the cervical dilatation at diagnosis.');
  } else if (!('value' in cervix) || !mayStart(cervix.value)) {
    reason = t('dilatationRange', 'Cervical dilatation is a whole number of centimetres, 5 to 10.');
  } else if (para === undefined) {
    reason = t('needParity', 'Give the parity as a whole number.');
  } else if (onset === '') {
    reason = t('needOnset', 'Say whether labour began spontaneously or was induced.');
  } else if (membranes === '') {
    reason = t('needMembranes', 'Say whether the membranes have ruptured.');
  } else if (membranes === 'ruptured' && rupturedAt === undefined) {
    reason = t('needMembranesAt', 'Give the date and time the membranes ruptured.');
  }
  const ready = reason === undefined;

  async function start() {
    if (!ready || at === undefined || cm === undefined || para === undefined) return;
    if (onset === '' || membranes === '') return;
    setSaving(true);
    setFailed(false);
    try {
      await saveStart(patientUuid, visit, settings, {
        activeLabourDiagnosedAt: at,
        dilatation: cm,
        parity: para,
        onset,
        membranes,
        ...(membranes === 'ruptured' && rupturedAt !== undefined
          ? { membranesRupturedAt: rupturedAt }
          : {}),
        riskFactors,
      });
      await onSaved();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  const choice = <T extends string>(
    field: string,
    value: T,
    label: string,
    chosen: T | '',
    set: (value: T) => void,
  ) => (
    <label className="lcg-choice">
      <input
        type="radio"
        name={`lcg-${field}`}
        data-labour-care-field={field}
        value={value}
        checked={chosen === value}
        onChange={() => {
          set(value);
        }}
      />
      {label}
    </label>
  );

  return (
    <div className="lcg-box lcg-form" data-labour-care-start-form="">
      <h3>{t('startTitle', 'Start labour care record')}</h3>
      <div className="lcg-field">
        <label htmlFor="lcg-diagnosed">
          {t('activeLabourDiagnosed', 'Active labour diagnosed')}
        </label>
        <input
          id="lcg-diagnosed"
          type="datetime-local"
          data-labour-care-field="diagnosedAt"
          value={diagnosedAt}
          onChange={(e) => {
            setDiagnosedAt(e.target.value);
          }}
        />
      </div>
      <div className="lcg-pair">
        <div className="lcg-field">
          <label htmlFor="lcg-dilatation">
            {t('dilatationAtDiagnosis', 'Cervical dilatation at diagnosis (cm)')}
          </label>
          <input
            id="lcg-dilatation"
            type="text"
            inputMode="numeric"
            data-labour-care-field="dilatation"
            value={dilatation}
            onChange={(e) => {
              setDilatation(e.target.value);
            }}
          />
        </div>
        <div className="lcg-field">
          <label htmlFor="lcg-parity">{t('parity', 'Parity')}</label>
          <input
            id="lcg-parity"
            type="text"
            inputMode="numeric"
            data-labour-care-field="parity"
            value={parity}
            onChange={(e) => {
              setParity(e.target.value);
            }}
          />
        </div>
      </div>
      <div className="lcg-field">
        <fieldset>
          <legend>{t('labourOnset', 'Labour onset')}</legend>
          {choice('onset', 'spontaneous', t('spontaneous', 'Spontaneous'), onset, setOnset)}
          {choice('onset', 'induced', t('induced', 'Induced'), onset, setOnset)}
        </fieldset>
      </div>
      <div className="lcg-field">
        <fieldset>
          <legend>{t('rupturedMembranes', 'Ruptured membranes')}</legend>
          {choice('membranes', 'notRuptured', t('no', 'No'), membranes, setMembranes)}
          {choice('membranes', 'ruptured', t('yes', 'Yes'), membranes, setMembranes)}
          {choice('membranes', 'unknown', t('unknown', 'Unknown'), membranes, setMembranes)}
        </fieldset>
      </div>
      {membranes === 'ruptured' && (
        <div className="lcg-field">
          <label htmlFor="lcg-membranes-at">{t('membranesAt', 'Membranes ruptured at')}</label>
          <input
            id="lcg-membranes-at"
            type="datetime-local"
            data-labour-care-field="membranesAt"
            value={membranesAt}
            onChange={(e) => {
              setMembranesAt(e.target.value);
            }}
          />
        </div>
      )}
      <div className="lcg-field">
        <label htmlFor="lcg-risk">{t('riskFactors', 'Risk factors')}</label>
        <textarea
          id="lcg-risk"
          data-labour-care-field="riskFactors"
          value={riskFactors}
          onChange={(e) => {
            setRiskFactors(e.target.value);
          }}
        />
      </div>
      {reason !== undefined && (
        <p
          className={cm !== undefined && cm < START_DILATATION ? 'lcg-red' : 'lcg-quiet'}
          data-labour-care-start-reason=""
        >
          {reason}
        </p>
      )}
      {failed && (
        <p className="lcg-red" data-labour-care-start-failed="">
          {t('startNotSaved', 'The record was not started: it could not be saved. Nothing was saved.')}
        </p>
      )}
      <button type="button" className="cds--btn cds--btn--secondary" onClick={onCancel}>
        {t('cancel', 'Cancel')}
      </button>
      <button
        type="button"
        className="cds--btn cds--btn--primary"
        data-labour-care-start-save=""
        disabled={!ready || saving}
        onClick={() => void start()}
      >
        {t('startSave', 'Start record')}
      </button>
    </div>
  );
}
