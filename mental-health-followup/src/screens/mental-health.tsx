// The Mental health page in the patient chart's main area. This file decides which state is shown;
// the rules are the pure functions of src/clinical/ and every read is the data folder's.
import React, { useCallback, useEffect, useState } from 'react';
import { launchWorkspace2, useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { cgiWords } from '../clinical/cgi.ts';
import { mentalHealthEpisodes } from '../clinical/episodes.ts';
import { changeSinceBaseline, itemNinePositive, PHQ9_BANDS, phq9Band, type Band } from '../clinical/phq9.ts';
import { suicideRiskNotice, type Evidence } from '../clinical/risk.ts';
import { readChoices, readEncounters, type Choice, type MhRow } from '../data/mental-health.ts';
import { missingSettings, type Settings } from '../settings.ts';
import { CLOSE_WORKSPACE, SAVED_EVENT, SESSION_WORKSPACE, shortDay, shortMoment, signed, todayOnTheCalendar } from './format.ts';
import { styles } from './styles.ts';

type Shown =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'ready'; rows: MhRow[]; reasons: Choice[] };

export function MentalHealth({ patientUuid }: { patientUuid: string }) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const missing = missingSettings(settings);
  const settingsReady = missing.length === 0;
  const [shown, setShown] = useState<Shown>({ state: 'loading' });

  const read = useCallback(async () => {
    try {
      const [rows, reasons] = await Promise.all([readEncounters(patientUuid, settings), readChoices(settings.closureReasons)]);
      setShown({ state: 'ready', rows, reasons });
    } catch {
      setShown({ state: 'failed' });
    }
  }, [patientUuid, settings]);

  useEffect(() => {
    if (settingsReady) void read();
  }, [settingsReady, read]);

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

  const state = !settingsReady ? 'settings-missing' : shown.state;

  return (
    <div className="mhf" data-mhf="" data-state={state}>
      <style>{styles}</style>
      {state === 'settings-missing' && (
        <>
          <h2>{t('mentalHealth', 'Mental health')}</h2>
          <div className="mhf-box" data-mhf-settings-missing="">
            <p>{t('settingsMissing', 'Mental health follow-up is not set up on this site, so nothing is read. These settings have no value:')}</p>
            <ul>
              {missing.map((name) => (
                <li key={name} data-mhf-missing-setting={name}>
                  <code>{name}</code>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      {state === 'loading' && <p>{t('loading', 'Reading the mental health follow-up')}</p>}
      {state === 'failed' && (
        <>
          <h2>{t('mentalHealth', 'Mental health')}</h2>
          <p className="mhf-red" data-mhf-read-failed="">
            {t('readFailed', 'The mental health follow-up could not be read. Nothing is shown.')}
          </p>
        </>
      )}
      {shown.state === 'ready' && settingsReady && <Ready patientUuid={patientUuid} rows={shown.rows} reasons={shown.reasons} />}
    </div>
  );
}

function Ready({ patientUuid, rows, reasons }: { patientUuid: string; rows: MhRow[]; reasons: Choice[] }) {
  const { t } = useTranslation();
  const today = todayOnTheCalendar();
  const bandName = (band: Band | null): string => {
    const names: Record<Band, string> = {
      minimal: t('bandMinimal', 'None\u2013minimal'),
      mild: t('bandMild', 'Mild'),
      moderate: t('bandModerate', 'Moderate'),
      moderatelySevere: t('bandModeratelySevere', 'Moderately severe'),
      severe: t('bandSevere', 'Severe'),
    };
    return band === null ? '' : names[band];
  };
  const itemName = (n: number | null): string =>
    n === null
      ? '\u2014'
      : [t('answer0', 'Not at all'), t('answer1', 'Several days'), t('answer2', 'More than half the days'), t('answer3', 'Nearly every day')][n] ?? '\u2014';
  const evidenceName = (e: Evidence): string =>
    e === null
      ? '\u2014'
      : { none: t('evidenceNone', 'None'), thoughts: t('evidenceThoughts', 'Suicidal thoughts'), behaviour: t('evidenceBehaviour', 'Suicidal behaviour') }[e];

  const byId = new Map(rows.map((r) => [r.id, r]));
  const { current, earlier } = mentalHealthEpisodes({ encounters: rows, today });
  const risk = suicideRiskNotice(
    rows
      .filter((r) => r.closureReason === null)
      .map((r) => ({ datetime: r.datetime, item9: r.items[8] ?? null, evidence: r.evidence })),
  );

  const sessionRows = (current?.sessions ?? []).map((s) => ({ s, row: byId.get(s.id) })).filter((x): x is { s: (typeof x)['s']; row: MhRow } => x.row !== undefined);
  const scored = sessionRows.filter((x) => x.s.score !== null).reverse();
  const change =
    current === null
      ? null
      : changeSinceBaseline({ baseline: current.baselineScore, latest: current.latestScore, scoredSessions: scored.length });
  // The latest recorded rating, whichever session recorded it.
  const latestRated = (pick: (r: MhRow) => number | null): number | null => {
    for (const x of sessionRows) {
      const v = pick(x.row);
      if (v !== null) return v;
    }
    return null;
  };
  const cgiS = latestRated((r) => r.cgiS);
  const cgiI = latestRated((r) => r.cgiI);
  const ratingText = (kind: 'severity' | 'improvement', value: number | null): string => {
    if (value === null) return t('notAssessed', 'Not assessed');
    const words = cgiWords(kind, value);
    return words === null ? String(value) : `${String(value)} \u00b7 ${words}`;
  };
  const latestSession = sessionRows[0];
  const planRow = latestSession?.row;
  const open = current?.state === 'open';
  const offerStart = current === null || current.state === 'closed';
  const reasonName = (uuid: string | null, fallback = ''): string =>
    uuid === null ? '' : (reasons.find((r) => r.uuid === uuid)?.name ?? fallback);

  const launchSession = (kind: 'baseline' | 'followUp') => {
    void launchWorkspace2(SESSION_WORKSPACE, {
      patientUuid,
      kind,
      notBefore: kind === 'baseline' ? (current?.end ?? null) : (latestSession?.s.datetime.slice(0, 10) ?? null),
    });
  };
  const launchClose = () => {
    if (current === null) return;
    void launchWorkspace2(CLOSE_WORKSPACE, {
      patientUuid,
      notBefore: latestSession?.s.datetime.slice(0, 10) ?? null,
      start: current.start,
      sessions: current.sessions.length,
      baselineScore: current.baselineScore,
      latestScore: current.latestScore,
      cgiS,
      cgiI,
    });
  };

  return (
    <>
      <div className="mhf-head">
        <h2>{t('mentalHealth', 'Mental health')}</h2>
        {open && (
          <>
            <button type="button" className="cds--btn cds--btn--tertiary" data-mhf-close="" onClick={launchClose}>
              {t('closeEpisode', 'Close the episode')}
            </button>
            <button
              type="button"
              className="cds--btn cds--btn--primary"
              data-mhf-record=""
              onClick={() => {
                launchSession('followUp');
              }}
            >
              {t('recordSession', 'Record a session')}
            </button>
          </>
        )}
        {offerStart && (
          <button
            type="button"
            className="cds--btn cds--btn--primary"
            data-mhf-start=""
            onClick={() => {
              launchSession('baseline');
            }}
          >
            {t('startEpisode', 'Start an episode')}
          </button>
        )}
      </div>

      {risk !== null && (
        <div
          className="mhf-banner"
          data-tone="red"
          data-mhf-risk=""
          data-date={risk.date}
          data-item9={risk.item9 === null ? '' : String(risk.item9)}
          data-evidence={risk.evidence ?? ''}
        >
          <strong>{t('riskTitle', 'Suicide risk to review.')}</strong>{' '}
          {t('riskAtSession', 'At the latest session ({{date}}):', { date: shortDay(risk.date) })}{' '}
          {[
            risk.item9 !== null ? t('riskItem9', 'item 9 "{{answer}}"', { answer: itemName(risk.item9), interpolation: { escapeValue: false } }) : null,
            risk.evidence !== null
              ? t('riskEvidence', 'suicide risk: {{evidence}}', {
                  evidence: evidenceName(risk.evidence).toLowerCase(),
                  interpolation: { escapeValue: false },
                })
              : null,
          ]
            .filter((x) => x !== null)
            .join('; ')}
          . {t('riskAsk', "Ask about it at every contact and follow the site's suicide risk protocol.")}
        </div>
      )}

      {current !== null && open && current.next.due === 'overdue' && current.next.date !== null && (
        <div className="mhf-banner" data-tone="amber" data-mhf-overdue="">
          <strong>{t('overdueTitle', 'Next session overdue.')}</strong>{' '}
          {t('overdueText', 'It was planned for {{date}}; no session has been recorded since.', { date: shortDay(current.next.date) })}
        </div>
      )}

      {current === null ? (
        <div className="mhf-banner" data-tone="grey" data-mhf-episode="" data-episode="none">
          {t('noEpisode', 'No mental health follow-up recorded.')}
        </div>
      ) : (
        <div
          className="mhf-banner"
          data-tone="blue"
          data-mhf-episode=""
          data-episode={current.state}
          data-start={current.start}
          data-end={current.end ?? ''}
          data-sessions={current.sessions.length}
          data-closure-reason={current.closureReason ?? ''}
          data-next={current.next.date ?? ''}
          data-next-due={current.next.due}
        >
          {open
            ? t('episodeOpen', 'Episode open since {{start}} \u00b7 {{count}} sessions', {
                start: shortDay(current.start),
                count: current.sessions.length,
                defaultValue_one: 'Episode open since {{start}} \u00b7 {{count}} session',
              })
            : t('episodeClosed', 'Episode closed {{start}} to {{end}} \u00b7 {{reason}} \u00b7 {{count}} sessions', {
                start: shortDay(current.start),
                end: shortDay(current.end ?? ''),
                reason: reasonName(current.closureReason, rows.find((r) => r.closureReason === current.closureReason)?.closureReasonName),
                count: current.sessions.length,
                defaultValue_one: 'Episode closed {{start}} to {{end}} \u00b7 {{reason}} \u00b7 {{count}} session',
                interpolation: { escapeValue: false },
              })}
          {open &&
            (current.next.date === null
              ? ` \u00b7 ${t('noNext', 'no next session planned')}`
              : current.next.due === 'today'
                ? ` \u00b7 ${t('nextToday', 'next session today')}`
                : ` \u00b7 ${t('nextOn', 'next session {{date}}', { date: shortDay(current.next.date) })}`)}
        </div>
      )}

      {current !== null && scored.length > 0 && (
        <div
          className="mhf-figures"
          data-mhf-scores=""
          data-latest={current.latestScore ?? ''}
          data-latest-band={phq9Band(current.latestScore) ?? ''}
          data-baseline={current.baselineScore ?? ''}
          data-change-points={change === null ? '' : change.points}
          data-change-percent={change?.percent ?? ''}
          data-outcome={change?.outcome ?? ''}
          data-cgi-s={cgiS ?? ''}
          data-cgi-i={cgiI ?? ''}
        >
          <div className="mhf-figure">
            <div className="mhf-label">
              {t('phq9Latest', 'PHQ-9, latest ({{date}})', { date: shortDay(current.latestScoreDate ?? '') })}
            </div>
            <div className="mhf-big">
              {current.latestScore} {'\u00b7'} {bandName(phq9Band(current.latestScore))}
            </div>
            <div className="mhf-label">
              {t('baselineIs', 'Baseline {{score}} \u00b7 {{band}}', {
                score: current.baselineScore,
                band: bandName(phq9Band(current.baselineScore)),
              })}
            </div>
          </div>
          <div className="mhf-figure">
            <div className="mhf-label">{t('changeSinceBaseline', 'Change since baseline')}</div>
            <div className="mhf-big">
              {change === null
                ? '\u2014'
                : `${signed(change.points)}${change.percent === null ? '' : ` (${signed(change.percent)}%)`}`}
            </div>
            {change?.outcome != null && (
              <div className="mhf-label" data-mhf-outcome={change.outcome}>
                <strong>{change.outcome === 'remission' ? t('remission', 'Remission') : t('response', 'Response')}</strong>
              </div>
            )}
          </div>
          <div className="mhf-figure">
            <div className="mhf-label">{t('impressionLatest', "Clinician's impression, latest")}</div>
            <div className="mhf-big">CGI-S {ratingText('severity', cgiS)}</div>
            <div className="mhf-label">CGI-I {ratingText('improvement', cgiI)}</div>
          </div>
        </div>
      )}

      {current !== null && scored.length > 0 && (
        <>
          <h3>{t('phq9OverTime', 'PHQ-9 over time')}</h3>
          <Chart points={scored.map((x) => ({ date: x.s.datetime.slice(0, 10), score: x.s.score ?? 0 }))} bandName={bandName} />
          <p className="mhf-quiet">
            {t('chartNote', 'PHQ-9 total at each scored session of this episode (0 to 27). Bands: Kroenke and others, 2001; not verified by the project owner.')}
          </p>
        </>
      )}

      {planRow?.plan != null && (
        <>
          <h3>{t('plan', 'Plan')}</h3>
          <div className="mhf-box" data-mhf-plan="" data-date={planRow.datetime.slice(0, 10)}>
            <div className="mhf-quiet">{shortDay(planRow.datetime.slice(0, 10))}</div>
            {planRow.plan}
          </div>
        </>
      )}

      <h3>{t('sessions', 'Sessions')}</h3>
      {sessionRows.length === 0 ? (
        <p className="mhf-empty" data-mhf-sessions-empty="">
          {t('noSessions', 'No session is recorded.')}
        </p>
      ) : (
        <table className="mhf-table" data-mhf-sessions="">
          <thead>
            <tr>
              <th>{t('colDate', 'Date')}</th>
              <th>{t('colSession', 'Session')}</th>
              <th>PHQ-9</th>
              <th>{t('colSeverity', 'Severity')}</th>
              <th>{t('colItem9', 'Item 9')}</th>
              <th>{t('colRisk', 'Suicide risk')}</th>
              <th>CGI-S</th>
              <th>CGI-I</th>
              <th>{t('colNext', 'Next session')}</th>
            </tr>
          </thead>
          <tbody>
            {sessionRows.map(({ s, row }) => {
              const item9 = row.items[8] ?? null;
              const band = phq9Band(s.score);
              return (
                <tr
                  key={s.id}
                  data-mhf-session=""
                  data-datetime={s.datetime}
                  data-kind={s.kind}
                  data-score={s.score ?? ''}
                  data-band={band ?? ''}
                  data-item9={item9 ?? ''}
                  data-evidence={row.evidence ?? ''}
                  data-cgi-s={row.cgiS ?? ''}
                  data-cgi-i={row.cgiI ?? ''}
                  data-next={row.nextSession ?? ''}
                >
                  <td>{shortMoment(s.datetime)}</td>
                  <td>{s.kind === 'baseline' ? t('baseline', 'Baseline') : t('followUp', 'Follow-up')}</td>
                  <td>{s.score === null ? t('notScored', 'Not scored') : <strong>{s.score}</strong>}</td>
                  <td>{bandName(band)}</td>
                  <td className={itemNinePositive(item9) ? 'mhf-red' : undefined}>{itemName(item9)}</td>
                  <td className={row.evidence === 'thoughts' || row.evidence === 'behaviour' ? 'mhf-red' : undefined}>
                    {evidenceName(row.evidence)}
                  </td>
                  <td>{row.cgiS ?? '\u2014'}</td>
                  <td>{row.cgiI ?? '\u2014'}</td>
                  <td>{row.nextSession === null ? '\u2014' : shortDay(row.nextSession)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {earlier.length > 0 && (
        <>
          <h3>{t('earlierEpisodes', 'Earlier episodes')}</h3>
          <table className="mhf-table" data-mhf-earlier="">
            <thead>
              <tr>
                <th>{t('colFrom', 'From')}</th>
                <th>{t('colTo', 'To')}</th>
                <th>{t('colSessions', 'Sessions')}</th>
                <th>{t('colFirstScore', 'First PHQ-9')}</th>
                <th>{t('colLastScore', 'Last PHQ-9')}</th>
                <th>{t('colReason', 'Reason closed')}</th>
              </tr>
            </thead>
            <tbody>
              {earlier.map((e) => (
                <tr
                  key={e.start + e.end}
                  data-mhf-earlier-episode=""
                  data-start={e.start}
                  data-end={e.end ?? ''}
                  data-sessions={e.sessions.length}
                  data-first-score={e.baselineScore ?? ''}
                  data-last-score={e.latestScore ?? ''}
                  data-closure-reason={e.closureReason ?? ''}
                >
                  <td>{shortDay(e.start)}</td>
                  <td>{shortDay(e.end ?? '')}</td>
                  <td>{e.sessions.length}</td>
                  <td>{e.baselineScore ?? '\u2014'}</td>
                  <td>{e.latestScore ?? '\u2014'}</td>
                  <td>{reasonName(e.closureReason, rows.find((r) => r.closureReason === e.closureReason)?.closureReasonName)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}

/** One line, one point per scored session, its value above it, the dates below, the bands on the right. */
function Chart({ points, bandName }: { points: Array<{ date: string; score: number }>; bandName: (b: Band | null) => string }) {
  const W = 900;
  const H = 300;
  const left = 50;
  const right = 190;
  const top = 25;
  const bottom = 40;
  const pad = 45; // keeps the first and last points off the axis labels
  const x = (i: number) =>
    points.length === 1 ? left + (W - left - right) / 2 : left + pad + (i * (W - left - right - 2 * pad)) / (points.length - 1);
  const y = (v: number) => top + ((27 - v) * (H - top - bottom)) / 27;
  return (
    <div className="mhf-chart" data-mhf-chart="">
      <svg viewBox={`0 0 ${String(W)} ${String(H)}`} width="100%" role="img" aria-label="PHQ-9 over time">
        {[0, 5, 10, 15, 20, 27].map((v) => (
          <g key={v}>
            <line x1={left} x2={W - right} y1={y(v)} y2={y(v)} stroke="#c6c6c6" strokeDasharray="4 4" />
            <text x={left - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill="#525252">
              {v}
            </text>
          </g>
        ))}
        {PHQ9_BANDS.map((b) => (
          <text key={b.band} x={W - right + 12} y={y((b.min + b.max + 1) / 2) + 4} fontSize="13" fill="#525252">
            {bandName(b.band)}
          </text>
        ))}
        <polyline fill="none" stroke="#0f62fe" strokeWidth="2.5" points={points.map((p, i) => `${String(x(i))},${String(y(p.score))}`).join(' ')} />
        {points.map((p, i) => (
          <g key={`${p.date}-${String(i)}`} data-mhf-point="" data-date={p.date} data-score={p.score}>
            <circle cx={x(i)} cy={y(p.score)} r="5" fill="#0f62fe" />
            <text x={x(i)} y={y(p.score) - 12} textAnchor="middle" fontSize="14" fontWeight="600">
              {p.score}
            </text>
            <text x={x(i)} y={H - 12} textAnchor="middle" fontSize="13" fill="#525252">
              {shortDay(p.date)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
