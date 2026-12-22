// "Record observations": the entry form, in the patient chart's side panel (O3's workspace; the
// framework's public `Workspace2` and `launchWorkspace2`). The form stays open on every page of the
// patient's chart (P2). The time of observation follows the clock until the first value is typed
// (P6). Only what is filled in is saved, and nothing is saved until "Save". A value outside its
// row's range is marked as it is typed, never refused (spec: Out of range); a value the site's
// dictionary or the module's limits refuse is refused as it is typed, with the reason (D3). A
// failed save leaves the form as it was (P8); a chart closed meanwhile saves nothing (P9).
import React, { useEffect, useRef, useState } from 'react';
import { useConfig, Workspace2 } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { closedReason } from '../clinical/admission.ts';
import { CODED_ROWS } from '../clinical/answers.ts';
import { readNumber, refuseTime, type DictionaryLimits, type Reading } from '../clinical/entry.ts';
import {
  CONSCIOUSNESS_CODES,
  SUPPORT_CODES,
  SUPPORT_NAMES,
  lineOf,
  outOfRange,
} from '../clinical/rows-table.ts';
import { meanArterialPressure } from '../clinical/worked-out.ts';
import {
  activeVisit,
  dictionaryLimits,
  readChart,
  saveEntry,
  type ActiveVisit,
  type ChartData,
} from '../data/critical-care.ts';
import type { Settings } from '../settings.ts';
import { rowLabel } from './rows.ts';
import { styles } from './styles.ts';
import { fromField, toField } from './times.ts';

/** The workspace's name in routes.json (its window is "critical-care-chart-entry", in the chart's group). */
export const ENTRY_WORKSPACE = 'critical-care-chart-entry-workspace';
/** Told to the page after a save, so a chart that is open reads again. */
export const SAVED_EVENT = 'critical-care-chart:saved';

/** How often an untouched form's time of observation looks at the clock. */
const CLOCK_MS = 5000;

interface WorkspaceProps {
  workspaceProps: { patientUuid: string } | null;
  closeWorkspace: (options?: { closeWindow?: boolean; discardUnsavedChanges?: boolean }) => Promise<boolean>;
}

interface Context {
  visit: ActiveVisit;
  chart: ChartData;
  limits: Record<string, DictionaryLimits>;
}

/** The workspace O3 draws: reads the chart itself, since any page of the chart may be showing. */
export function EntryWorkspace({ workspaceProps, closeWorkspace }: WorkspaceProps) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const [context, setContext] = useState<Context | 'loading' | 'closed' | 'failed'>('loading');
  const [touched, setTouched] = useState(false);
  // The chart is read once, when the form opens. A later change (a discharge, say) must not take the
  // form away from under what was typed (P9): it is found out on "Save".
  const settingsNow = useRef(settings);
  settingsNow.current = settings;

  useEffect(() => {
    const settings = settingsNow.current;
    let current = true;
    void (async () => {
      try {
        const visit = await activeVisit(patientUuid);
        if (visit === undefined) {
          if (current) setContext('closed');
          return;
        }
        const [chart, limits] = await Promise.all([readChart(visit.uuid, settings), dictionaryLimits(settings)]);
        if (!current) return;
        if (chart.startAt === undefined || closedReason(chart.admission, chart.visitStoppedAt !== undefined) !== undefined) {
          setContext('closed');
        } else setContext({ visit, chart, limits });
      } catch {
        if (current) setContext('failed');
      }
    })();
    return () => {
      current = false;
    };
  }, [patientUuid]);

  return (
    <Workspace2 title={t('recordObservations', 'Record observations')} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      {context === 'loading' && (
        <p className="cc-quiet" style={{ padding: '1rem' }}>
          {t('loading', 'Reading the critical care chart')}
        </p>
      )}
      {context === 'failed' && (
        <p className="cc-red" style={{ padding: '1rem' }}>
          {t('readFailed', 'The critical care chart could not be read. Nothing is shown.')}
        </p>
      )}
      {context === 'closed' && (
        <p className="cc-red" style={{ padding: '1rem' }} data-critical-care-save-closed="">
          {t('chartClosed', 'This chart is closed for adding. Nothing can be recorded in it.')}
        </p>
      )}
      {typeof context === 'object' && (
        <EntryForm
          patientUuid={patientUuid}
          visit={context.visit}
          startAt={context.chart.startAt ?? 0}
          limits={context.limits}
          settings={settings}
          onTouched={setTouched}
          close={closeWorkspace}
        />
      )}
    </Workspace2>
  );
}

