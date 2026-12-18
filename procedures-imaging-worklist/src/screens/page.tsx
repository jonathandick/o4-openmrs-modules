// The page "Procedures and imaging". This file decides what is shown; it works out nothing
// clinical (that is `src/clinical/`) and never calls the backend or reads the mock (that is
// `src/data/`). Every order on the page is mocked, and the band at the top says so in every state.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useConfig, useSession } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { sortForTab } from '../clinical/order.ts';
import type { Status } from '../clinical/status.ts';
import { formatLocal } from '../clinical/time.ts';
import { splitMinutes, thresholdParts, waiting } from '../clinical/waiting.ts';
import { listOrders, markNotDone, recordResult, startOrder, type Order, type Result } from '../data/orders.ts';
import type { Settings } from '../settings.ts';
import { kindName, longDate, patientLine, shortTime, studyLine, urgencyName } from './format.ts';
import { NotDonePanel, RecordPanel, ViewPanel } from './panels.tsx';
import { styles } from './styles.ts';

type Tab = Status;
type Kind = 'all' | 'procedure' | 'imaging';
type PanelState = { panel: 'record' | 'notDone' | 'view'; id: string };

const TABS: Tab[] = ['ordered', 'inProgress', 'done', 'notDone'];
const TAB_KEY: Record<Tab, string> = { ordered: 'ordered', inProgress: 'inProgress', done: 'done', notDone: 'notDone' };

/** The clinic's clock, read again every minute while the page is open. */
function useNow(): string {
  const [now, setNow] = useState(() => formatLocal(new Date()));
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(formatLocal(new Date()));
    }, 60000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

