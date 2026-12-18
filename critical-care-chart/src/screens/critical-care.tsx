// The critical care chart in the patient chart's main area. The chart hands it the patient.
// This file decides which of the page's states is shown; it works out nothing clinical and never
// calls the backend: reading and saving are the data folder's.
//
// The page follows the visit: it asks every few seconds whether the patient has an active visit,
// and reads the chart again every ten seconds, so a discharge or a new admission is noticed.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { launchWorkspace2, useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { closedReason } from '../clinical/admission.ts';
import type { DictionaryLimits } from '../clinical/entry.ts';
import { columnOf, fluidDayOf, localMinute, shiftDay } from '../clinical/time.ts';
import {
  activeVisit,
  dictionaryLimits,
  latestWeight,
  readChart,
  type ActiveVisit,
  type ChartData,
  type Weight,
} from '../data/critical-care.ts';
import { missingSettings, type Settings } from '../settings.ts';
import { ENTRY_WORKSPACE, SAVED_EVENT } from './entry-panel.tsx';
import { Grid } from './grid.tsx';
import { StartForm } from './start-form.tsx';
import { styles } from './styles.ts';
import { clock, dayAndClock, shortDay } from './times.ts';

interface Props {
  patientUuid: string;
}

type Shown =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'no-visit' }
  | { state: 'ready'; visit: ActiveVisit | undefined; chart: ChartData; weight: Weight | undefined };

const VISIT_CHECK_MS = 3000;
const READ_MS = 10000;

/** The time now, read again twice a minute, so the grid and the "now" keep up. */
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

