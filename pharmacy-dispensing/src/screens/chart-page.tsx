// "Dispensing" in the patient chart: the patient's drug orders and the record of dispensing. Read only.
// The patient is the chart's patient as the framework gives them.
import React, { useCallback, useEffect, useState } from 'react';
import { usePatient } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { orderFigures, orderStatus } from '../clinical/order.ts';
import { chartEvents, chartOrders } from '../clinical/prescription.ts';
import type { Order } from '../clinical/types.ts';
import { listPatientOrders } from '../data/prescriptions.ts';
import { dayTime, drugLabel, today, withUnit } from './format.ts';
import { eventAttributes, OrderStatusTag, orderAttributes, Shell, useEventText, useSettings } from './shell.tsx';
import { dosageText } from '../clinical/dosage.ts';

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; orders: Order[] };

export function ChartPage() {
  const { t } = useTranslation();
  const settings = useSettings();
  const text = useEventText();
  const { patientUuid } = usePatient();
  const [date] = useState(today);
  const [load, setLoad] = useState<Load>({ kind: 'loading' });

  const read = useCallback(async () => {
    if (!patientUuid) return;
    try {
      setLoad({ kind: 'ready', orders: await listPatientOrders(patientUuid) });
    } catch {
      setLoad({ kind: 'error' });
    }
  }, [patientUuid]);
  useEffect(() => {
    void read();
  }, [read]);
  const retry = () => {
    setLoad({ kind: 'loading' });
    void read();
  };

  const orders = load.kind === 'ready' ? chartOrders(load.orders) : [];
  const events = load.kind === 'ready' ? chartEvents(load.orders) : [];

  return (
    <Shell page="chart" state={load.kind} top={<h2>{t('pageTitle', 'Dispensing')}</h2>}>
      {load.kind === 'loading' && <p>{t('loadingChart', "Loading this patient's dispensing…")}</p>}
      {load.kind === 'error' && (
        <div className="pd-error-box">
          <span data-pd-error="">{t('errorChart', "Could not load this patient's dispensing.")}</span>
          <button type="button" data-pd-retry="" onClick={retry}>
            {t('tryAgain', 'Try again')}
          </button>
        </div>
      )}
      {load.kind === 'ready' && (
        <>
          <h3>{t('ordersHeading', 'Orders')}</h3>
          {orders.length === 0 ? (
            <div className="pd-empty" data-pd-empty="orders">
              {t('noOrders', 'No drug order for this patient.')}
            </div>
          ) : (
            <table className="pd-table" data-pd-list="orders">
              <thead>
                <tr>
                  <th>{t('colPrescribed', 'Prescribed')}</th>
                  <th>{t('colDrug', 'Drug')}</th>
                  <th>{t('colDosage', 'Dosage')}</th>
                  <th>{t('ordered', 'Ordered')}</th>
                  <th>{t('dispensed', 'Dispensed')}</th>
                  <th>{t('left', 'Left')}</th>
                  <th>{t('colStatus', 'Status')}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const f = orderFigures(order);
                  const status = orderStatus(order, date, settings);
                  const ordered =
                    f.refills > 0
                      ? t('orderedPlusRefills', '{{each}} + {{n}} {{word}}', {
                          each: withUnit(f.perFill, order),
                          n: f.refills,
                          word: f.refills === 1 ? t('refill', 'refill') : t('refills', 'refills'),
                          interpolation: { escapeValue: false },
                        })
                      : withUnit(f.perFill, order);
                  return (
                    <tr key={order.uuid} data-pd-order-row="" data-prescribed-at={order.prescribedAt.slice(0, 16)} {...orderAttributes(order, status)}>
                      <td>{dayTime(t, order.prescribedAt)}</td>
                      <td>
                        {drugLabel(t, order)}
                        <span className="pd-quiet">{order.orderNumber}</span>
                      </td>
                      <td data-pd-dosage="">{dosageText(order.dosage)}</td>
                      <td>{ordered}</td>
                      <td>{withUnit(f.dispensed, order)}</td>
                      <td>{withUnit(f.left, order)}</td>
                      <td>
                        <OrderStatusTag status={status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <h3>{t('recordHeading', 'Record of dispensing')}</h3>
          {events.length === 0 ? (
            <div className="pd-empty" data-pd-empty="events">
              {t('nothingDispensed', 'Nothing dispensed yet.')}
            </div>
          ) : (
            <table className="pd-table" data-pd-list="events">
              <thead>
                <tr>
                  <th>{t('colWhen', 'When')}</th>
                  <th>{t('colWhat', 'What')}</th>
                  <th>{t('colDrug', 'Drug')}</th>
                  <th>{t('colQuantity', 'Quantity')}</th>
                  <th>{t('colDetail', 'Detail')}</th>
                  <th>{t('colBy', 'By')}</th>
                  <th>{t('colWhere', 'Where')}</th>
                </tr>
              </thead>
              <tbody>
                {events.map(({ event, order }) => (
                  <tr key={event.uuid} {...eventAttributes(event, order)}>
                    <td>{dayTime(t, event.at)}</td>
                    <td>{text.what(event)}</td>
                    <td>{event.drug?.name ?? order.drug?.name ?? order.concept?.name ?? ''}</td>
                    <td>{event.kind === 'dispensed' ? text.quantity(event, order) : ''}</td>
                    <td>{event.kind === 'dispensed' ? text.detail(event, order) : (event.reason?.name ?? '')}</td>
                    <td>{event.by ?? ''}</td>
                    <td>{event.location ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </Shell>
  );
}
