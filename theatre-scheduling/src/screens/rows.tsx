// One booking as a row, on the theatre list and in the patient chart. It works out nothing clinical:
// the flag, the actions and the end of the slot come from `src/clinical/`.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { slotOf } from '../clinical/booking.ts';
import { bookingFlag } from '../clinical/flags.ts';
import { actionsFor } from '../clinical/status.ts';
import { formatDuration } from '../clinical/time.ts';
import type { Booking, OfferedAction, Option } from '../clinical/types.ts';
import type { Settings } from '../settings.ts';
import { label, longDay, personLine, shortDay } from './format.ts';

export interface Lookups {
  settings: Settings;
  surgeons: Option[];
}

const TONE: Record<Booking['status'], string> = { booked: 'grey', inTheatre: 'blue', done: 'green', postponed: 'amber', cancelled: 'red' };
const ACTION_ATTRIBUTE: Record<Exclude<OfferedAction, never>, string> = {
  intoTheatre: 'data-ts-into-theatre',
  outOfTheatre: 'data-ts-out-of-theatre',
  postpone: 'data-ts-postpone',
  cancel: 'data-ts-cancel',
  rebook: 'data-ts-rebook',
  view: 'data-ts-view',
};

export function StatusCell({ booking, now, lookups, withRebook }: { booking: Booking; now: string; lookups: Lookups; withRebook: boolean }) {
  const { t } = useTranslation();
  const flag = bookingFlag(booking, { now, lateStartMinutes: lookups.settings.lateStartMinutes });
  const name = t(`status_${booking.status}`, { booked: 'Booked', inTheatre: 'In theatre', done: 'Done', postponed: 'Postponed', cancelled: 'Cancelled' }[booking.status]);
  let detail = '';
  if (booking.status === 'done') detail = t('inOut', 'in {{in}} · out {{out}}', { in: booking.inAt?.slice(11, 16), out: booking.outAt?.slice(11, 16) });
  if (booking.status === 'inTheatre') detail = t('since', 'since {{time}}', { time: booking.inAt?.slice(11, 16) });
  if (booking.status === 'postponed' || booking.status === 'cancelled') detail = label(lookups.settings.stopReasons, booking.reasonId);
  return (
    <>
      <span className="ts-tag" data-tone={TONE[booking.status]}>
        {name}
      </span>
      {detail && <div className="ts-quiet">{detail}</div>}
      {withRebook && booking.rebookedFrom && <div className="ts-quiet">{t('rebookedFrom', 'rebooked from {{id}}', { id: booking.rebookedFrom })}</div>}
      {withRebook && booking.rebookedAs && <div className="ts-quiet">{t('rebookedAs', 'rebooked as {{id}}', { id: booking.rebookedAs })}</div>}
      {flag.flag === 'over' && <div className="ts-red">{t('flagOver', 'over by {{duration}}', { duration: formatDuration(flag.minutes ?? 0) })}</div>}
      {flag.flag === 'late' && <div className="ts-amber">{t('flagLate', 'late by {{duration}}', { duration: formatDuration(flag.minutes ?? 0) })}</div>}
      {flag.flag === 'open' && <div className="ts-amber">{t('flagOpen', 'left open since {{day}}', { day: shortDay(t, booking.date) })}</div>}
    </>
  );
}

export function Actions({ booking, today, onAction }: { booking: Booking; today: string; onAction: (action: OfferedAction, booking: Booking) => void }) {
  const { t } = useTranslation();
  const names: Record<OfferedAction, string> = {
    intoTheatre: t('actionInto', 'Into theatre'),
    outOfTheatre: t('actionOut', 'Out of theatre'),
    postpone: t('actionPostpone', 'Postpone'),
    cancel: t('actionCancel', 'Cancel'),
    rebook: t('actionRebook', 'Rebook'),
    view: t('actionView', 'View'),
  };
  return (
    <>
      {actionsFor(booking, today).map((action) => {
        const attribute = { [ACTION_ATTRIBUTE[action]]: '' };
        return (
          <button key={action} type="button" {...attribute} onClick={() => onAction(action, booking)}>
            {names[action]}
          </button>
        );
      })}
    </>
  );
}

