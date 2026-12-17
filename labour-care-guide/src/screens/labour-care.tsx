// The labour care record in the patient chart's main area. The chart hands it the patient.
// This file decides which of the record's states is shown; it works out nothing clinical and
// never calls the backend: reading and saving are the data folder's.
import React, { useCallback, useEffect, useState } from 'react';
import { useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import {
  activeVisit,
  readRecord,
  type ActiveVisit,
  type LabourRecord,
} from '../data/labour-record.ts';
import { missingSettings, type Settings } from '../settings.ts';
import { EntryPanel } from './entry-panel.tsx';
import { RecordView } from './record.tsx';
import { StartForm } from './start-form.tsx';
import { styles } from './styles.ts';

interface Props {
  patientUuid: string;
  patient?: { gender?: string };
}

type Shown =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'no-visit' }
  | { state: 'not-started'; visit: ActiveVisit }
  | { state: 'starting'; visit: ActiveVisit }
  | { state: 'record'; visit: ActiveVisit; record: LabourRecord };

/** The time now, read again twice a minute, so the grid and the "time now" keep up. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 30000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

export function LabourCare({ patientUuid, patient }: Props) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const missing = missingSettings(settings);
  const settingsReady = missing.length === 0;
  const female = patient?.gender === 'female';
  const now = useNow();
  const [shown, setShown] = useState<Shown>({ state: 'loading' });
  const [panelOpen, setPanelOpen] = useState(false);

  /** Reads the visit and its record from the backend. What is shown is only what it confirmed. */
  const read = useCallback(async () => {
    try {
      const visit = await activeVisit(patientUuid);
      if (visit === undefined) {
        setShown({ state: 'no-visit' });
        return;
      }
      const record = await readRecord(patientUuid, visit.uuid, settings);
      setShown(
        record === undefined ? { state: 'not-started', visit } : { state: 'record', visit, record },
      );
    } catch {
      setShown({ state: 'failed' });
    }
  }, [patientUuid, settings]);

  useEffect(() => {
    if (settingsReady && female) void read();
  }, [settingsReady, female, read]);

  const state = !settingsReady
    ? 'settings-missing'
    : patient === undefined
      ? 'loading'
      : !female
        ? 'not-female'
        : shown.state;

  return (
    <div className="lcg" data-labour-care="" data-state={state}>
      <style>{styles}</style>
      <h2>{t('labourCare', 'Labour care')}</h2>

      {state === 'settings-missing' && (
        <div className="lcg-box" data-labour-care-settings-missing="">
          <p>
            {t(
              'settingsMissing',
              'Labour care is not set up on this site, so no record can be started. These settings have no value:',
            )}
          </p>
          <ul>
            {missing.map((name) => (
              <li key={name} data-labour-care-missing-setting={name}>
                <code>{name}</code>
              </li>
            ))}
          </ul>
        </div>
      )}

      {state === 'loading' && <p>{t('loading', 'Reading the labour care record')}</p>}

      {state === 'failed' && (
        <p className="lcg-red">
          {t('readFailed', 'The labour care record could not be read. Nothing is shown.')}
        </p>
      )}

      {state === 'not-female' && (
        <p>{t('notFemale', 'Labour care is offered for a patient recorded as female.')}</p>
      )}

      {state === 'no-visit' && (
        <p data-labour-care-no-visit="">
          {t(
            'noVisit',
            'This patient has no active visit. A visit is needed before a labour care record can be started.',
          )}
        </p>
      )}

      {state === 'not-started' && shown.state === 'not-started' && (
        <div className="lcg-box">
          <p data-labour-care-none="">
            {t('noRecord', 'No labour care record for this visit')}
          </p>
          <p className="lcg-quiet">
            {t(
              'whenStarted',
              'The Guide is started when active labour is diagnosed: cervical dilatation of 5 cm or more. It is not started in the latent phase.',
            )}
          </p>
          <button
            type="button"
            className="cds--btn cds--btn--primary"
            data-labour-care-start=""
            onClick={() => {
              setShown({ state: 'starting', visit: shown.visit });
            }}
          >
            {t('startRecord', 'Start labour care record')}
          </button>
        </div>
      )}

      {state === 'starting' && shown.state === 'starting' && (
        <StartForm
          patientUuid={patientUuid}
          visit={shown.visit}
          settings={settings}
          onCancel={() => {
            setShown({ state: 'not-started', visit: shown.visit });
          }}
          onSaved={read}
        />
      )}

      {state === 'record' && shown.state === 'record' && (
        <>
          <RecordView
            record={shown.record}
            now={now}
            onRecord={() => {
              setPanelOpen(true);
            }}
          />
          {panelOpen && (
            <EntryPanel
              patientUuid={patientUuid}
              visit={shown.visit}
              settings={settings}
              activeLabourDiagnosedAt={shown.record.start.activeLabourDiagnosedAt}
              onClose={() => {
                setPanelOpen(false);
              }}
              onSaved={async () => {
                await read();
                setPanelOpen(false);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
