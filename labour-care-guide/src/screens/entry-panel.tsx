// "Record observations": the entry form, in the patient chart's side panel (O3's workspace; the
// framework's public `Workspace2` and `launchWorkspace2`). The panel stays open on every page of
// the woman's chart. The time of observation follows the clock until the first value is typed (P6).
// Only what is filled in is saved, and nothing is saved until "Save". A value that meets the
// Guide's alert is marked as it is typed. A failed save leaves the panel as it was. O3 asks before
// a touched form is thrown away, because the form reports that it has unsaved changes.
import React, { useEffect, useRef, useState } from 'react';
import { useConfig, Workspace2 } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { ALERT_TABLE, GUIDE_INSTRUCTION } from '../clinical/alert-table.ts';
import { outsideDictionary, type DictionaryLimits } from '../clinical/answers.ts';
import { isAlert, lineFor } from '../clinical/alerts.ts';
import { readNumber, refuseTime } from '../clinical/entry.ts';
import {
  activeVisit,
  readLimits,
  readState,
  saveObservations,
  type ActiveVisit,
  type LabourRecord,
} from '../data/labour-record.ts';
import type { Settings } from '../settings.ts';
import { ROW_NAMES, SECTION_NAMES, UNITS } from './rows.ts';
import { styles } from './styles.ts';
import { fromField, toField } from './times.ts';

/** The workspace's name in routes.json (its window is "labour-care-entry", in the chart's group). */
export const ENTRY_WORKSPACE = 'labour-care-entry-workspace';
/** Told to the page after a save, so a Labour care page that is open reads the record again. */
export const SAVED_EVENT = 'labour-care:saved';

/** How often an untouched form's time of observation looks at the clock. */
const CLOCK_MS = 5000;

interface WorkspaceProps {
  workspaceProps: { patientUuid: string } | null;
  closeWorkspace: (options?: { closeWindow?: boolean; discardUnsavedChanges?: boolean }) => Promise<boolean>;
}

/** What the form needs of the record: the visit, and the record as it stood when last read. */
interface Context {
  visit: ActiveVisit;
  record: LabourRecord;
  /** What the site's dictionary accepts for each number row, read when the form opened (D3). */
  limits: Record<string, DictionaryLimits>;
}

const hasEnded = (record: LabourRecord | undefined) =>
  record === undefined || record.endings.some((e) => !e.voided);

/**
 * P10: the module's other forms open in its own panel at the right of the window. While this form
 * is in O3's side panel they are drawn to the left of it, not over it: the distance from the
 * window's right edge to this form's left edge is put in `--lcg-side-panel-width` for them.
 */
function useBesideSidePanel(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = root.current;
    if (element === null) return undefined;
    const measure = () => {
      const left = element.getBoundingClientRect().left;
      const width = Math.max(0, Math.round(document.documentElement.clientWidth - left));
      document.documentElement.style.setProperty('--lcg-side-panel-width', `${String(width)}px`);
    };
    measure();
    const timer = setInterval(measure, 500);
    window.addEventListener('resize', measure);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', measure);
      document.documentElement.style.removeProperty('--lcg-side-panel-width');
    };
  }, [root]);
}

/** The workspace O3 draws: reads the woman's record itself, since any page of the chart may be showing. */
export function EntryWorkspace({ workspaceProps, closeWorkspace }: WorkspaceProps) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const [context, setContext] = useState<Context | 'loading' | 'ended' | 'failed'>('loading');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const visit = await activeVisit(patientUuid);
        const state = visit === undefined ? undefined : await readState(patientUuid, visit.uuid, settings);
        if (!current) return;
        if (visit === undefined || state?.record === undefined) {
          setContext('ended');
          return;
        }
        // Read each time the form opens, so a limit a site changed is followed without a new build.
        const limits = await readLimits(settings);
        if (current) setContext({ visit, record: state.record, limits });
      } catch {
        if (current) setContext('failed');
      }
    })();
    return () => {
      current = false;
    };
  }, [patientUuid, settings]);

  return (
    <Workspace2 title={t('recordObservations', 'Record observations')} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      {context === 'loading' && <p className="lcg-quiet" style={{ padding: '1rem' }}>{t('loading', 'Reading the labour care record')}</p>}
      {context === 'failed' && (
        <p className="lcg-red" style={{ padding: '1rem' }}>
          {t('readFailed', 'The labour care record could not be read. Nothing is shown.')}
        </p>
      )}
      {context === 'ended' && (
        <p className="lcg-red" style={{ padding: '1rem' }} data-labour-care-save-ended="">
          {t('recordHasEnded', 'This record has ended. Nothing can be added to it.')}
        </p>
      )}
      {typeof context === 'object' && (
        <EntryForm
          patientUuid={patientUuid}
          visit={context.visit}
          record={context.record}
          limits={context.limits}
          settings={settings}
          onTouched={setTouched}
          close={closeWorkspace}
        />
      )}
    </Workspace2>
  );
}