export function CriticalCare({ patientUuid }: Props) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const missing = missingSettings(settings);
  const settingsReady = missing.length === 0;
  const now = useNow();
  const [shown, setShown] = useState<Shown>({ state: 'loading' });
  const [starting, setStarting] = useState(false);
  const [dayStart, setDayStart] = useState<string | undefined>();
  const [weightLimits, setWeightLimits] = useState<DictionaryLimits | undefined>();
  const latest = useRef<Shown>(shown);
  latest.current = shown;
  const scroller = useRef<HTMLDivElement>(null);

  /** Reads the visit and its chart. What is shown is only what the backend confirmed. */
  const read = useCallback(async () => {
    try {
      let visit = await activeVisit(patientUuid);
      const known = latest.current.state === 'ready' ? latest.current.chart.visitUuid : undefined;
      const visitUuid = visit?.uuid ?? known;
      if (visitUuid === undefined) {
        setShown({ state: 'no-visit' });
        return;
      }
      const [chart, weight] = await Promise.all([readChart(visitUuid, settings), latestWeight(patientUuid, settings)]);
      if (visit === undefined && chart.startAt === undefined) {
        setShown({ state: 'no-visit' });
        return;
      }
      if (chart.visitStoppedAt !== undefined) visit = undefined;
      setShown({ state: 'ready', visit, chart, weight });
    } catch {
      // A reading that fails leaves what is on the page; a first reading that fails says so.
      if (latest.current.state === 'loading') setShown({ state: 'failed' });
    }
  }, [patientUuid, settings]);

  useEffect(() => {
    if (settingsReady) void read();
  }, [settingsReady, read]);

  useEffect(() => {
    if (!settingsReady) return undefined;
    void dictionaryLimits(settings).then((all) => {
      setWeightLimits(all.weight);
    });
    return undefined;
  }, [settingsReady, settings]);

  // A save made in the side panel, on whichever page of the chart: read the chart again.
  useEffect(() => {
    if (!settingsReady) return undefined;
    const onSaved = (event: Event) => {
      const who = (event as CustomEvent<{ patientUuid?: string }>).detail?.patientUuid;
      if (who === patientUuid) void read();
    };
    window.addEventListener(SAVED_EVENT, onSaved);
    return () => {
      window.removeEventListener(SAVED_EVENT, onSaved);
    };
  }, [settingsReady, patientUuid, read]);

  // The page follows the visit.
  useEffect(() => {
    if (!settingsReady) return undefined;
    const visitTimer = setInterval(() => {
      void (async () => {
        try {
          const current = latest.current;
          if (current.state === 'loading' || current.state === 'failed') return;
          const visit = await activeVisit(patientUuid);
          const known = current.state === 'ready' ? current.visit?.uuid : undefined;
          if (visit?.uuid !== known) await read();
        } catch {
          // The next check tries again.
        }
      })();
    }, VISIT_CHECK_MS);
    const readTimer = setInterval(() => {
      void read();
    }, READ_MS);
    return () => {
      clearInterval(visitTimer);
      clearInterval(readTimer);
    };
  }, [settingsReady, patientUuid, read]);

  const ready = shown.state === 'ready' ? shown : undefined;
  const chart = ready?.chart;
  const hasChart = chart?.startAt !== undefined;
  const closed = chart === undefined ? undefined : closedReason(chart.admission, chart.visitStoppedAt !== undefined || ready?.visit === undefined);
  const state = !settingsReady
    ? 'settings-missing'
    : ready === undefined
      ? shown.state
      : hasChart
        ? 'chart'
        : !chart?.admission.admitted
          ? 'not-admitted'
          : starting
            ? 'starting'
            : 'not-started';

  // Which fluid day is on show: the one holding now, until the user moves.
  const today = fluidDayOf(now, settings.fluidDayStartsAt || '07:00');
  const shownDay = dayStart ?? today;
  const startDayOfChart = chart === undefined ? undefined : fluidDayOf(chart.visitStartedAt, settings.fluidDayStartsAt || '07:00');

  // The page opens at the current hour.
  const wasChart = useRef(false);
  useEffect(() => {
    if (state !== 'chart') {
      wasChart.current = false;
      return;
    }
    if (wasChart.current) return;
    wasChart.current = true;
    const box = scroller.current?.querySelector<HTMLElement>('[data-critical-care-scroll]');
    const column = scroller.current?.querySelector<HTMLElement>(`[data-critical-care-column="${columnOf(Date.now())}"]`);
    // Only as far as the current hour needs to come into view, so the earlier hours stay in sight.
    if (box && column) box.scrollLeft = Math.max(0, column.offsetLeft + column.offsetWidth + 24 - box.clientWidth);
  }, [state]);

  return (
    <div className="cc" data-critical-care="" data-state={state} ref={scroller}>
      <style>{styles}</style>
      <h2>{t('criticalCareChart', 'Critical care chart')}</h2>

      {state === 'settings-missing' && (
        <div className="cc-box" data-critical-care-settings-missing="">
          <p>
            {t('settingsMissing', 'This site has not finished setting up the critical care chart. These settings have no value:')}
          </p>
          <ul>
            {missing.map((name) => (
              <li key={name} data-critical-care-missing-setting={name}>
                <code>{name}</code>
              </li>
            ))}
          </ul>
          <p className="cc-quiet">
            {t('settingsMissingAsk', "Nothing can be recorded until they are set. Ask whoever looks after this site's settings.")}
          </p>
        </div>
      )}

      {state === 'loading' && <p>{t('loading', 'Reading the critical care chart')}</p>}

      {state === 'failed' && (
        <p className="cc-red">{t('readFailed', 'The critical care chart could not be read. Nothing is shown.')}</p>
      )}

      {state === 'no-visit' && (
        <p>
          {t('noVisit', 'This patient has no active visit. A visit is needed before a critical care chart can be started.')}
        </p>
      )}

      {state === 'not-admitted' && (
        <p>
          {t(
            'notAdmitted',
            'The critical care chart is for an admitted patient. This visit has no admission. Admit the patient from the ward to begin.',
          )}
        </p>
      )}

      {state === 'not-started' && (
        <div className="cc-box">
          <p data-critical-care-none="">{t('noChart', 'No critical care chart for this visit. Start one when hourly observations begin.')}</p>
          <button
            type="button"
            className="cds--btn cds--btn--primary"
            data-critical-care-start=""
            onClick={() => {
              setStarting(true);
            }}
          >
            {t('startCriticalCare', 'Start critical care chart')}
          </button>
        </div>
      )}

      {state === 'starting' && ready?.visit !== undefined && chart?.admission.admittedAt !== undefined && (
        <StartForm
          patientUuid={patientUuid}
          visit={ready.visit}
          settings={settings}
          admittedAt={chart.admission.admittedAt}
          weight={ready.weight}
          weightLimits={weightLimits}
          now={now}
          onCancel={() => {
            setStarting(false);
          }}
          onSaved={async () => {
            await read();
            setStarting(false);
          }}
        />
      )}

      {state === 'chart' && ready !== undefined && chart?.startAt !== undefined && (
        <>
          {closed === undefined ? null : (
            <div className="cc-closed" data-critical-care-closed="" data-reason={closed}>
              {closed === 'discharged' && chart.admission.dischargedAt !== undefined
                ? t(
                    'closedDischarged',
                    'The patient was discharged at {{time}}. The chart can be read; nothing more can be recorded in it.',
                    { time: dayAndClock(chart.admission.dischargedAt) },
                  )
                : t(
                    'closedVisitEnded',
                    'This visit has ended. The chart can be read; nothing more can be recorded in it.',
                  )}
            </div>
          )}
          <dl className="cc-box cc-header">
            <div data-critical-care-header-item="startAt" data-value={localMinute(chart.startAt)}>
              <dt>{t('chartStarted', 'Chart started')}</dt>
              <dd>{dayAndClock(chart.startAt)}</dd>
            </div>
            <div
              data-critical-care-header-item="admittedAt"
              data-value={chart.admission.admittedAt === undefined ? '' : localMinute(chart.admission.admittedAt)}
            >
              <dt>{t('admitted', 'Admitted')}</dt>
              <dd>{chart.admission.admittedAt === undefined ? '' : dayAndClock(chart.admission.admittedAt)}</dd>
            </div>
            <div data-critical-care-header-item="weight" data-value={ready.weight === undefined ? '' : String(ready.weight.kg)}>
              <dt>{t('weight', 'Weight')}</dt>
              <dd>
                {ready.weight === undefined
                  ? t('noWeightShort', 'none on record')
                  : `${String(ready.weight.kg)} kg (${shortDay(ready.weight.time)}, ${clock(ready.weight.time)})`}
              </dd>
            </div>
            <div
              data-critical-care-header-item="lastEntry"
              data-value={chart.lastEntry === undefined ? '' : localMinute(chart.lastEntry.savedAt)}
              data-recorder={chart.lastEntry?.recorder ?? ''}
            >
              <dt>{t('lastEntry', 'Last entry')}</dt>
              <dd>
                {chart.lastEntry === undefined
                  ? t('noEntryYet', 'none yet')
                  : `${clock(chart.lastEntry.savedAt)}, ${chart.lastEntry.recorder}`}
              </dd>
            </div>
            <div data-critical-care-header-item="now" data-value={localMinute(now)}>
              <dt>{t('now', 'Now')}</dt>
              <dd>{clock(now)}</dd>
            </div>
          </dl>

          <div className="cc-bar">
            {closed === undefined && (
              <button
                type="button"
                className="cds--btn cds--btn--primary"
                data-critical-care-record=""
                onClick={() => {
                  // O3's side panel. Pressed again with the form open, it changes nothing.
                  void launchWorkspace2(ENTRY_WORKSPACE, { patientUuid });
                }}
              >
                {t('recordObservations', 'Record observations')}
              </button>
            )}
            <span className="cc-spacer" />
            <button
              type="button"
              className="cds--btn cds--btn--ghost"
              data-critical-care-day-earlier=""
              disabled={startDayOfChart !== undefined && shownDay <= startDayOfChart}
              onClick={() => {
                setDayStart(shiftDay(shownDay, -1));
              }}
            >
              ◀ {t('earlierDay', 'Earlier day')}
            </button>
            <span className="cc-day" data-critical-care-day="" data-start={shownDay}>
              {t('fluidDay', 'Fluid day: {{from}} – {{to}}', {
                from: `${shortDay(new Date(shownDay).getTime())} ${shownDay.slice(11)}`,
                to: `${shortDay(new Date(shiftDay(shownDay, 1)).getTime() - 60000)} ${clock(new Date(shiftDay(shownDay, 1)).getTime() - 60000)}`,
              })}
            </span>
            <button
              type="button"
              className="cds--btn cds--btn--ghost"
              data-critical-care-day-later=""
              disabled={shownDay >= today}
              onClick={() => {
                setDayStart(shiftDay(shownDay, 1));
              }}
            >
              {t('laterDay', 'Later day')} ▶
            </button>
          </div>

          <Grid
            observations={chart.observations}
            dayStart={shownDay}
            weightKg={ready.weight?.kg}
            startAt={chart.startAt}
            now={now}
            fluidDayStartsAt={settings.fluidDayStartsAt || '07:00'}
          />
          {chart.observations.some((o) => o.notARowValue) && (
            <p className="cc-notchecked" data-critical-care-not-checked="">
              {t(
                'notChecked',
                "A value shown in dashed purple is saved under a row's concept with an answer that is none of the row's values. It was not checked against the row's range.",
              )}
            </p>
          )}
          <p className="cc-note">
            {t(
              'gridNote',
              'NIV non-invasive ventilation · HFNC high-flow nasal cannula · NC nasal cannula. Columns are clock hours; the day scrolls on to the hour before it starts again. Urine per kg is shown rounded down to two decimals. MAP, urine per kg and the fluid lines are worked out and never saved.',
            )}
          </p>
        </>
      )}
    </div>
  );
}