export function BookingRow({
  booking,
  variant,
  now,
  lookups,
  onAction,
}: {
  booking: Booking;
  variant: 'list' | 'chart';
  now: string;
  lookups: Lookups;
  onAction: (action: OfferedAction, booking: Booking) => void;
}) {
  const { t } = useTranslation();
  const today = now.slice(0, 10);
  const slot = slotOf(booking);
  const flag = bookingFlag(booking, { now, lateStartMinutes: lookups.settings.lateStartMinutes });
  const surgeon = label(lookups.surgeons, booking.surgeonId);
  const anaesthesia = label(lookups.settings.anaesthesiaTypes, booking.anaesthesiaId);
  const procedure = label(lookups.settings.procedures, booking.procedureId);
  const priority = booking.priority === 'emergency' ? t('emergency', 'Emergency') : t('elective', 'Elective');
  const times = `${booking.start}–${slot.end.slice(11, 16)}`;
  const theatre = lookups.settings.theatres.find((x) => x.id === booking.theatreId)?.name ?? booking.theatreId;
  const attributes = {
    'data-ts-booking': '',
    'data-id': booking.id,
    'data-date': booking.date,
    'data-theatre': booking.theatreId,
    'data-start': booking.start,
    'data-end': slot.end.slice(11, 16),
    'data-duration': String(booking.durationMinutes),
    'data-status': booking.status,
    'data-priority': booking.priority,
    'data-flag': flag.flag ?? '',
    'data-flag-minutes': flag.minutes === null ? '' : String(flag.minutes),
    'data-in-at': booking.inAt ?? '',
    'data-out-at': booking.outAt ?? '',
    'data-stopped-at': booking.stoppedAt ?? '',
    'data-reason': booking.reasonId ?? '',
    'data-rebooked-as': booking.rebookedAs ?? '',
    'data-rebooked-from': booking.rebookedFrom ?? '',
    'data-patient-key': booking.patient.key,
  };
  const procedureCell = (
    <>
      <div className="ts-struck">{procedure}</div>
      <div className={booking.priority === 'emergency' ? 'ts-red' : 'ts-quiet'}>
        {priority}
        {variant === 'chart' ? ` · ${booking.id}` : ''}
      </div>
    </>
  );
  const surgeonCell = (
    <>
      <div>{surgeon}</div>
      <div className="ts-quiet">{anaesthesia}</div>
    </>
  );
  return (
    <tr {...attributes}>
      {variant === 'list' ? (
        <>
          <td>
            <div className="ts-struck">{times}</div>
            <div className="ts-quiet">{t('expectedMinutes', '{{minutes}} min', { minutes: booking.durationMinutes })}</div>
          </td>
          <td>
            <div>{booking.patient.name}</div>
            <div className="ts-quiet">{personLine(t, booking.patient)}</div>
          </td>
          <td>{procedureCell}</td>
          <td>{surgeonCell}</td>
        </>
      ) : (
        <>
          <td>
            <div className="ts-struck">{longDay(t, booking.date)}</div>
            <div className="ts-struck ts-quiet">{times}</div>
          </td>
          <td>{theatre}</td>
          <td>{procedureCell}</td>
          <td>{surgeonCell}</td>
        </>
      )}
      <td>
        <StatusCell booking={booking} now={now} lookups={lookups} withRebook />
      </td>
      <td>
        <div className="ts-buttons">
          <Actions booking={booking} today={today} onAction={onAction} />
        </div>
      </td>
    </tr>
  );
}

export function BookingTable({
  title,
  bookings,
  variant,
  now,
  lookups,
  onAction,
  attribute,
}: {
  title?: string;
  bookings: Booking[];
  variant: 'list' | 'chart';
  now: string;
  lookups: Lookups;
  onAction: (action: OfferedAction, booking: Booking) => void;
  attribute: Record<string, string>;
}) {
  const { t } = useTranslation();
  return (
    <table className={`ts-table ts-${variant}`} {...attribute}>
      {title && <caption>{title}</caption>}
      <thead>
        <tr>
          {variant === 'list' ? (
            <>
              <th>{t('colTime', 'Time')}</th>
              <th>{t('colPatient', 'Patient')}</th>
              <th>{t('colProcedure', 'Procedure')}</th>
              <th>{t('colSurgeon', 'Surgeon and anaesthesia')}</th>
            </>
          ) : (
            <>
              <th>{t('colDayTime', 'Day and time')}</th>
              <th>{t('colTheatre', 'Theatre')}</th>
              <th>{t('colProcedure', 'Procedure')}</th>
              <th>{t('colSurgeon', 'Surgeon and anaesthesia')}</th>
            </>
          )}
          <th>{t('colStatus', 'Status')}</th>
          <th>{t('colActions', 'Actions')}</th>
        </tr>
      </thead>
      <tbody>
        {bookings.map((b) => (
          <BookingRow key={b.id} booking={b} variant={variant} now={now} lookups={lookups} onAction={onAction} />
        ))}
      </tbody>
    </table>
  );
}