const FIELD_GROUPS: { heading: [string, string]; keys: string[] }[] = [
  { heading: ['groupCirculation', 'Circulation'], keys: ['heartRate', 'systolicBp', 'diastolicBp'] },
  { heading: ['groupBreathing', 'Breathing'], keys: ['respiratoryRate', 'spo2', 'respiratorySupport', 'fio2', 'oxygenFlow', 'peep'] },
  { heading: ['groupNeuro', 'Neurological and temperature'], keys: ['consciousness', 'temperature'] },
  { heading: ['groupFluidsSince', 'Fluids since the last entry (mL)'], keys: ['fluidInIntravenous', 'fluidInOther', 'urineOutput', 'fluidOutOther'] },
];

function EntryForm({
  patientUuid,
  visit,
  startAt,
  limits,
  settings,
  onTouched,
  close,
}: {
  patientUuid: string;
  visit: ActiveVisit;
  startAt: number;
  limits: Record<string, DictionaryLimits>;
  settings: Settings;
  onTouched: (touched: boolean) => void;
  close: WorkspaceProps['closeWorkspace'];
}) {
  const { t } = useTranslation();
  // P6: until the first value is typed (or the time is set by hand) the time is now, and follows the clock.
  const [fixedAt, setFixedAt] = useState<string | undefined>();
  const [, setTick] = useState(0);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [closed, setClosed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refused, setRefused] = useState(false);
  const observedAt = fixedAt ?? toField(Date.now());
  useEffect(() => {
    if (fixedAt !== undefined) return undefined;
    const timer = setInterval(() => {
      setTick((n) => n + 1);
    }, CLOCK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [fixedAt]);
  const touched = fixedAt !== undefined;
  useEffect(() => {
    onTouched(touched);
  }, [touched, onTouched]);

  const at = fromField(observedAt);
  const timeRefusal = refuseTime(at, Date.now(), startAt);
  const timeProblem =
    timeRefusal === 'missing'
      ? t('needObservedAt', 'Give the time of observation.')
      : timeRefusal === 'inTheFuture'
        ? t('observedInFuture', 'The time of observation cannot be in the future.')
        : timeRefusal === 'beforeStart'
          ? t('observedBeforeStart', "The time of observation cannot be before the chart's start.")
          : undefined;

  const isCoded = (key: string) => CODED_ROWS.some((row) => row.key === key);
  /** The value of a field: a number, a code, nothing (left empty) or a refusal. */
  const read = (key: string): Reading | { value: string } => {
    const text = typed[key] ?? '';
    if (isCoded(key)) return text === '' ? ({ empty: true } as const) : ({ value: text } as const);
    return readNumber(key, text, limits[key]);
  };
  const problem = (key: string): { text: string; low?: number; high?: number } | undefined => {
    const result = read(key);
    if (!('refused' in result)) return undefined;
    const dict = limits[key] ?? {};
    const low = dict.lowAbsolute ?? undefined;
    const high = dict.hiAbsolute ?? undefined;
    if (result.refused === 'notANumber') return { text: t('notANumber', 'This is not a number.') };
    if (result.dictionary) {
      const kind = result.whole ? t('wholeNumbers', 'whole numbers') : t('numbers', 'numbers');
      const range =
        low !== undefined && high !== undefined
          ? ` ${t('fromTo', '{{low}} to {{high}}', { low, high })}`
          : '';
      return {
        text: t(
          'dictionaryRefuses',
          "This site's dictionary accepts {{kind}}{{range}}. {{typed}} cannot be saved here.",
          { kind, range, typed: typed[key] ?? '', interpolation: { escapeValue: false } },
        ),
        ...(low === undefined ? {} : { low }),
        ...(high === undefined ? {} : { high }),
      };
    }
    return result.refused === 'outOfRange'
      ? { text: t('outOfLimits', 'This cannot be a measurement: it must be from {{min}} to {{max}}.', { min: result.min, max: result.max }) }
      : { text: result.whole ? t('notWholeNumber', 'This is not a whole number.') : t('oneDecimal', 'Use one decimal place at most.') };
  };
  const marked = (key: string): boolean => {
    const result = read(key);
    return 'value' in result && outOfRange(key, result.value);
  };
  const keys = FIELD_GROUPS.flatMap((g) => g.keys);
  const anyRefused = timeProblem !== undefined || keys.some((key) => problem(key) !== undefined);

  const sys = read('systolicBp');
  const dia = read('diastolicBp');
  const map =
    'value' in sys && 'value' in dia && typeof sys.value === 'number' && typeof dia.value === 'number'
      ? meanArterialPressure(sys.value, dia.value)
      : undefined;

  async function save() {
    if (anyRefused || at === undefined) {
      setRefused(true);
      return;
    }
    const values: Record<string, number | string> = {};
    for (const key of keys) {
      const result = read(key);
      if ('value' in result) values[key] = result.value;
    }
    setSaving(true);
    setFailed(false);
    try {
      // P9: the chart may have been closed since the form was opened. Read it again first.
      const now = await activeVisit(patientUuid);
      const chart = now === undefined ? undefined : await readChart(now.uuid, settings);
      if (now === undefined || chart === undefined || closedReason(chart.admission, chart.visitStoppedAt !== undefined) !== undefined) {
        setClosed(true);
        setSaving(false);
        return;
      }
      await saveEntry(patientUuid, visit, settings, at, values);
      window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { patientUuid } }));
      // Saved: the panel closes without a warning.
      await close({ discardUnsavedChanges: true });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  const set = (key: string, value: string) => {
    setTyped({ ...typed, [key]: value });
    // The first value typed stops the time at that minute; a time set by hand is kept.
    setFixedAt((was) => was ?? toField(Date.now()));
    setRefused(false);
  };

  const rangeText = (key: string) =>
    t('outOfRangePrinted', 'Out of range: {{range}}', { range: lineOf(key)?.printed ?? '', interpolation: { escapeValue: false } });

  const numberField = (key: string) => {
    const wrong = problem(key);
    const out = marked(key);
    return (
      <div className="cc-field" key={key}>
        <label htmlFor={`cc-${key}`}>{t(`field_${key}`, rowLabel(key))}</label>
        <input
          id={`cc-${key}`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          data-critical-care-field={key}
          data-out-of-range={out ? 'true' : 'false'}
          data-refused={wrong === undefined ? 'false' : 'true'}
          value={typed[key] ?? ''}
          onChange={(e) => {
            set(key, e.target.value);
          }}
        />
        {out && (
          <div className="cc-red" data-critical-care-field-range={key}>
            {rangeText(key)}
          </div>
        )}
        {wrong !== undefined && (
          <div
            className="cc-red"
            data-critical-care-field-error={key}
            {...(wrong.text.includes('dictionary') ? { 'data-reason': 'dictionary' } : {})}
            {...(wrong.low === undefined ? {} : { 'data-low': String(wrong.low) })}
            {...(wrong.high === undefined ? {} : { 'data-high': String(wrong.high) })}
          >
            {wrong.text}
          </div>
        )}
      </div>
    );
  };

  return (
    <div data-critical-care-panel="" className="cc-panel-body" style={{ padding: '1rem' }}>
      <div className="cc-field">
        <label htmlFor="cc-observed-at">{t('timeOfObservation', 'Time of observation')}</label>
        <input
          id="cc-observed-at"
          type="datetime-local"
          data-critical-care-field="observedAt"
          value={observedAt}
          onChange={(e) => {
            setFixedAt(e.target.value);
            setRefused(false);
          }}
        />
        <p className="cc-quiet">{t('observedHint', 'Set when the first value was typed. It can be changed.')}</p>
        {timeProblem !== undefined && (
          <div className="cc-red" data-critical-care-field-error="observedAt">
            {timeProblem}
          </div>
        )}
      </div>
      <p className="cc-quiet">{t('fillOnlyObserved', 'Fill in only what was observed. Empty fields are not saved.')}</p>
      {FIELD_GROUPS.map((group) => (
        <React.Fragment key={group.heading[0]}>
          <h4>{t(group.heading[0], group.heading[1])}</h4>
          {group.keys.map((key) => {
            if (key === 'respiratorySupport') {
              return (
                <div className="cc-field" key={key}>
                  <label htmlFor="cc-respiratorySupport">{t('field_respiratorySupport', 'Respiratory support')}</label>
                  <select
                    id="cc-respiratorySupport"
                    data-critical-care-field="respiratorySupport"
                    data-out-of-range="false"
                    value={typed[key] ?? ''}
                    onChange={(e) => {
                      set(key, e.target.value);
                    }}
                  >
                    <option value="">—</option>
                    {SUPPORT_CODES.map((code) => (
                      <option key={code} value={code}>
                        {t(`support_${code}`, SUPPORT_NAMES[code] ?? code)}
                      </option>
                    ))}
                  </select>
                </div>
              );
            }
            if (key === 'consciousness') {
              const out = marked(key);
              return (
                <div className="cc-field" key={key}>
                  <fieldset>
                    <legend>{t('field_consciousness', 'Level of consciousness')}</legend>
                    {CONSCIOUSNESS_CODES.map((code) => (
                      <label className="cc-choice" key={code}>
                        <input
                          type="radio"
                          name="cc-consciousness"
                          value={code}
                          data-critical-care-field="consciousness"
                          data-out-of-range={out ? 'true' : 'false'}
                          checked={typed[key] === code}
                          onChange={() => {
                            set(key, code);
                          }}
                          onClick={() => {
                            // Pressing the chosen one again leaves the row empty.
                            if (typed[key] === code) set(key, '');
                          }}
                        />
                        {code}
                      </label>
                    ))}
                  </fieldset>
                  {out && (
                    <div className="cc-red" data-critical-care-field-range={key}>
                      {rangeText(key)}
                    </div>
                  )}
                </div>
              );
            }
            return (
              <React.Fragment key={key}>
                {numberField(key)}
                {key === 'diastolicBp' && map !== undefined && (
                  <p className="cc-map" data-critical-care-map="" data-value={String(map)}>
                    {t('mapTyped', 'MAP {{map}} mmHg (worked out, not saved)', { map })}
                  </p>
                )}
              </React.Fragment>
            );
          })}
        </React.Fragment>
      ))}
      {refused && anyRefused && (
        <p className="cc-red" data-critical-care-save-refused="">
          {t('notSavedRefused', 'Not saved. Correct what is marked above.')}
        </p>
      )}
      {failed && (
        <p className="cc-red" data-critical-care-save-failed="">
          {t('notSaved', 'The entry was not saved. Nothing here is lost: try Save again.')}
        </p>
      )}
      {closed && (
        <p className="cc-red" data-critical-care-save-closed="">
          {t('chartClosed', 'This chart is closed for adding. Nothing can be recorded in it.')}
        </p>
      )}
      <div className="cc-workspace-buttons">
        <button
          type="button"
          className="cds--btn cds--btn--secondary"
          data-critical-care-cancel=""
          onClick={() => void close()}
        >
          {t('cancel', 'Cancel')}
        </button>
        <button
          type="button"
          className="cds--btn cds--btn--primary"
          data-critical-care-save=""
          disabled={saving}
          onClick={() => void save()}
        >
          {t('save', 'Save')}
        </button>
      </div>
    </div>
  );
}