export function WorklistPage() {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const session = useSession();
  const user = session?.user?.person?.display ?? session?.user?.display ?? '';
  const now = useNow();
  const [orders, setOrders] = useState<Order[] | undefined>();
  const [tab, setTab] = useState<Tab>('ordered');
  const [kind, setKind] = useState<Kind>('all');
  const [search, setSearch] = useState('');
  const [panel, setPanel] = useState<PanelState | undefined>();
  const [refused, setRefused] = useState<string | undefined>();

  const reload = useCallback(async () => {
    setOrders(await listOrders());
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (orders ?? []).filter(
      (o) =>
        (kind === 'all' || o.kind === kind) &&
        (needle === '' || o.patient.name.toLowerCase().includes(needle) || o.patient.id.toLowerCase().includes(needle)),
    );
  }, [orders, kind, search]);

  const counts = (status: Status) => shown.filter((o) => o.status === status).length;
  const rows = sortForTab(
    tab,
    shown.filter((o) => o.status === tab),
    now,
  );
  const panelOrder = panel === undefined ? undefined : orders?.find((o) => o.id === panel.id);

  /** Runs a change in the data folder; a refusal is shown in one line. */
  const change = async (run: () => Promise<Order>): Promise<boolean> => {
    try {
      await run();
      setRefused(undefined);
      await reload();
      return true;
    } catch (error) {
      setRefused((error as Error).message);
      await reload();
      return false;
    }
  };

  const onStart = (o: Order) => {
    setPanel(undefined);
    void change(() => startOrder(o.id, { at: formatLocal(new Date()), by: user }));
  };
  const onRecord = async (o: Order, doneAt: string, result: Result) => {
    if (await change(() => recordResult(o.id, { doneAt, by: user, result }))) setPanel(undefined);
  };
  const onNotDone = async (o: Order, reason: string, note: string) => {
    if (await change(() => markNotDone(o.id, { at: formatLocal(new Date()), by: user, reason, note }))) {
      setPanel(undefined);
    }
  };

  const emptyText = () => {
    const kindWord = kind === 'all' ? '' : kind === 'imaging' ? t('emptyKindImaging', 'imaging') : t('emptyKindProcedure', 'procedure');
    const base: Record<Tab, string> = {
      ordered: t('emptyOrdered', 'waiting to be started'),
      inProgress: t('emptyInProgress', 'in progress'),
      done: t('emptyDone', 'done'),
      notDone: t('emptyNotDone', 'marked not done'),
    };
    const head = kindWord === '' ? t('emptyNoOrder', 'No order') : t('emptyNoKindOrder', 'No {{kind}} order', { kind: kindWord });
    const matches = search.trim() === '' ? '' : ` ${t('emptyMatches', 'matches "{{search}}"', { search: search.trim() })}`;
    return `${head} ${base[tab]}${matches}.`;
  };

  const orderedWaiting = (o: Order) =>
    waiting(o, { now, statWaitMinutes: settings.statWaitMinutes, routineWaitHours: settings.routineWaitHours });

  const waitCell = (o: Order) => {
    const w = orderedWaiting(o);
    if (w.notYetDue) return <i>{t('notYetDue', 'not yet due')}</i>;
    const parts = splitMinutes(w.minutes);
    const text =
      parts.hours > 0
        ? t('waitingHours', '{{hours}} h {{minutes}} min', parts)
        : t('waitingMinutes', '{{minutes}} min', { minutes: parts.minutes });
    let flag = '';
    if (w.over !== null) {
      const limit = thresholdParts(w.over === 'stat' ? settings.statWaitMinutes : settings.routineWaitHours * 60);
      flag =
        limit.unit === 'min'
          ? t('overMinutes', 'over {{value}} min', { value: limit.value })
          : t('overHours', 'over {{value}} h', { value: limit.value });
    }
    return (
      <span className="piw-wait" data-over={w.over ?? ''}>
        <b>{text}</b>
        {flag !== '' && <span className="piw-sub">{flag}</span>}
      </span>
    );
  };

  const patientCell = (o: Order, full: boolean) => (
    <td>
      {o.patient.name}
      <span className="piw-sub">{full ? patientLine(t, o.patient) : o.patient.id}</span>
    </td>
  );
  const orderCell = (o: Order, withKind: boolean) => (
    <td>
      {o.name}
      {withKind && <span className="piw-sub">{kindName(t, o.kind)}</span>}
    </td>
  );
  const urgencyCell = (o: Order) => (
    <td>
      <span className="piw-tag" data-urgency={o.urgency}>
        {urgencyName(t, o.urgency)}
      </span>{' '}
      {o.urgency === 'ON_SCHEDULED_DATE' && o.scheduledDate !== null && (
        <span className="piw-sub">{t('scheduledFor', 'for {{date}}', { date: longDate(t, o.scheduledDate) })}</span>
      )}
    </td>
  );
  const whoCell = (time: string | null, who: string | null) => (
    <td>
      {time === null ? '' : shortTime(t, time)}
      <span className="piw-sub">{who ?? ''}</span>
    </td>
  );
  const open = (panelName: PanelState['panel'], id: string) => () => {
    setRefused(undefined);
    setPanel({ panel: panelName, id });
  };

  const header: Record<Tab, string[]> = {
    ordered: ['ordered', 'patient', 'order', 'urgency', 'reason', 'waiting', ''],
    inProgress: ['started', 'patient', 'order', 'urgency', 'images', ''],
    done: ['done', 'patient', 'order', 'result', ''],
    notDone: ['notDone', 'patient', 'order', 'urgency', 'reason'],
  };
  const heading = (key: string) =>
    ({
      ordered: t('colOrdered', 'Ordered'),
      started: t('colStarted', 'Started'),
      done: t('colDone', 'Done'),
      notDone: t('colNotDone', 'Not done'),
      patient: t('colPatient', 'Patient'),
      order: t('colOrder', 'Order'),
      urgency: t('colUrgency', 'Urgency'),
      reason: t('colReason', 'Reason'),
      waiting: t('colWaiting', 'Waiting'),
      images: t('colImages', 'Images'),
      result: t('colResult', 'Result'),
      '': '',
    })[key];

  const row = (o: Order) => {
    const w = tab === 'ordered' ? orderedWaiting(o) : undefined;
    const firstResult = o.result?.findings ?? o.result?.procedureNote ?? '';
    return (
      <tr
        key={o.id}
        data-piw-order=""
        data-id={o.id}
        data-kind={o.kind}
        data-urgency={o.urgency}
        data-status={o.status}
        data-waiting-minutes={w !== undefined && !w.notYetDue ? String(w.minutes) : ''}
        data-over={w !== undefined && !w.notYetDue ? (w.over ?? '') : ''}
        data-not-yet-due={w !== undefined && w.notYetDue ? 'true' : 'false'}
        data-started-at={o.startedAt ?? ''}
        data-done-at={o.doneAt ?? ''}
        data-not-done-at={o.notDoneAt ?? ''}
        data-study={o.study?.accession ?? ''}
      >
        {tab === 'ordered' && (
          <>
            {whoCell(o.orderedAt, o.orderedBy)}
            {patientCell(o, true)}
            {orderCell(o, true)}
            {urgencyCell(o)}
            <td>{o.reason}</td>
            <td>{waitCell(o)}</td>
            <td>
              <div className="piw-actions">
                <button type="button" className="piw-btn" data-primary="" data-piw-start="" onClick={() => onStart(o)}>
                  {t('start', 'Start')}
                </button>
                <button type="button" className="piw-btn" data-piw-not-done="" onClick={open('notDone', o.id)}>
                  {t('notDone', 'Not done')}
                </button>
              </div>
            </td>
          </>
        )}
        {tab === 'inProgress' && (
          <>
            {whoCell(o.startedAt, o.startedBy)}
            {patientCell(o, true)}
            {orderCell(o, true)}
            {urgencyCell(o)}
            <td>
              {o.study === null ? (
                '—'
              ) : (
                <>
                  {studyLine(t, o.study, false)} <span className="piw-tag" data-mocked="">{t('mocked', 'mocked')}</span>
                </>
              )}
            </td>
            <td>
              <div className="piw-actions">
                <button type="button" className="piw-btn" data-primary="" data-piw-record="" onClick={open('record', o.id)}>
                  {t('recordResult', 'Record result')}
                </button>
                <button type="button" className="piw-btn" data-piw-not-done="" onClick={open('notDone', o.id)}>
                  {t('notDone', 'Not done')}
                </button>
              </div>
            </td>
          </>
        )}
        {tab === 'done' && (
          <>
            {whoCell(o.doneAt, o.doneBy)}
            {patientCell(o, false)}
            {orderCell(o, false)}
            <td>{firstResult.length > 30 ? `${firstResult.slice(0, 30)}…` : firstResult}</td>
            <td>
              <button type="button" className="piw-btn" data-piw-view="" onClick={open('view', o.id)}>
                {t('view', 'View')}
              </button>
            </td>
          </>
        )}
        {tab === 'notDone' && (
          <>
            {whoCell(o.notDoneAt, o.notDoneBy)}
            {patientCell(o, true)}
            {orderCell(o, true)}
            {urgencyCell(o)}
            <td>
              {o.notDoneReason}
              {o.notDoneNote !== null && <span className="piw-sub">{o.notDoneNote}</span>}
            </td>
          </>
        )}
      </tr>
    );
  };

  return (
    <main data-piw="" data-state={orders === undefined ? 'loading' : 'ready'} className="omrs-main-content" data-panel-open={panel !== undefined}>
      <style>{styles}</style>
      <h1>{t('pageTitle', 'Procedures and imaging')}</h1>
      <div className="piw-mocked" data-piw-mocked="">
        <b>{t('mockedTitle', 'Mocked data.')}</b>{' '}
        {t(
          'mockedBody',
          "This site's backend has no order types for procedures or imaging and no imaging system. Every order on this page is made up and kept only in this browser until the page is reloaded. Nothing is saved to any patient's record.",
        )}
      </div>
      <div className="piw-tabs" role="tablist">
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            className="piw-tab"
            data-piw-tab={name}
            aria-selected={tab === name}
            onClick={() => {
              setTab(name);
            }}
          >
            {t(`tab_${TAB_KEY[name]}`, { ordered: 'Ordered', inProgress: 'In progress', done: 'Done', notDone: 'Not done' }[name])}
            <span className="piw-count" data-piw-count="">
              {counts(name)}
            </span>
          </button>
        ))}
      </div>
      <div className="piw-tools">
        <input
          type="search"
          data-piw-search=""
          aria-label={t('searchLabel', 'Search by patient name or ID')}
          placeholder={t('searchLabel', 'Search by patient name or ID')}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
          }}
        />
        <div className="piw-seg">
          {(['all', 'procedure', 'imaging'] as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              data-piw-kind={k}
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
              }}
            >
              {k === 'all' ? t('kindAll', 'All') : k === 'procedure' ? t('kindProcedures', 'Procedures') : t('kindImagingPlural', 'Imaging')}
            </button>
          ))}
        </div>
      </div>
      {refused !== undefined && panel === undefined && (
        <p className="piw-refused" data-piw-refused="">
          {refused}
        </p>
      )}
      {orders !== undefined &&
        (rows.length === 0 ? (
          <p className="piw-empty" data-piw-empty="">
            {emptyText()}
          </p>
        ) : (
          <table className="piw-table" data-piw-list="" data-tab={tab}>
            <thead>
              <tr>
                {header[tab].map((key, i) => (
                  <th key={`${key}${String(i)}`}>{heading(key)}</th>
                ))}
              </tr>
            </thead>
            <tbody>{rows.map(row)}</tbody>
          </table>
        ))}
      {panel !== undefined && panelOrder !== undefined && panel.panel === 'record' && (
        <RecordPanel
          order={panelOrder}
          now={now}
          refused={refused}
          onSave={(doneAt, result) => void onRecord(panelOrder, doneAt, result)}
          onCancel={() => {
            setPanel(undefined);
          }}
        />
      )}
      {panel !== undefined && panelOrder !== undefined && panel.panel === 'notDone' && (
        <NotDonePanel
          order={panelOrder}
          reasons={settings.notDoneReasons}
          otherReason={settings.otherReason}
          refused={refused}
          onSave={(reason, note) => void onNotDone(panelOrder, reason, note)}
          onCancel={() => {
            setPanel(undefined);
          }}
        />
      )}
      {panel !== undefined && panelOrder !== undefined && panel.panel === 'view' && (
        <ViewPanel
          order={panelOrder}
          onClose={() => {
            setPanel(undefined);
          }}
        />
      )}
    </main>
  );
}
