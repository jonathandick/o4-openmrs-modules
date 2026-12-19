// What the theatre list and the chart page share: the band, the side panel and what each action does.
// It calls only the data folder and the pure functions; nothing here reads the mock or the backend.
import React, { useCallback, useEffect, useState } from 'react';
import { useConfig, useSession } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import type { Booking, OfferedAction, Option } from '../clinical/types.ts';
import { formatLocal } from '../clinical/time.ts';
import {
  bookTheatre, cancel, intoTheatre, listBookings, listSurgeons, outOfTheatre, postpone, rebook, resetMock, type BookingInput,
} from '../data/theatre.ts';
import type { Settings } from '../settings.ts';
import { BookPanel, IntoPanel, OutPanel, StopPanel, ViewPanel } from './panels.tsx';
import type { Lookups } from './rows.tsx';
import { styles } from './styles.ts';

/** The clinic's clock, read again every minute while a page is open. */
export function useNow(): string {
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

export type PanelState =
  | { kind: 'book' }
  | { kind: 'rebook'; id: string }
  | { kind: 'intoTheatre' | 'outOfTheatre' | 'postpone' | 'cancel' | 'view'; id: string };

export function useWorkbench(patientForBooking: () => import('../clinical/types.ts').BookedPatient | undefined) {
  const settings = useConfig() as Settings;
  const session = useSession();
  const user = session?.user?.person?.display ?? session?.user?.display ?? '';
  const now = useNow();
  const [bookings, setBookings] = useState<Booking[] | undefined>();
  const [surgeons, setSurgeons] = useState<Option[]>([]);
  const [panel, setPanel] = useState<PanelState | undefined>();

  const refresh = useCallback(async () => {
    setBookings(await listBookings());
  }, []);
  useEffect(() => {
    void refresh();
    void listSurgeons().then((list) => setSurgeons(list.map((s) => ({ id: s.id, label: s.name }))));
  }, [refresh]);

  const lookups: Lookups = { settings, surgeons };
  const onAction = (action: OfferedAction, booking: Booking) => {
    setPanel(action === 'rebook' ? { kind: 'rebook', id: booking.id } : { kind: action, id: booking.id });
  };
  const done = async () => {
    setPanel(undefined);
    await refresh();
  };
  const reset = async () => {
    await resetMock();
    setPanel(undefined);
    await refresh();
  };

  const find = (id: string) => bookings?.find((b) => b.id === id);
  const opts = () => ({ by: user, now: formatLocal(new Date()), settings });
  let panelView: React.ReactNode = null;
  const common = { lookups, now, user, onClose: () => setPanel(undefined) };
  if (panel && bookings) {
    if (panel.kind === 'book') {
      const patient = patientForBooking();
      if (patient) {
        panelView = <BookPanel {...common} patient={patient} bookings={bookings} save={async (input: BookingInput) => { await bookTheatre(input, opts()); await done(); }} />;
      }
    } else {
      const booking = find(panel.id);
      if (booking && panel.kind === 'rebook') {
        panelView = <BookPanel {...common} patient={booking.patient} bookings={bookings} from={booking} save={async (input: BookingInput) => { await rebook(booking.id, input, opts()); await done(); }} />;
      } else if (booking && panel.kind === 'intoTheatre') {
        panelView = <IntoPanel {...common} booking={booking} save={async ({ inAt, signIn }) => { await intoTheatre(booking.id, { inAt, signIn, by: user, now: formatLocal(new Date()) }); await done(); }} />;
      } else if (booking && panel.kind === 'outOfTheatre') {
        panelView = <OutPanel {...common} booking={booking} save={async ({ outAt, note }) => { await outOfTheatre(booking.id, { outAt, note, by: user, now: formatLocal(new Date()) }); await done(); }} />;
      } else if (booking && (panel.kind === 'postpone' || panel.kind === 'cancel')) {
        const act = panel.kind === 'postpone' ? postpone : cancel;
        panelView = <StopPanel {...common} kind={panel.kind} booking={booking} save={async ({ reasonId, note }) => { await act(booking.id, { reasonId, note, by: user, now: formatLocal(new Date()), otherReason: settings.otherReason }); await done(); }} />;
      } else if (booking && panel.kind === 'view') {
        panelView = <ViewPanel {...common} booking={booking} onRebook={(b) => setPanel({ kind: 'rebook', id: b.id })} />;
      }
    }
  }
  return { settings, now, bookings, lookups, onAction, reset, panelView, setPanel };
}

export function Band({ text, onReset }: { text: string; onReset: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="ts-band" data-ts-mocked="">
      <span>
        <strong>{t('mockedLead', 'Mocked data.')}</strong> {text}
      </span>
      <button type="button" data-ts-reset="" onClick={onReset}>
        {t('reset', 'Reset mocked list')}
      </button>
    </div>
  );
}

export function Shell({ page, state, top, children, panel }: { page: 'list' | 'chart'; state: 'loading' | 'ready'; top: React.ReactNode; children: React.ReactNode; panel: React.ReactNode }) {
  return (
    <div className="ts" data-ts="" data-page={page} data-state={state}>
      <style>{styles}</style>
      {top}
      <div className="ts-layout">
        <div className="ts-main">{children}</div>
        {panel}
      </div>
    </div>
  );
}
