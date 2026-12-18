// The labour care record in the patient chart's main area. The chart hands it the patient.
// This file decides which of the record's states is shown; it works out nothing clinical and
// never calls the backend: reading and saving are the data folder's.
//
// The page follows the visit (rule V1): it asks again every few seconds whether the woman has an
// active visit, and reads the record again when that changes, so a visit started from the chart
// while this page is open is noticed without a reload.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { launchWorkspace2, useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import {
  activeVisit,
  readState,
  type ActiveVisit,
  type VisitState,
} from '../data/labour-record.ts';
import { missingSettings, type Settings } from '../settings.ts';
import { ENTRY_WORKSPACE, SAVED_EVENT } from './entry-panel.tsx';
import { describeRecord } from './model.ts';
import { EndForm, ErrorForm, PlanForm, PushingForm } from './panels.tsx';
import { RecordView, type Correction } from './record.tsx';
import { ROW_NAMES } from './rows.ts';
import { StartForm } from './start-form.tsx';
import { styles } from './styles.ts';
import { clock, initials } from './times.ts';

interface Props {
  patientUuid: string;
  patient?: { gender?: string };
}

type Shown =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'no-visit' }
  | { state: 'ready'; visit: ActiveVisit; data: VisitState };

type Open =
  | { kind: 'plan' }
  | { kind: 'pushing' }
  | { kind: 'end' }
  | { kind: 'error'; correction: Correction };

