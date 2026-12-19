// What the mortuary page and the chart page share: the clock, the settings, the band, the shell and the row
// attributes. It calls only the data folder and the pure functions.
import React, { useCallback, useEffect, useState } from 'react';
import { useConfig, useSession } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { stayBand, daysHeld } from '../clinical/stay.ts';
import { formatLocal, minutesBetween } from '../clinical/time.ts';
import type { Body } from '../clinical/types.ts';
import { listBodies, resetMock } from '../data/mortuary.ts';
import type { Settings } from '../settings.ts';
import { styles } from './styles.ts';

/** The clinic's clock, read again every minute while a page is open. */
export function useNow(): string {
  const [now, setNow] = useState(() => formatLocal(new Date()));
  useEffect(() => {
    const timer = setInterval(() => setNow(formatLocal(new Date())), 60000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function useMortuary() {
  const settings = useConfig() as Settings;
  const session = useSession();
  const user = session?.user?.person?.display ?? session?.user?.display ?? '';
  const now = useNow();
  const [bodies, setBodies] = useState<Body[] | undefined>();
  const refresh = useCallback(async () => {
    setBodies(await listBodies());
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const options = () => ({ by: user, now: formatLocal(new Date()), settings });
  return { settings, user, now, bodies, refresh, options };
}

export function Band({ text, onReset }: { text: string; onReset: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="mg-band" data-mg-mocked="">
      <span>
        <strong>{t('mockedLead', 'Mocked data.')}</strong> {text}
      </span>
      <button type="button" data-mg-reset="" onClick={onReset}>
        {t('reset', 'Reset mocked list')}
      </button>
    </div>
  );
}

export async function resetAndRefresh(refresh: () => Promise<void>, closePanel: () => void) {
  await resetMock();
  closePanel();
  await refresh();
}

export function Shell({ page, state, top, children, panel }: { page: 'list' | 'chart'; state: 'loading' | 'ready' | 'error'; top: React.ReactNode; children: React.ReactNode; panel: React.ReactNode }) {
  return (
    <div className="mg" data-mg="" data-page={page} data-state={state}>
      <style>{styles}</style>
      {top}
      <div className="mg-layout">
        <div className="mg-main">{children}</div>
        {panel}
      </div>
    </div>
  );
}

/** The attributes of a body's row (spec, "Rows"). */
export function rowAttributes(b: Body, now: string): Record<string, string> {
  const days = b.status === 'admitted' && b.admittedAt ? daysHeld(b.admittedAt, now) : b.status === 'released' && b.admittedAt && b.releasedAt ? daysHeld(b.admittedAt, b.releasedAt) : null;
  return {
    'data-mg-body': '',
    'data-id': b.id,
    'data-status': b.status,
    'data-patient-key': b.deceased.key,
    'data-death-at': b.deathAt ?? '',
    'data-place': b.placeOfDeathId ?? '',
    'data-notified-at': b.notifiedAt,
    'data-admitted-at': b.admittedAt ?? '',
    'data-released-at': b.releasedAt ?? '',
    'data-compartment': b.compartmentId ?? '',
    'data-tag': b.tagNumber ?? '',
    'data-police': b.policeCase ? 'true' : 'false',
    'data-days': days === null ? '' : String(days),
    'data-band': b.status === 'admitted' && days !== null ? stayBand(days) : '',
    'data-waited-minutes': b.status === 'awaiting' ? String(minutesBetween(b.notifiedAt, now)) : '',
    'data-collector': b.collector?.name ?? '',
  };
}
