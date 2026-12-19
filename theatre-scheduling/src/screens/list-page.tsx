// The Theatre list page: one day, one section per theatre. This file decides what is shown; the rules are
// the pure functions of src/clinical/ and every read and change is the data folder's.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { dayList, openEarlier } from '../clinical/list.ts';
import { addDays, formatDuration, isDate } from '../clinical/time.ts';
import { longDay, weekdayName } from './format.ts';
import { BookingTable } from './rows.tsx';
import { Band, Shell, useWorkbench } from './workbench.tsx';

export function ListPage() {
  const { t } = useTranslation();
  const { settings, now, bookings, lookups, onAction, reset, panelView } = useWorkbench(() => undefined);
  const today = now.slice(0, 10);
  const [shown, setShown] = useState<string | undefined>();
  const day = shown ?? today;
  const ready = bookings !== undefined;
  const days = ready ? dayList(bookings, day, { theatres: settings.theatres, electiveDays: settings.electiveDays }) : [];
  const open = ready ? openEarlier(bookings, today) : { count: 0, dates: [] as string[] };

  return (
    <Shell
      page="list"
      state={ready ? 'ready' : 'loading'}
      panel={panelView}
      top={
        <>
          <h2>{t('listTitle', 'Theatre list')}</h2>
          <Band
            text={t('bandList', "This site's backend has no theatre scheduling. Every booking on this page is made up or was made in this browser tab, and is kept only in this tab. Nothing is saved to any patient's record.")}
            onReset={() => void reset()}
          />
        </>
      }
    >
      <div className="ts-days">
        <button type="button" data-ts-prev-day="" onClick={() => setShown(addDays(day, -1))}>
          {t('prevDay', 'Previous day')}
        </button>
        <input
          type="date"
          data-ts-date=""
          aria-label={t('dateLabel', 'Day')}
          value={day}
          onChange={(e) => {
            if (isDate(e.target.value)) setShown(e.target.value);
          }}
        />
        <button type="button" data-ts-next-day="" onClick={() => setShown(addDays(day, 1))}>
          {t('nextDay', 'Next day')}
        </button>
        <button type="button" data-ts-today="" disabled={day === today} onClick={() => setShown(undefined)}>
          {t('today', 'Today')}
        </button>
        <strong>{longDay(t, day)}</strong>
      </div>
      {open.count > 0 && (
        <div className="ts-notice" data-ts-open-notice="" data-count={open.count}>
          {open.count === 1
            ? t('openNoticeOne', '{{count}} booking on an earlier day is still marked Booked: ', { count: open.count })
            : t('openNoticeMany', '{{count}} bookings on earlier days are still marked Booked: ', { count: open.count })}
          {open.dates.map((d, i) => (
            <React.Fragment key={d}>
              {i > 0 && ', '}
              <a
                href="#"
                data-ts-open-date={d}
                onClick={(e) => {
                  e.preventDefault();
                  setShown(d);
                }}
              >
                {longDay(t, d)}
              </a>
            </React.Fragment>
          ))}
          {open.count === 1 ? t('openNoticeEndOne', '. Mark it in theatre, postponed or cancelled.') : t('openNoticeEndMany', '. Mark them in theatre, postponed or cancelled.')}
        </div>
      )}
      {days.map((d) => {
        const theatre = settings.theatres.find((x) => x.id === d.theatreId);
        if (!theatre) return null;
        return (
          <section
            key={d.theatreId}
            className="ts-section"
            data-ts-theatre={d.theatreId}
            data-cases={d.cases}
            data-booked-minutes={d.bookedMinutes}
            data-hours-minutes={d.hoursMinutes}
            data-percent={d.percent === null ? '' : d.percent}
            data-closed={d.closed ? 'true' : 'false'}
          >
            <header>
              <h3>{theatre.name}</h3>
              <span className="ts-quiet">
                {d.closed ? t('closedOn', 'Closed for elective lists on {{weekday}}s', { weekday: weekdayName(t, day) }) : `${theatre.opens}–${theatre.closes}`}
              </span>
              <span className="ts-quiet">{d.cases === 1 ? t('oneCase', '1 case') : t('nCases', '{{count}} cases', { count: d.cases })}</span>
              {!d.closed && (
                <span className="ts-quiet">
                  {t('bookedOf', '{{booked}} of {{hours}} booked ({{percent}} %)', { booked: formatDuration(d.bookedMinutes), hours: formatDuration(d.hoursMinutes), percent: d.percent ?? 0 })}
                </span>
              )}
            </header>
            {d.bookings.length === 0 ? (
              <div className="ts-empty" data-ts-empty="">
                {t('noBooking', 'No booking.')}
              </div>
            ) : (
              <BookingTable bookings={d.bookings} variant="list" now={now} lookups={lookups} onAction={onAction} attribute={{ 'data-ts-list': '' }} />
            )}
          </section>
        );
      })}
    </Shell>
  );
}
