// "Bills" in the patient chart: what the patient owes, their bills and "New bill". The patient is the chart's patient
// as the framework gives them. The rules are the pure functions of src/clinical/; every read and save is the data folder's.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { usePatient, useSession } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { billFigures } from '../clinical/bill.ts';
import { patientList, patientTotals } from '../clinical/lists.ts';
import { readPayer } from '../clinical/payer.ts';
import type { Bill } from '../clinical/types.ts';
import { listBillsOfPatient } from '../data/bills.ts';
import { activeVisit } from '../data/visit.ts';
import type { ActiveVisit } from '../data/visit.ts';
import { dayTime, itemsText } from './format.ts';
import { BillPanel, NewBillPanel, PaymentPanel, WaiverPanel } from './panels.tsx';
import { rowAttributes, Shell, StatusTag, useMoney, useSettings } from './workbench.tsx';

interface FhirPatient {
  name?: { given?: string[]; family?: string }[];
  identifier?: { use?: string; value?: string }[];
}

type BillsLoad = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; bills: Bill[] };
type VisitLoad = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; visit: ActiveVisit | null };
type PanelState = { kind: 'new' } | { kind: 'bill' | 'payment' | 'waiver'; bill: Bill } | undefined;

export function ChartPage() {
  const { t } = useTranslation();
  const settings = useSettings();
  const money = useMoney(settings);
  const session = useSession();
  const { patient, patientUuid } = usePatient();
  const [bills, setBills] = useState<BillsLoad>({ kind: 'loading' });
  const [visit, setVisit] = useState<VisitLoad>({ kind: 'loading' });
  const [panel, setPanel] = useState<PanelState>();

  const who = useMemo(() => {
    if (!patient || !patientUuid) return undefined;
    const fhir = patient as FhirPatient;
    const name = fhir.name?.[0];
    const identifier = fhir.identifier?.find((i) => i.use === 'usual') ?? fhir.identifier?.[0];
    return { uuid: patientUuid, name: [...(name?.given ?? []), name?.family ?? ''].join(' ').trim(), identifier: identifier?.value ?? '' };
  }, [patient, patientUuid]);

  const readBills = useCallback(async () => {
    if (!patientUuid) return;
    try {
      setBills({ kind: 'ready', bills: patientList(await listBillsOfPatient(patientUuid)) });
    } catch {
      setBills((previous) => (previous.kind === 'ready' ? previous : { kind: 'error' }));
    }
  }, [patientUuid]);
  const readVisit = useCallback(async () => {
    if (!patientUuid) return;
    try {
      setVisit({ kind: 'ready', visit: await activeVisit(patientUuid) });
    } catch {
      setVisit({ kind: 'error' });
    }
  }, [patientUuid]);
  useEffect(() => {
    void readBills();
    void readVisit();
  }, [readBills, readVisit]);
  const retry = () => {
    setBills({ kind: 'loading' });
    void readBills();
  };

  const close = () => setPanel(undefined);
  const saved = (bill: Bill) => {
    setPanel({ kind: 'bill', bill });
    void readBills();
    void readVisit();
  };

  const state = bills.kind === 'error' ? 'error' : bills.kind === 'ready' && visit.kind !== 'loading' && who ? 'ready' : 'loading';
  const list = bills.kind === 'ready' ? bills.bills : [];
  const totals = patientTotals(list);
  const activeVisitValue = visit.kind === 'ready' ? visit.visit : null;
  const payer = activeVisitValue ? readPayer(activeVisitValue.attributes, settings) : null;

  let payerLine: React.ReactNode = null;
  if (visit.kind === 'error') {
    payerLine = <p data-bl-visit-error="">{t('visitError', "Could not read this patient's visit.")}</p>;
  } else if (visit.kind === 'ready') {
    if (!payer) {
      payerLine = (
        <>
          <p data-bl-payer="" data-kind="noVisit" data-scheme="" data-member-number="">
            {t('noActiveVisit', 'No active visit')}
          </p>
          <p data-bl-no-visit="">{t('noVisitSentence', 'A bill is raised in a visit. Start a visit for this patient to raise a bill.')}</p>
        </>
      );
    } else {
      const text =
        payer.kind === 'cash'
          ? t('payerLineCash', 'Payer: Cash')
          : payer.kind === 'insurance'
            ? t('payerLineInsurance', 'Payer: Insurance · {{scheme}} · member {{member}}', { scheme: payer.scheme ?? '', member: payer.memberNumber ?? '', interpolation: { escapeValue: false } })
            : t('payerLineNotSet', 'Payer: not set');
      payerLine = (
        <p data-bl-payer="" data-kind={payer.kind} data-scheme={payer.kind === 'insurance' ? (payer.scheme ?? '') : ''} data-member-number={payer.kind === 'insurance' ? (payer.memberNumber ?? '') : ''}>
          {text}
        </p>
      );
    }
  }

  let panelView: React.ReactNode = null;
  if (panel && state === 'ready') {
    if (panel.kind === 'new' && who && activeVisitValue) {
      panelView = <NewBillPanel key="new" patient={who} visit={activeVisitValue} settings={settings} onCreated={saved} onClose={close} />;
    } else if (panel.kind === 'bill') {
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
    } else if (panel.kind === 'waiver') {
      panelView = (
        <WaiverPanel key={`waive-${panel.bill.uuid}`} bill={panel.bill} settings={settings} approverUuid={session?.user?.uuid ?? ''} onSaved={saved} onChanged={() => void readBills()} onClose={close} />
      );
    }
  }

  return (
    <Shell page="chart" state={state} panel={panelView} top={<h2>{t('chartTitle', 'Bills')}</h2>}>
      {state === 'loading' && <p>{t('loadingBills', 'Loading bills…')}</p>}
      {state === 'error' && (
        <div className="bl-error-box">
          <span data-bl-error="">{t('errorPatient', "Could not load this patient's bills.")}</span>
          <button type="button" data-bl-retry="" onClick={retry}>
            {t('tryAgain', 'Try again')}
          </button>
        </div>
      )}
      {state === 'ready' && (
        <>
          <div className="bl-totals">
            <div className="bl-total">
              <small>{t('balanceOwing', 'Balance owing')}</small>
              <strong data-bl-owing="" data-value={totals.owing} className={totals.owing > 0 ? 'bl-red' : undefined}>
                {money(totals.owing)}
              </strong>
            </div>
            <div className="bl-total">
              <small>{t('unpaidBills', 'Unpaid bills')}</small>
              <strong data-bl-unpaid="" data-value={totals.unpaid}>
                {totals.unpaid}
              </strong>
            </div>
          </div>
          {payerLine}
          {activeVisitValue && (
            <p>
              <button type="button" className="bl-primary" data-bl-new-bill="" onClick={() => setPanel({ kind: 'new' })}>
                {t('newBill', 'New bill')}
              </button>
            </p>
          )}
          {list.length === 0 ? (
            <div className="bl-empty" data-bl-empty="patient">
              {t('emptyPatient', 'No bill for this patient.')}
            </div>
          ) : (
            <table className="bl-table" data-bl-list="patient">
              <thead>
                <tr>
                  <th>{t('colDate', 'Date')}</th>
                  <th>{t('colReceipt', 'Receipt')}</th>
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
                {list.map((bill) => {
                  const f = billFigures(bill);
                  return (
                    <tr key={bill.uuid} {...rowAttributes(bill)}>
                      <td>{dayTime(t, bill.createdAt)}</td>
                      <td>{bill.receiptNumber}</td>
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
