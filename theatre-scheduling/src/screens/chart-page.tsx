// "Theatre bookings" in the patient chart: the patient's bookings and "Book theatre". The patient is the chart's
// patient as the framework gives them; nothing is read from or saved to the patient's record.
import React, { useMemo } from 'react';
import { usePatient } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { patientList } from '../clinical/list.ts';
import { ageInYears } from '../clinical/time.ts';
import type { BookedPatient } from '../clinical/types.ts';
import { SEX } from './format.ts';
import { BookingTable } from './rows.tsx';
import { Band, Shell, useWorkbench } from './workbench.tsx';

interface FhirPatient {
  id?: string;
  gender?: string;
  birthDate?: string;
  name?: { given?: string[]; family?: string }[];
  identifier?: { use?: string; value?: string }[];
}

function toPatient(patient: FhirPatient | null | undefined, patientUuid: string | undefined, today: string): BookedPatient | undefined {
  if (!patient || !patientUuid) return undefined;
  const name = patient.name?.[0];
  const identifier = patient.identifier?.find((i) => i.use === 'usual') ?? patient.identifier?.[0];
  return {
    key: patientUuid,
    uuid: patientUuid,
    name: [...(name?.given ?? []), name?.family ?? ''].join(' ').trim(),
    identifier: identifier?.value ?? '',
    sex: SEX[patient.gender ?? 'unknown'] ?? 'U',
    age: ageInYears(patient.birthDate, today),
  };
}

export function ChartPage() {
  const { t } = useTranslation();
  const { patient, patientUuid } = usePatient();
  const todayOf = (now: string) => now.slice(0, 10);
  const holder = React.useRef<BookedPatient | undefined>(undefined);
  const { now, bookings, lookups, onAction, reset, panelView, setPanel } = useWorkbench(() => holder.current);
  const who = useMemo(() => toPatient(patient as FhirPatient | undefined, patientUuid, todayOf(now)), [patient, patientUuid, now]);
  holder.current = who;
  const ready = bookings !== undefined && who !== undefined;
  const list = ready ? patientList(bookings, who.key) : { open: [], closed: [] };
  const empty = ready && list.open.length === 0 && list.closed.length === 0;

  return (
    <Shell
      page="chart"
      state={ready ? 'ready' : 'loading'}
      panel={panelView}
      top={
        <>
          <div className="ts-head">
            <h2>{t('chartTitle', 'Theatre bookings')}</h2>
            <button type="button" className="ts-primary" data-ts-book="" disabled={!who} onClick={() => setPanel({ kind: 'book' })}>
              {t('bookTheatre', 'Book theatre')}
            </button>
          </div>
          <Band text={t('bandChart', "Bookings are kept only in this browser tab. Nothing is saved to this patient's record.")} onReset={() => void reset()} />
        </>
      }
    >
      {empty && (
        <p data-ts-empty="">{t('noPatientBooking', 'No theatre booking for this patient.')}</p>
      )}
      {list.open.length > 0 && (
        <>
          <h3>{t('openList', 'Booked or in theatre')}</h3>
          <BookingTable bookings={list.open} variant="chart" now={now} lookups={lookups} onAction={onAction} attribute={{ 'data-ts-patient-list': 'open' }} />
        </>
      )}
      {list.closed.length > 0 && (
        <>
          <h3>{t('closedList', 'Done, postponed or cancelled')}</h3>
          <BookingTable bookings={list.closed} variant="chart" now={now} lookups={lookups} onAction={onAction} attribute={{ 'data-ts-patient-list': 'closed' }} />
        </>
      )}
    </Shell>
  );
}