/** How often the page asks whether the visit has changed. */
const VISIT_CHECK_MS = 3000;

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
  const [starting, setStarting] = useState(false);
  const [open, setOpen] = useState<Open | undefined>();
  const [showEarlier, setShowEarlier] = useState(false);
  const latest = useRef<Shown>(shown);
  latest.current = shown;

  /** Reads the visit and its record from the backend. What is shown is only what it confirmed. */
  const read = useCallback(async () => {
    try {
      const visit = await activeVisit(patientUuid);
      if (visit === undefined) {
        setShown({ state: 'no-visit' });
        return;
      }
      const data = await readState(patientUuid, visit.uuid, settings);
      setShown({ state: 'ready', visit, data });
    } catch {
      setShown({ state: 'failed' });
    }
  }, [patientUuid, settings]);

  useEffect(() => {
    if (settingsReady && female) void read();
  }, [settingsReady, female, read]);

  // A save made in the side panel, on whichever page of the chart: read the record again.
  useEffect(() => {
    if (!settingsReady || !female) return undefined;
    const onSaved = (event: Event) => {
      const who = (event as CustomEvent<{ patientUuid?: string }>).detail?.patientUuid;
      if (who === patientUuid) void read();
    };
    window.addEventListener(SAVED_EVENT, onSaved);
    return () => {
      window.removeEventListener(SAVED_EVENT, onSaved);
    };
  }, [settingsReady, female, patientUuid, read]);

  // Rule V1: notice a visit started (or ended) while the page is open.
  useEffect(() => {
    if (!settingsReady || !female) return undefined;
    const timer = setInterval(() => {
      void (async () => {
        try {
          const current = latest.current;
          if (current.state === 'loading' || current.state === 'failed') return;
          const visit = await activeVisit(patientUuid);
          const known = current.state === 'ready' ? current.visit.uuid : undefined;
          if (visit?.uuid !== known) await read();
        } catch {
          // The next check tries again; what is on the page stays as it was.
        }
      })();
    }, VISIT_CHECK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [settingsReady, female, patientUuid, read]);

  const record = shown.state === 'ready' ? shown.data.record : undefined;
  const earlier = shown.state === 'ready' ? shown.data.earlier : undefined;
  const state = !settingsReady
    ? 'settings-missing'
    : patient === undefined
      ? 'loading'
      : !female
        ? 'not-female'
        : shown.state === 'ready'
          ? record !== undefined
            ? 'record'
            : starting
              ? 'starting'
              : 'not-started'
          : shown.state;

  const close = () => {
    setOpen(undefined);
  };
  const saved = async () => {
    await read();
    setOpen(undefined);
  };
  const rowName = (key: string) => {
    const [id, english] = ROW_NAMES[key] ?? [key, key];
    return t(id, english);
  };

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

      {state === 'not-started' && (
        <div className="lcg-box">
          <p data-labour-care-none="">{t('noRecord', 'No labour care record for this visit')}</p>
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
              setStarting(true);
            }}
          >
            {t('startRecord', 'Start labour care record')}
          </button>
        </div>
      )}

      {state === 'not-started' && earlier !== undefined && (
        <div className="lcg-earlier" data-labour-care-earlier="">
          <p>
            {t(
              'earlierRecord',
              'A record started at {{start}} was marked started in error by {{who}} at {{time}}: {{reason}}.',
              {
                start: clock(earlier.record.start.activeLabourDiagnosedAt),
                who: initials(earlier.markedBy),
                time: clock(earlier.markedAt),
                reason: earlier.reason,
                interpolation: { escapeValue: false },
              },
            )}{' '}
            <button
              type="button"
              className="cds--btn cds--btn--ghost"
              data-labour-care-earlier-show=""
              onClick={() => {
                setShowEarlier(!showEarlier);
              }}
            >
              {showEarlier ? t('hideIt', 'Hide it') : t('showIt', 'Show it')}
            </button>
          </p>
          {showEarlier && (
            <div data-labour-care-earlier-record="">
              <RecordView record={earlier.record} now={now} earlier />
            </div>
          )}
        </div>
      )}

      {state === 'starting' && shown.state === 'ready' && (
        <StartForm
          patientUuid={patientUuid}
          visit={shown.visit}
          settings={settings}
          onCancel={() => {
            setStarting(false);
          }}
          onSaved={async () => {
            await read();
            setStarting(false);
          }}
        />
      )}

      {state === 'record' && shown.state === 'ready' && record !== undefined && (
        <>
          <RecordView
            record={record}
            now={now}
            onRecord={() => {
              // O3's side panel. Pressed again with the form open, it changes nothing.
              void launchWorkspace2(ENTRY_WORKSPACE, { patientUuid });
            }}
            onPlan={() => {
              setOpen({ kind: 'plan' });
            }}
            onPushing={() => {
              setOpen({ kind: 'pushing' });
            }}
            onEnd={() => {
              setOpen({ kind: 'end' });
            }}
            onCorrect={(correction) => {
              setOpen({ kind: 'error', correction });
            }}
          />
          {open?.kind === 'plan' && (
            <PlanForm
              patientUuid={patientUuid}
              visit={shown.visit}
              settings={settings}
              answering={describeRecord(record, now).alerts.map((alert) =>
                alert.key === 'secondStage'
                  ? t('secondStageShort', 'Second stage: birth not completed in time')
                  : `${rowName(alert.key)} ${String(alert.value)} at ${clock(alert.time)}`,
              )}
              onClose={close}
              onSaved={saved}
            />
          )}
          {open?.kind === 'pushing' && (
            <PushingForm
              patientUuid={patientUuid}
              visit={shown.visit}
              settings={settings}
              activeLabourDiagnosedAt={record.start.activeLabourDiagnosedAt}
              onClose={close}
              onSaved={saved}
            />
          )}
          {open?.kind === 'end' && (
            <EndForm
              patientUuid={patientUuid}
              visit={shown.visit}
              settings={settings}
              record={record}
              onClose={close}
              onSaved={saved}
            />
          )}
          {open?.kind === 'error' && (
            <ErrorForm
              patientUuid={patientUuid}
              visit={shown.visit}
              settings={settings}
              correction={open.correction}
              onClose={close}
              onSaved={saved}
            />
          )}
        </>
      )}
    </div>
  );
}