function EntryForm({
  patientUuid,
  visit,
  record,
  limits,
  settings,
  onTouched,
  close,
}: {
  patientUuid: string;
  visit: ActiveVisit;
  record: LabourRecord;
  limits: Record<string, DictionaryLimits>;
  settings: Settings;
  onTouched: (touched: boolean) => void;
  close: WorkspaceProps['closeWorkspace'];
}) {
  const { t } = useTranslation();
  const activeLabourDiagnosedAt = record.start.activeLabourDiagnosedAt;
  const secondStage = record.pushingBeganAt !== undefined && Date.now() >= record.pushingBeganAt;
  const lines = ALERT_TABLE.filter((line) => !(secondStage && line.key === 'cervix'));
  // P6: until she starts (types a value, or sets the time by hand) the time is now, and follows
  // the clock. Then it stays at that minute.
  const [fixedAt, setFixedAt] = useState<string | undefined>();
  const [tick, setTick] = useState(0);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [ended, setEnded] = useState(false);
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
  void tick; // the re-draw is what reads the clock again
  const touched = fixedAt !== undefined;
  useEffect(() => {
    onTouched(touched);
  }, [touched, onTouched]);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refused, setRefused] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useBesideSidePanel(root);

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
  const read = (
    key: string,
  ): ReturnType<typeof readNumber> | { value: string } => {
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
  /** D3: a number inside the module's own limits that the site's dictionary would refuse. */
  const dictionaryProblem = (key: string): (DictionaryLimits & { typed: number }) | undefined => {
    if (problem(key) !== undefined) return undefined;
    const result = read(key);
    const bounds = limits[key];
    if (!('value' in result) || typeof result.value !== 'number' || bounds === undefined) return undefined;
    return outsideDictionary(result.value, bounds) ? { ...bounds, typed: result.value } : undefined;
  };
  const dictionaryWords = (found: DictionaryLimits & { typed: number }) =>
    found.low !== undefined && found.high !== undefined
      ? t(
          'dictionaryRange',
          "This site's dictionary accepts {{low}} to {{high}} for this row. {{typed}} cannot be saved here.",
          { ...found },
        )
      : found.high !== undefined
        ? t(
            'dictionaryUpTo',
            "This site's dictionary accepts up to {{high}} for this row. {{typed}} cannot be saved here.",
            { ...found },
          )
        : t(
            'dictionaryFrom',
            "This site's dictionary accepts {{low}} or more for this row. {{typed}} cannot be saved here.",
            { ...found },
          );
  const alerting = lines.filter((line) => {
    const result = read(line.key);
    return 'value' in result && isAlert(line.key, result.value);
  });
  const anyRefused =
    timeProblem !== undefined ||
    lines.some((line) => problem(line.key) !== undefined || dictionaryProblem(line.key) !== undefined);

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
      // P9: the record may have been ended since the form was opened. Read it again first.
      const now = await activeVisit(patientUuid);
      const state = now === undefined ? undefined : await readState(patientUuid, now.uuid, settings);
      if (now === undefined || hasEnded(state?.record)) {
        setEnded(true);
        setSaving(false);
        return;
      }
      // The woman is the one the form was opened for, never the one the address names now.
      await saveObservations(patientUuid, visit, settings, at, values);
      window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { patientUuid } }));
      // Saved: the panel closes without a warning.
      await close({ discardUnsavedChanges: true });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  let section: string | undefined;
  return (
    <div data-labour-care-panel="" ref={root} style={{ padding: '1rem' }}>
      <div className="lcg-field">
        <label htmlFor="lcg-observed-at">{t('timeOfObservation', 'Time of observation')}</label>
        <input
          id="lcg-observed-at"
          type="datetime-local"
          data-labour-care-field="observedAt"
          value={observedAt}
          onChange={(e) => {
            setFixedAt(e.target.value);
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
        const outside = dictionaryProblem(line.key);
        const unit = UNITS[line.key];
        const options =
          line.rule.kind === 'coded' || line.rule.kind === 'never' ? line.rule.values : undefined;
        const set = (value: string) => {
          setTyped({ ...typed, [line.key]: value });
          // The first value typed stops the time at that minute; a time set by hand is kept.
          setFixedAt((was) => was ?? toField(Date.now()));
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
                      {(line.key === 'urineProtein' || line.key === 'urineAcetone') &&
                      (code === '+++' || code === '++++')
                        ? `${code} (${t('plusPlusPlusAndOver', "the Guide's “+++ and over”")})`
                        : code}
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
              {outside !== undefined && (
                <div
                  className="lcg-red"
                  data-labour-care-field-error={line.key}
                  data-reason="dictionary"
                  {...(outside.low === undefined ? {} : { 'data-low': String(outside.low) })}
                  {...(outside.high === undefined ? {} : { 'data-high': String(outside.high) })}
                >
                  {dictionaryWords(outside)}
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
      {ended && (
        <p className="lcg-red" data-labour-care-save-ended="">
          {t('recordHasEnded', 'This record has ended. Nothing can be added to it.')}
        </p>
      )}
      <div className="lcg-workspace-buttons">
        <button
          type="button"
          className="cds--btn cds--btn--secondary"
          data-labour-care-cancel=""
          onClick={() => void close()}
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
    </div>
  );
}
