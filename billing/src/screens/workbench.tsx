// What the cashier page and the chart page share: the settings, the shell, the status tag and the row attributes.
// It calls only the data folder's settings hook and the pure functions.
import React from 'react';
import { useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { billFigures } from '../clinical/bill.ts';
import type { Bill, Payer, Status } from '../clinical/types.ts';
import { formatMoney } from '../clinical/money.ts';
import { setPayerSettings } from '../data/bills.ts';
import type { Settings } from '../settings.ts';
import { styles } from './styles.ts';

export function useSettings(): Settings {
  const settings = useConfig() as Settings;
  setPayerSettings(settings);
  return settings;
}

export function useMoney(settings: Settings) {
  return (minor: number) => formatMoney(minor, settings.currency);
}

export function Shell({
  page,
  state,
  top,
  children,
  panel,
}: {
  page: 'cashier' | 'chart';
  state: 'loading' | 'ready' | 'error';
  top: React.ReactNode;
  children: React.ReactNode;
  panel: React.ReactNode;
}) {
  return (
    <div className="bl" data-bl="" data-page={page} data-state={state}>
      <style>{styles}</style>
      {top}
      <div className="bl-layout">
        <div className="bl-main">{children}</div>
        {panel}
      </div>
    </div>
  );
}

export function StatusTag({ status, backendStatus }: { status: Status; backendStatus?: string }) {
  const { t } = useTranslation();
  const text: Record<Status, string> = {
    pending: t('statusPending', 'Pending'),
    partlyPaid: t('statusPartlyPaid', 'Partly paid'),
    paid: t('statusPaid', 'Paid'),
    waived: t('statusWaived', 'Waived'),
  };
  return (
    <span className="bl-tag" data-status={status} data-bl-bill-status={backendStatus === undefined ? undefined : ''} data-backend-status={backendStatus}>
      {text[status]}
    </span>
  );
}

/** The attributes of a bill's row (spec, "Rows"). */
export function rowAttributes(bill: Bill): Record<string, string> {
  const f = billFigures(bill);
  return {
    'data-bl-bill': '',
    'data-uuid': bill.uuid,
    'data-receipt': bill.receiptNumber,
    'data-patient-uuid': bill.patient.uuid,
    'data-created-at': bill.createdAt,
    'data-payer': bill.payer ? bill.payer.kind : 'noVisit',
    'data-total': String(f.total),
    'data-paid': String(f.paid),
    'data-waived': String(f.waived),
    'data-balance': String(f.balance),
    'data-status': f.status,
    'data-backend-status': bill.backendStatus,
  };
}

export function PayerCell({ payer }: { payer: Payer | null }) {
  const { t } = useTranslation();
  if (!payer) return <>{t('payerNoVisit', 'No visit')}</>;
  if (payer.kind === 'notSet') return <>{t('payerNotSetCell', 'Not set')}</>;
  if (payer.kind === 'cash') return <>{t('payerCash', 'Cash')}</>;
  return (
    <>
      {t('payerInsurance', 'Insurance')}
      {payer.scheme && <span className="bl-quiet">{payer.scheme}</span>}
    </>
  );
}
