// The Dispensing page: the prescriptions of the last `expiryDays` days with three tabs, a search by patient and a side panel.
// This file decides what is shown; the rules are the pure functions of src/clinical/ and every read and save is the data folder's.
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { orderStatus, sinceDate } from '../clinical/order.ts';
import { byTab, drugNames, lastDispensed, matchesSearch, orderCounts, prescriberNames, prescriptionList, prescriptionStatus } from '../clinical/prescription.ts';
import type { Tab } from '../clinical/prescription.ts';
import type { Order, Prescription } from '../clinical/types.ts';
import { listPrescriptions } from '../data/prescriptions.ts';
import { dayTime, longDay, today } from './format.ts';
import { DispensePanel, PrescriptionPanel, StatusEventPanel } from './panels.tsx';
import type { Saved } from './save.ts';
import { PrescriptionStatusTag, Shell, useSettings } from './shell.tsx';

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; prescriptions: Prescription[] };
type PanelState =
  | { kind: 'prescription'; prescription: Prescription; notUpdated?: 'dispensed' | 'paused' | 'declined' }
  | { kind: 'dispense' | 'pause' | 'decline'; prescription: Prescription; order: Order }
  | undefined;

const TABS: Tab[] = ['toDispense', 'paused', 'all'];

export function DispensingPage() {
  const { t } = useTranslation();
  const settings = useSettings();
  const [date] = useState(today);
  const since = sinceDate(date, settings.expiryDays);
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [tab, setTab] = useState<Tab>('toDispense');
  const [search, setSearch] = useState('');
  const [panel, setPanel] = useState<PanelState>();

  const read = useCallback(async () => {
    try {
      setLoad({ kind: 'ready', prescriptions: prescriptionList(await listPrescriptions(since)) });
    } catch {
      setLoad((previous) => (previous.kind === 'ready' ? previous : { kind: 'error' }));
    }
  }, [since]);
  useEffect(() => {
    void read();
  }, [read]);
  const retry = () => {
    setLoad({ kind: 'loading' });
    void read();
  };

  const tabLabels: Record<Tab, string> = { toDispense: t('tabToDispense', 'To dispense'), paused: t('tabPaused', 'Paused'), all: t('tabAll', 'All') };
  const sinceText = longDay(t, since);
  const trimmed = search.trim();

  const matched = load.kind === 'ready' ? load.prescriptions.filter((p) => matchesSearch(p, search)) : [];
  const shown = byTab(matched, tab, date, settings);
  const counts: Record<Tab, number> = {
    toDispense: byTab(matched, 'toDispense', date, settings).length,
    paused: byTab(matched, 'paused', date, settings).length,
    all: matched.length,
  };
  const emptyText = () => {
    if (trimmed !== '' && matched.length === 0) return t('emptySearch', 'No prescription matches "{{text}}".', { text: trimmed, interpolation: { escapeValue: false } });
    if (tab === 'toDispense') return t('emptyToDispense', 'No prescription to dispense.');
    if (tab === 'paused') return t('emptyPaused', 'No paused prescription.');
    return t('emptyAll', 'No prescription since {{date}}.', { date: sinceText, interpolation: { escapeValue: false } });
  };

  const act = (prescription: Prescription) => (action: 'dispense' | 'pause' | 'decline', order: Order) => setPanel({ kind: action, prescription, order });
  const back = (prescription: Prescription) => () => setPanel({ kind: 'prescription', prescription });
  const saved = (result: Saved, kind: 'dispensed' | 'paused' | 'declined') => {
    setPanel({ kind: 'prescription', prescription: result.prescription, notUpdated: result.statusNotUpdated ? kind : undefined });
    void read();
  };
  const close = () => setPanel(undefined);

  let panelView: React.ReactNode = null;
  if (panel?.kind === 'prescription') {
    panelView = (
      <PrescriptionPanel
        key={`rx-${panel.prescription.encounterUuid}-${panel.prescription.orders.map((o) => o.events.length).join('-')}`}
        prescription={panel.prescription}
        notUpdated={panel.notUpdated}
        settings={settings}
        onAct={act(panel.prescription)}
        onClose={close}
      />
    );
  } else if (panel?.kind === 'dispense') {
    panelView = <DispensePanel key={`d-${panel.order.uuid}`} prescription={panel.prescription} order={panel.order} settings={settings} onSaved={saved} onCancel={back(panel.prescription)} />;
  } else if (panel) {
    panelView = (
      <StatusEventPanel
        key={`${panel.kind}-${panel.order.uuid}`}
        kind={panel.kind === 'pause' ? 'paused' : 'declined'}
        prescription={panel.prescription}
        order={panel.order}
        settings={settings}
        onSaved={saved}
        onCancel={back(panel.prescription)}
      />
    );
  }

  return (
    <Shell
      page="pharmacy"
      state={load.kind}
      panel={panelView}
      top={
        <>
          <h2>{t('pageTitle', 'Dispensing')}</h2>
          <p data-pd-since="" data-date={since}>
            {t('since', 'Prescriptions since {{date}}', { date: sinceText, interpolation: { escapeValue: false } })}
          </p>
        </>
      }
    >
      {load.kind === 'loading' && <p>{t('loadingPrescriptions', 'Loading prescriptions…')}</p>}
      {load.kind === 'error' && (
        <div className="pd-error-box">
          <span data-pd-error="">{t('errorPrescriptions', 'Could not load prescriptions.')}</span>
          <button type="button" data-pd-retry="" onClick={retry}>
            {t('tryAgain', 'Try again')}
          </button>
        </div>
      )}
      {load.kind === 'ready' && (
        <>
          <div className="pd-search">
            <label htmlFor="pd-search">{t('searchLabel', 'Patient name or identifier')}</label>
            <input id="pd-search" type="text" data-pd-search="" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="pd-tabs" role="tablist">
            {TABS.map((which) => (
              <button key={which} type="button" role="tab" className="pd-tab" data-pd-tab={which} data-count={counts[which]} aria-selected={tab === which} onClick={() => setTab(which)}>
                {tabLabels[which]}
                <span className="pd-count">{counts[which]}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <div className="pd-empty" data-pd-empty={tab} data-search={trimmed}>
              {emptyText()}
            </div>
          ) : (
            <table className="pd-table" data-pd-list="prescriptions">
              <thead>
                <tr>
                  <th>{t('colPrescribed', 'Prescribed')}</th>
                  <th>{t('colPatient', 'Patient')}</th>
                  <th>{t('colDrugs', 'Drugs')}</th>
                  <th>{t('colPrescriber', 'Prescriber')}</th>
                  <th>{t('colOrders', 'Orders')}</th>
                  <th>{t('colLastDispensed', 'Last dispensed')}</th>
                  <th>{t('colStatus', 'Status')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => {
                  const statuses = p.orders.map((o) => orderStatus(o, date, settings));
                  const status = prescriptionStatus(statuses);
                  const counts = orderCounts(statuses);
                  const last = lastDispensed(p);
                  const parts = [
                    counts.toDispense > 0 ? t('countToDispense', '{{n}} to dispense', { n: counts.toDispense }) : '',
                    counts.paused > 0 ? t('countPaused', '{{n}} paused', { n: counts.paused }) : '',
                    counts.done > 0 ? t('countDone', '{{n}} done', { n: counts.done }) : '',
                  ].filter((x) => x !== '');
                  return (
                    <tr
                      key={p.encounterUuid}
                      data-pd-prescription=""
                      data-encounter-uuid={p.encounterUuid}
                      data-patient-uuid={p.patient.uuid}
                      data-identifier={p.patient.identifier}
                      data-prescribed-at={p.prescribedAt.slice(0, 16)}
                      data-status={status}
                      data-to-dispense={counts.toDispense}
                      data-paused={counts.paused}
                      data-done={counts.done}
                      data-last-dispensed-at={last ? last.at.slice(0, 16) : ''}
                    >
                      <td>{dayTime(t, p.prescribedAt)}</td>
                      <td>
                        {p.patient.name}
                        <span className="pd-quiet">{p.patient.identifier}</span>
                      </td>
                      <td>{drugNames(p).join('; ')}</td>
                      <td>{prescriberNames(p).join(', ')}</td>
                      <td>{parts.join(' · ')}</td>
                      <td>
                        {last ? dayTime(t, last.at) : '—'}
                        {last?.by && <span className="pd-quiet">{last.by}</span>}
                      </td>
                      <td>
                        <PrescriptionStatusTag status={status} />
                      </td>
                      <td>
                        <button type="button" data-pd-open="" onClick={() => setPanel({ kind: 'prescription', prescription: p })}>
                          {t('open', 'Open')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </>
      )}
    </Shell>
  );
}
