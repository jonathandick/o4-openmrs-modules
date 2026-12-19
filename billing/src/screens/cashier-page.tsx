// The Cashier page: today's bills with totals, five tabs and a side panel. This file decides what is shown; the
// rules are the pure functions of src/clinical/ and every read and save is the data folder's.
import React, { useCallback, useEffect, useState } from 'react';
import { useSession } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { billFigures } from '../clinical/bill.ts';
import { dayList, dayTotals, filterByStatus } from '../clinical/lists.ts';
import type { Tab } from '../clinical/lists.ts';
import type { Bill } from '../clinical/types.ts';
import { listBillsOfDay } from '../data/bills.ts';
import { dayTime, itemsText, longDay, today } from './format.ts';
import { BillPanel, PaymentPanel, WaiverPanel } from './panels.tsx';
import { PayerCell, rowAttributes, Shell, StatusTag, useMoney, useSettings } from './workbench.tsx';

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; bills: Bill[] };
type PanelState = { kind: 'bill' | 'payment' | 'waiver'; bill: Bill } | undefined;

const TABS: Tab[] = ['all', 'pending', 'partlyPaid', 'paid', 'waived'];

export function CashierPage() {
  const { t } = useTranslation();
  const settings = useSettings();
  const money = useMoney(settings);
  const session = useSession();
  const [date] = useState(today);
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [tab, setTab] = useState<Tab>('all');
  const [panel, setPanel] = useState<PanelState>();

  const read = useCallback(async () => {
    try {
      setLoad({ kind: 'ready', bills: dayList(await listBillsOfDay(date)) });
    } catch {
      setLoad((previous) => (previous.kind === 'ready' ? previous : { kind: 'error' }));
    }
  }, [date]);
  useEffect(() => {
    void read();
  }, [read]);
  const retry = () => {
    setLoad({ kind: 'loading' });
    void read();
  };

  const tabLabels: Record<Tab, string> = {
    all: t('tabAll', 'All'),
    pending: t('statusPending', 'Pending'),
    partlyPaid: t('statusPartlyPaid', 'Partly paid'),
    paid: t('statusPaid', 'Paid'),
    waived: t('statusWaived', 'Waived'),
  };
  const emptyText = (which: Tab) =>
    which === 'all'
      ? t('emptyAll', 'No bill today.')
      : t('emptyStatus', 'No {{status}} bill today.', { status: tabLabels[which].toLowerCase(), interpolation: { escapeValue: false } });

  const close = () => setPanel(undefined);
  const saved = (bill: Bill) => {
    setPanel({ kind: 'bill', bill });
    void read();
  };

  let panelView: React.ReactNode = null;
  if (panel) {
    if (panel.kind === 'bill') {
      panelView = (
        <BillPanel
          key={`bill-${panel.bill.uuid}-${panel.bill.payments.length}-${panel.bill.waiver?.status ?? ''}`}
          bill={panel.bill}
          settings={settings}
          onPayment={() => setPanel({ kind: 'payment', bill: panel.bill })}
          onWaive={() => setPanel({ kind: 'waiver', bill: panel.bill })}
          onClose={close}
        />
      );
    } else if (panel.kind === 'payment') {
      panelView = <PaymentPanel key={`pay-${panel.bill.uuid}`} bill={panel.bill} settings={settings} onSaved={saved} onClose={close} />;
    } else {
      panelView = (
        <WaiverPanel
          key={`waive-${panel.bill.uuid}`}
          bill={panel.bill}
          settings={settings}
          approverUuid={session?.user?.uuid ?? ''}
          onSaved={saved}
          onChanged={() => void read()}
          onClose={close}
        />
      );
    }
  }

  const bills = load.kind === 'ready' ? load.bills : [];
  const totals = dayTotals(bills);
  const shown = filterByStatus(bills, tab);
  const counts: Record<Tab, number> = { all: totals.bills, ...totals.byStatus };

  const total = (key: 'bills' | 'billed' | 'collected' | 'waived' | 'outstanding', labelText: string) => (
    <div className="bl-total" data-bl-total={key} data-value={totals[key]}>
      <small>{labelText}</small>
      <strong>{key === 'bills' ? totals.bills : money(totals[key])}</strong>
    </div>
  );

  return (
    <Shell
      page="cashier"
      state={load.kind}
      panel={panelView}
      top={
        <>
          <h2>{t('cashierTitle', 'Cashier')}</h2>
          <p data-bl-day="" data-date={date}>
            {t('today', 'Today, {{day}}', { day: longDay(t, date), interpolation: { escapeValue: false } })}
          </p>
        </>
      }
    >
      {load.kind === 'loading' && <p>{t('loadingToday', "Loading today's bills…")}</p>}
      {load.kind === 'error' && (
        <div className="bl-error-box">
          <span data-bl-error="">{t('errorToday', "Could not load today's bills.")}</span>
          <button type="button" data-bl-retry="" onClick={retry}>
            {t('tryAgain', 'Try again')}
          </button>
        </div>
      )}
      {load.kind === 'ready' && (
        <>
          <div className="bl-totals">
            {total('bills', t('totalBills', 'Bills'))}
            {total('billed', t('totalBilled', 'Billed'))}
            {total('collected', t('totalCollected', 'Collected'))}
            {total('waived', t('totalWaived', 'Waived'))}
            {total('outstanding', t('totalOutstanding', 'Outstanding'))}
          </div>
          <div className="bl-tabs" role="tablist">
            {TABS.map((which) => (
              <button key={which} type="button" role="tab" className="bl-tab" data-bl-tab={which} data-count={counts[which]} aria-selected={tab === which} onClick={() => setTab(which)}>
                {tabLabels[which]}
                <span className="bl-count">{counts[which]}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <div className="bl-empty" data-bl-empty={tab}>
              {emptyText(tab)}
            </div>
          ) : (
            <table className="bl-table" data-bl-list="day">
              <thead>
                <tr>
                  <th>{t('colTime', 'Time')}</th>
                  <th>{t('colReceipt', 'Receipt')}</th>
                  <th>{t('colPatient', 'Patient')}</th>
                  <th>{t('colPayer', 'Payer')}</th>
                  <th>{t('colItems', 'Items')}</th>
                  <th className="bl-num">{t('colTotal', 'Total')}</th>
                  <th className="bl-num">{t('colPaid', 'Paid')}</th>
                  <th className="bl-num">{t('colWaived', 'Waived')}</th>
                  <th className="bl-num">{t('colBalance', 'Balance')}</th>
                  <th>{t('colStatus', 'Status')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((bill) => {
                  const f = billFigures(bill);
                  return (
                    <tr key={bill.uuid} {...rowAttributes(bill)}>
                      <td>{bill.createdAt.slice(11, 16)}</td>
                      <td>{bill.receiptNumber}</td>
                      <td>
                        {bill.patient.name}
                        <span className="bl-quiet">{bill.patient.identifier}</span>
                      </td>
                      <td>
                        <PayerCell payer={bill.payer} />
                      </td>
                      <td>{itemsText(bill)}</td>
                      <td className="bl-num">{money(f.total)}</td>
                      <td className="bl-num">{money(f.paid)}</td>
                      <td className="bl-num">{money(f.waived)}</td>
                      <td className="bl-num">{money(f.balance)}</td>
                      <td>
                        <StatusTag status={f.status} />
                      </td>
                      <td>
                        <button type="button" data-bl-open="" onClick={() => setPanel({ kind: 'bill', bill })}>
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
