// The page "Audit trail". This file decides what is shown; the rules are in `src/clinical/` and
// every read of the backend and the made-up list are in `src/data/`. The band at the top says what
// is mocked, in every state of both tabs.
import React, { useMemo, useRef, useState } from 'react';
import { ConfigurableLink, useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { eventsFromRecords } from '../clinical/events.ts';
import { dateRangeRefusal, filterEvents, usersIn } from '../clinical/filters.ts';
import { pageOf, sortEvents } from '../clinical/list.ts';
import type { Action, AuditEvent, Filters, PatientRef } from '../clinical/types.ts';
import { mockedEvents, readPatientRecord, searchPatients } from '../data/audit.ts';
import type { Settings } from '../settings.ts';
import { actionName, kindName, labelText, whenText, whenWithWeekday } from './format.ts';
import { styles } from './styles.ts';

type TabName = 'all' | 'patient';
type View = { filters: Filters; page: number };
const START: Filters = { user: null, patient: '', action: null, from: null, to: null };
const startView = (): View => ({ filters: START, page: 1 });
const isSet = (f: Filters) => f.user !== null || f.patient !== '' || f.action !== null || f.from !== null || f.to !== null;

type PatientState = 'search' | 'searching' | 'noMatch' | 'results' | 'loading' | 'ready' | 'failed';
interface PatientTab {
  state: PatientState;
  text: string;
  searched: string;
  results: PatientRef[];
  more: boolean;
  chosen: PatientRef | null;
  events: AuditEvent[];
  noId: boolean;
  failedRead: 'search' | 'record' | null;
}

const foldedText = (t: TFunction, e: AuditEvent): string => {
  const parts: string[] = [];
  if (e.foldedObservations > 0)
    parts.push(
      e.foldedObservations === 1
        ? t('foldedObservation', '{{n}} observation', { n: 1 })
        : t('foldedObservations', '{{n}} observations', { n: e.foldedObservations }),
    );
  if (e.foldedOrders > 0)
    parts.push(
      e.foldedOrders === 1 ? t('foldedOrder', '{{n}} order', { n: 1 }) : t('foldedOrders', '{{n}} orders', { n: e.foldedOrders }),
    );
  return parts.join(t('and', ' and '));
};

function Band() {
  const { t } = useTranslation();
  return (
    <div className="aud-band" data-audit-band="">
      <b>{t('bandTitle', 'Partly mocked.')}</b>{' '}
      {t(
        'bandBody',
        `"All activity" is made up: this site's backend keeps no log of events across patients and none of logins, so every event in that tab is invented, about made-up users and patients. "One patient's record" is read from the backend.`,
      )}
    </div>
  );
}

function Detail({ event, onClose }: { event: AuditEvent; onClose: () => void }) {
  const { t } = useTranslation();
  const field = (name: string, label: string, body: React.ReactNode) => (
    <div className="aud-field" data-audit-detail-field={name}>
      <label>{label}</label>
      <div>{body}</div>
    </div>
  );
  const isObsChange = event.action === 'changed' && event.record?.kind === 'observation';
  let value: string | null = null;
  if (isObsChange) {
    const to = event.to ?? t('noValue', 'no value');
    if (event.from === null) value = t('previousNotRead', 'Previous value not read');
    else if (event.from === event.to) value = t('valueUnchanged', 'Value unchanged');
    else value = `${event.from} → ${to}`;
  }
  const folded = foldedText(t, event);
  const sourceLine =
    event.source === 'mocked'
      ? t('sourceMocked', 'mocked: Made up inside the module; not read from the backend.')
      : `${t('sourceBackend', 'Read from the backend')}: ${
          isObsChange ? t('sourceEdit', 'the new version of the observation names the one it replaced.') : t('sourceAudit', "the record's audit fields.")
        }`;
  return (
    <aside className="aud-panel" data-audit-detail="" data-id={event.id} aria-label={t('detailTitle', 'Event')}>
      <header>
        <span>{t('detailTitle', 'Event')}</span>
        <button type="button" aria-label={t('close', 'Close')} onClick={onClose}>
          ✕
        </button>
      </header>
      <div className="aud-panel-body">
        {field('when', t('fieldWhen', 'When'), whenWithWeekday(t, event.at))}
        {field(
          'who',
          t('fieldWho', 'Who'),
          event.user === null ? t('unknownUser', 'Unknown user') : `${event.user.name} (${event.user.username})`,
        )}
        {field(
          'action',
          t('fieldAction', 'Action'),
          <span className="aud-tag" data-action={event.action}>
            {actionName(t, event.action)}
          </span>,
        )}
        {event.record !== null &&
          field('record', t('fieldRecord', 'Record'), `${kindName(t, event.record.kind)}: ${labelText(t, event.record.label)}`)}
        {event.record !== null &&
          event.patient !== null &&
          field(
            'patient',
            t('fieldPatient', 'Patient'),
            `${event.patient.name}${event.patient.identifier === null ? '' : ` · ${event.patient.identifier}`}`,
          )}
        {value !== null && field('value', t('fieldValue', 'Value'), value)}
        {event.action === 'changed' &&
          (event.record?.kind === 'patient' || event.record?.kind === 'encounter') &&
          field('whatChanged', t('fieldWhatChanged', 'What changed'), t('notKept', 'Not kept by the backend: only who changed it last, and when.'))}
        {event.action === 'voided' &&
          field('reason', t('fieldReason', 'Reason given'), event.reason ?? t('noReason', 'No reason given'))}
        {folded !== '' && field('folded', t('fieldFolded', 'Voided with it'), folded)}
        {event.location !== null && field('where', t('fieldWhere', 'Where'), event.location)}
        {field('source', t('fieldSource', 'Source'), sourceLine)}
        <div className="aud-actions">
          {event.source === 'backend' && event.patient !== null && (
            <ConfigurableLink data-audit-open-chart="" to={`\${openmrsSpaBase}/patient/${event.patient.id}/chart`}>
              {t('openChart', "Open the patient's chart")}
            </ConfigurableLink>
          )}
          <button type="button" className="aud-btn" data-audit-detail-close="" onClick={onClose}>
            {t('close', 'Close')}
          </button>
        </div>
      </div>
    </aside>
  );
}

function EventsView(props: {
  tab: TabName;
  events: AuditEvent[];
  view: View;
  setView: (v: View) => void;
  pageSize: unknown;
  selected: string | null;
  select: (id: string | null) => void;
  emptyText: string;
}) {
  const { t } = useTranslation();
  const { tab, events, view, setView, pageSize, selected, select, emptyText } = props;
  const { filters } = view;
  const sorted = useMemo(() => sortEvents(events), [events]);
  const users = useMemo(() => usersIn(events), [events]);
  const filtered = useMemo(() => filterEvents(sorted, filters), [sorted, filters]);
  const page = pageOf(filtered, view.page, pageSize);
  const refusal = dateRangeRefusal(filters);
  const change = (more: Partial<Filters>) => {
    select(null);
    setView({ filters: { ...filters, ...more }, page: 1 });
  };
  const go = (p: number) => {
    select(null);
    setView({ filters, page: p });
  };
  const actions: Action[] = tab === 'all' ? ['created', 'changed', 'voided', 'loggedIn', 'loginFailed'] : ['created', 'changed', 'voided'];

  const recordCell = (e: AuditEvent) => {
    if (e.record === null) {
      return (
        <>
          —<span className="aud-sub">{e.location === null ? '' : t('atLocation', 'at {{location}}', { location: e.location })}</span>
        </>
      );
    }
    let label = labelText(t, e.record.label);
    if (e.action === 'changed' && e.record.kind === 'observation' && e.from !== null && e.from !== e.to) {
      label += t('wasValue', ', was {{value}}', { value: e.from });
    }
    const folded = foldedText(t, e);
    if (e.action === 'voided' && folded !== '') label += ` · ${t('withFolded', 'with {{what}}', { what: folded })}`;
    return (
      <>
        {kindName(t, e.record.kind)}
        <span className="aud-sub">{label}</span>
      </>
    );
  };

  return (
    <>
      <div className="aud-filters">
        <div>
          <label htmlFor={`aud-user-${tab}`}>{t('filterUser', 'User')}</label>
          <select
            id={`aud-user-${tab}`}
            data-audit-filter="user"
            value={filters.user ?? ''}
            onChange={(ev) => {
              change({ user: ev.target.value === '' ? null : ev.target.value });
            }}
          >
            <option value="">{t('allUsers', 'All users')}</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
        {tab === 'all' && (
          <div>
            <label htmlFor="aud-patient">{t('filterPatient', 'Patient name or ID')}</label>
            <input
              id="aud-patient"
              type="text"
              data-audit-filter="patient"
              placeholder={t('anyPatient', 'Any patient')}
              value={filters.patient}
              onChange={(ev) => {
                change({ patient: ev.target.value });
              }}
            />
          </div>
        )}
        <div>
          <label htmlFor={`aud-action-${tab}`}>{t('filterAction', 'Action')}</label>
          <select
            id={`aud-action-${tab}`}
            data-audit-filter="action"
            value={filters.action ?? ''}
            onChange={(ev) => {
              change({ action: ev.target.value === '' ? null : (ev.target.value as Action) });
            }}
          >
            <option value="">{t('allActions', 'All actions')}</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {actionName(t, a)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`aud-from-${tab}`}>{t('filterFrom', 'From')}</label>
          <input
            id={`aud-from-${tab}`}
            type="date"
            data-audit-filter="from"
            value={filters.from ?? ''}
            onChange={(ev) => {
              change({ from: ev.target.value === '' ? null : ev.target.value });
            }}
          />
        </div>
        <div>
          <label htmlFor={`aud-to-${tab}`}>{t('filterTo', 'To')}</label>
          <input
            id={`aud-to-${tab}`}
            type="date"
            data-audit-filter="to"
            value={filters.to ?? ''}
            onChange={(ev) => {
              change({ to: ev.target.value === '' ? null : ev.target.value });
            }}
          />
          {refusal !== null && (
            <div className="aud-err" data-audit-filter-error="to" data-reason={refusal}>
              {t('toBeforeFrom', "'To' is before 'From'; dates not applied")}
            </div>
          )}
        </div>
        {isSet(filters) && (
          <button
            type="button"
            className="aud-link"
            data-audit-clear=""
            onClick={() => {
              select(null);
              setView(startView());
            }}
          >
            {t('clear', 'Clear filters')}
          </button>
        )}
      </div>
      {page.total === 0 ? (
        <p className="aud-empty" data-audit-empty="">
          {events.length === 0 ? emptyText : t('noMatch', 'No event matches these filters.')}
        </p>
      ) : (
        <table className="aud-table" data-audit-list="">
          <thead>
            <tr>
              <th>{t('colWhen', 'When')}</th>
              <th>{t('colUser', 'User')}</th>
              <th>{t('colAction', 'Action')}</th>
              <th>{t('colRecord', 'Record')}</th>
              {tab === 'all' && <th>{t('colPatient', 'Patient')}</th>}
              {tab === 'all' && <th />}
            </tr>
          </thead>
          <tbody>
            {page.events.map((e) => (
              <tr
                key={e.id}
                data-audit-event=""
                data-id={e.id}
                data-at={e.at}
                data-user={e.user?.id ?? ''}
                data-action={e.action}
                data-record-kind={e.record?.kind ?? ''}
                data-record={e.record?.id ?? ''}
                data-patient={e.patient?.id ?? ''}
                data-source={e.source}
                data-folded-observations={e.foldedObservations}
                data-folded-orders={e.foldedOrders}
                data-selected={selected === e.id}
                tabIndex={0}
                role="button"
                onClick={() => {
                  select(e.id);
                }}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    select(e.id);
                  }
                }}
              >
                <td>{whenText(t, e.at)}</td>
                <td>
                  {e.user === null ? t('unknownUser', 'Unknown user') : e.user.name}
                  {e.user !== null && <span className="aud-sub">{e.user.username}</span>}
                </td>
                <td>
                  <span className="aud-tag" data-action={e.action}>
                    {actionName(t, e.action)}
                  </span>
                </td>
                <td>{recordCell(e)}</td>
                {tab === 'all' && (
                  <td>
                    {e.patient === null ? (
                      '—'
                    ) : (
                      <>
                        {e.patient.name}
                        <span className="aud-sub">{e.patient.identifier ?? ''}</span>
                      </>
                    )}
                  </td>
                )}
                {tab === 'all' && (
                  <td>
                    {e.source === 'mocked' && (
                      <span className="aud-tag" data-mocked="">
                        {t('mocked', 'mocked')}
                      </span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="aud-foot">
        <span data-audit-count="" data-first={page.first} data-last={page.last} data-total={page.total}>
          {t('showing', 'Showing {{first}}–{{last}} of {{total}} events', { first: page.first, last: page.last, total: page.total })}
        </span>
        <span>
          <button
            type="button"
            className="aud-btn"
            data-audit-previous=""
            disabled={page.page <= 1}
            onClick={() => {
              go(page.page - 1);
            }}
          >
            {t('previous', 'Previous')}
          </button>{' '}
          <button
            type="button"
            className="aud-btn"
            data-audit-next=""
            disabled={page.page >= page.pages}
            onClick={() => {
              go(page.page + 1);
            }}
          >
            {t('next', 'Next')}
          </button>
        </span>
      </div>
    </>
  );
}

export function AuditPage() {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const [tab, setTab] = useState<TabName>('all');
  const [allView, setAllView] = useState<View>(startView);
  const [patientView, setPatientView] = useState<View>(startView);
  const [selected, setSelected] = useState<string | null>(null);
  const [pt, setPt] = useState<PatientTab>({
    state: 'search', text: '', searched: '', results: [], more: false, chosen: null, events: [], noId: false, failedRead: null,
  });
  const token = useRef(0);
  const all = useMemo(() => mockedEvents(), []);

  const update = (more: Partial<PatientTab>) => {
    setPt((p) => ({ ...p, ...more }));
  };
  const search = async () => {
    const text = pt.text.trim();
    if (text === '') return;
    const mine = ++token.current;
    setSelected(null);
    update({ state: 'searching', searched: text, failedRead: null });
    try {
      const found = await searchPatients(text);
      if (mine !== token.current) return;
      update({ state: found.patients.length === 0 ? 'noMatch' : 'results', results: found.patients, more: found.more });
    } catch {
      if (mine !== token.current) return;
      update({ state: 'failed', failedRead: 'search', results: [], more: false });
    }
  };
  const choose = async (p: PatientRef) => {
    const mine = ++token.current;
    setSelected(null);
    setPatientView(startView());
    update({ state: 'loading', chosen: p, events: [], failedRead: null });
    try {
      const record = await readPatientRecord(p.id);
      if (mine !== token.current) return;
      update({
        state: 'ready',
        chosen: { id: record.patient.id, name: record.patient.name, identifier: record.patient.identifier },
        events: eventsFromRecords(record),
        noId: record.noIdentifier,
      });
    } catch {
      if (mine !== token.current) return;
      update({ state: 'failed', failedRead: 'record', events: [] });
    }
  };

  const events = tab === 'all' ? all : pt.events;
  const selectedEvent = selected === null ? undefined : events.find((e) => e.id === selected);
  const showTab = (name: TabName) => {
    setSelected(null);
    setTab(name);
  };

  const searchBox = (
    <>
      <div className="aud-search">
        <input
          type="search"
          data-audit-patient-search=""
          aria-label={t('patientSearchLabel', 'Find a patient by name or ID')}
          placeholder={t('patientSearchLabel', 'Find a patient by name or ID')}
          value={pt.text}
          onChange={(ev) => {
            update({ text: ev.target.value });
          }}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter') void search();
          }}
        />
        <button type="button" className="aud-btn" data-audit-patient-search-go="" onClick={() => void search()}>
          {t('search', 'Search')}
        </button>
      </div>
      {pt.state === 'searching' && <p>{t('searching', 'Searching…')}</p>}
      {pt.state === 'noMatch' && (
        <p className="aud-empty">{t('noPatientMatch', 'No patient matches "{{text}}".', { text: pt.searched })}</p>
      )}
      {(pt.state === 'results' || (pt.state === 'failed' && pt.failedRead === 'record')) && pt.results.length > 0 && (
        <ul className="aud-results">
          {pt.results.map((p) => (
            <li key={p.id} data-audit-patient-result="" data-patient={p.id}>
              <span>
                {p.name}
                {p.identifier !== null && ` · ${p.identifier}`}
              </span>
              <button
                type="button"
                className="aud-btn"
                data-audit-patient-choose=""
                onClick={() => void choose(p)}
              >
                {t('choose', 'Choose')}
              </button>
            </li>
          ))}
        </ul>
      )}
      {pt.state === 'results' && pt.more && (
        <p data-audit-patient-more="">{t('morePatients', 'More patients match; narrow the search.')}</p>
      )}
    </>
  );

  return (
    <main data-audit="" data-tab={tab} className="omrs-main-content" data-panel-open={selectedEvent !== undefined}>
      <style>{styles}</style>
      <h1>{t('pageTitle', 'Audit trail')}</h1>
      <Band />
      <div className="aud-tabs" role="tablist">
        {(['all', 'patient'] as TabName[]).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            className="aud-tab"
            data-audit-tab={name}
            aria-selected={tab === name}
            onClick={() => {
              showTab(name);
            }}
          >
            {name === 'all' ? t('tabAll', 'All activity') : t('tabPatient', "One patient's record")}
          </button>
        ))}
      </div>
      {tab === 'all' && (
        <EventsView
          tab="all"
          events={all}
          view={allView}
          setView={setAllView}
          pageSize={settings.pageSize}
          selected={selected}
          select={setSelected}
          emptyText={t('noEvent', 'No event.')}
        />
      )}
      {tab === 'patient' && (
        <div data-audit-patient="" data-state={pt.state}>
          {pt.state === 'failed' && (
            <p className="aud-failed" data-audit-failed="" data-read={pt.failedRead ?? 'record'}>
              {pt.failedRead === 'search'
                ? t('searchFailed', 'The patient search failed.')
                : t(
                    'recordFailed',
                    'The record could not be read from the backend. Nothing is shown. Try again, or choose the patient again.',
                  )}
            </p>
          )}
          {(pt.state === 'search' ||
            pt.state === 'searching' ||
            pt.state === 'noMatch' ||
            pt.state === 'results' ||
            pt.state === 'failed') &&
            searchBox}
          {pt.state === 'loading' && <p>{t('reading', 'Reading the record…')}</p>}
          {pt.state === 'ready' && pt.chosen !== null && (
            <>
              <div className="aud-chosen" data-audit-patient-chosen="" data-patient={pt.chosen.id}>
                <span>
                  <b>{pt.chosen.name}</b>
                  {pt.chosen.identifier !== null && ` · ${pt.chosen.identifier}`}
                </span>
                <button
                  type="button"
                  className="aud-link"
                  data-audit-patient-change=""
                  onClick={() => {
                    token.current++;
                    setSelected(null);
                    update({ state: 'search', results: [], more: false, chosen: null, events: [] });
                  }}
                >
                  {t('changePatient', 'Change patient')}
                </button>
              </div>
              <div className="aud-notice">
                {t(
                  'backendNotice',
                  'Read from the backend. For each record it keeps who created it, who changed it last and who voided it; earlier changes, and what a change to a patient record or encounter was, are not kept.',
                )}
              </div>
              {pt.noId && (
                <p data-audit-patient-no-id="">
                  {t('noId', 'This patient has no ID, so their encounters cannot be listed.')}
                </p>
              )}
              <EventsView
                tab="patient"
                events={pt.events}
                view={patientView}
                setView={setPatientView}
                pageSize={settings.pageSize}
                selected={selected}
                select={setSelected}
                emptyText={t('noEventPatient', 'No event for this patient.')}
              />
            </>
          )}
        </div>
      )}
      {selectedEvent !== undefined && (
        <Detail
          event={selectedEvent}
          onClose={() => {
            setSelected(null);
          }}
        />
      )}
    </main>
  );
}
