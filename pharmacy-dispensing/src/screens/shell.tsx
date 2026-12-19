// What the Dispensing page and the chart page share: the settings, the shell, the tags and the views of orders and events.
// It calls only the pure functions; reads and saves are the data folder's, from the pages and panels.
import React from 'react';
import { useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { isCounted, orderFigures } from '../clinical/order.ts';
import type { PrescriptionStatus } from '../clinical/prescription.ts';
import type { DispenseEvent, Order, OrderStatus } from '../clinical/types.ts';
import type { Settings } from '../settings.ts';
import { dayTime, withUnit } from './format.ts';
import { styles } from './styles.ts';

export function useSettings(): Settings {
  return useConfig() as Settings;
}

export function Shell({
  page,
  state,
  top,
  children,
  panel,
}: {
  page: 'pharmacy' | 'chart';
  state: 'loading' | 'ready' | 'error';
  top: React.ReactNode;
  children: React.ReactNode;
  panel?: React.ReactNode;
}) {
  return (
    <div className="pd" data-pd="" data-page={page} data-state={state}>
      <style>{styles}</style>
      {top}
      <div className="pd-layout">
        <div className="pd-main">{children}</div>
        {panel}
      </div>
    </div>
  );
}

export function useStatusText() {
  const { t } = useTranslation();
  const text: Record<OrderStatus, string> = {
    awaiting: t('statusAwaiting', 'Awaiting'),
    partlyDispensed: t('statusPartlyDispensed', 'Partly dispensed'),
    paused: t('statusPaused', 'Paused'),
    dispensed: t('statusDispensed', 'Dispensed'),
    declined: t('statusDeclined', 'Declined'),
    stopped: t('statusStopped', 'Stopped by prescriber'),
    expired: t('statusExpired', 'Expired'),
  };
  return text;
}

export function OrderStatusTag({ status }: { status: OrderStatus }) {
  const text = useStatusText();
  return (
    <span className="pd-tag" data-status={status}>
      {text[status]}
    </span>
  );
}

export function PrescriptionStatusTag({ status }: { status: PrescriptionStatus }) {
  const { t } = useTranslation();
  const text: Record<PrescriptionStatus, string> = {
    toDispense: t('tabToDispense', 'To dispense'),
    paused: t('tabPaused', 'Paused'),
    done: t('prescriptionDone', 'Done'),
  };
  return (
    <span className="pd-tag" data-status={status}>
      {text[status]}
    </span>
  );
}

/** The attributes of an order's card or row (spec, "The side panel"). */
export function orderAttributes(order: Order, status: OrderStatus): Record<string, string> {
  const f = orderFigures(order);
  return {
    'data-uuid': order.uuid,
    'data-order-number': order.orderNumber,
    'data-drug-uuid': order.drug?.uuid ?? '',
    'data-concept-uuid': order.concept?.uuid ?? '',
    'data-status': status,
    'data-backend-status': order.backendStatus,
    'data-fulfiller-status': order.fulfillerStatus ?? '',
    'data-per-fill': String(f.perFill),
    'data-refills': String(f.refills),
    'data-authorised': String(f.authorised),
    'data-dispensed': String(f.dispensed),
    'data-left': String(f.left),
    'data-unit': order.quantityUnit.code,
  };
}

/** The attributes of an event (spec, "An event"). */
export function eventAttributes(event: DispenseEvent, order: Order): Record<string, string> {
  return {
    'data-pd-event': '',
    'data-uuid': event.uuid,
    'data-order-uuid': event.orderUuid,
    'data-kind': event.kind,
    'data-at': event.at.slice(0, 16),
    'data-drug-uuid': event.drug?.uuid ?? '',
    'data-quantity': event.quantity === null ? '' : String(event.quantity),
    'data-counted': String(isCounted(event, order)),
    'data-substituted': String(event.substitution !== null),
    'data-reason': event.reason?.uuid ?? '',
  };
}

/** What an event says, in the order's terms: the kind, then the drug and quantity or the reason. */
export function useEventText() {
  const { t } = useTranslation();
  const what = (event: DispenseEvent) =>
    event.kind === 'dispensed' ? t('eventDispensed', 'Dispensed') : event.kind === 'paused' ? t('eventPaused', 'Paused') : t('eventDeclined', 'Declined');
  const quantity = (event: DispenseEvent, order: Order) =>
    event.quantity === null ? '' : `${withUnit(event.quantity, { ...order, quantityUnit: { code: event.unitCode ?? '', name: event.unitName ?? '' } })}`;
  const detail = (event: DispenseEvent, order: Order): string => {
    if (event.kind !== 'dispensed') return '';
    const parts: string[] = [];
    if (event.substitution) {
      parts.push(
        t('inPlaceOf', 'In place of {{drug}}', { drug: order.drug?.name ?? order.concept?.name ?? '', interpolation: { escapeValue: false } }),
        ...([event.substitution.typeName, event.substitution.reasonName].filter(Boolean) as string[]),
      );
    }
    if (!isCounted(event, order)) parts.push(t('notCounted', 'Not counted: recorded in another unit'));
    return parts.join(' · ');
  };
  const reasonOrDrug = (event: DispenseEvent, order: Order) =>
    event.kind === 'dispensed' ? [quantity(event, order), event.drug?.name ?? ''].filter(Boolean).join(' · ') : (event.reason?.name ?? '');
  return { what, quantity, detail, reasonOrDrug };
}

/** An order's events, oldest first, as lines (used in the order's card). */
export function EventLines({ order, events }: { order: Order; events: DispenseEvent[] }) {
  const { t } = useTranslation();
  const text = useEventText();
  if (events.length === 0) return <p className="pd-quiet">{t('nothingDispensed', 'Nothing dispensed yet.')}</p>;
  return (
    <div className="pd-events">
      {events.map((event) => {
        const detail = text.detail(event, order);
        return (
          <div key={event.uuid} className="pd-event" {...eventAttributes(event, order)}>
            <div>
              <span className="pd-quiet">{dayTime(t, event.at)}</span>
              {[text.what(event), text.reasonOrDrug(event, order)].filter(Boolean).join(' · ')}
            </div>
            {detail && <div className="pd-quiet">{detail}</div>}
            <div className="pd-quiet">{[event.by, event.location].filter(Boolean).join(' · ')}</div>
          </div>
        );
      })}
    </div>
  );
}
