// The "Labour care" entry in the patient chart's left menu (amendment 2, rules G1 to G6). It reads
// the patient of the chart it is drawn in and draws nothing for a patient the site hides it for
// (a man, by default). Nothing is drawn until the patient has been read, so the entry is never
// shown for a moment and then taken away (G1); if the patient cannot be read it is shown (G3).
import React from 'react';
import { createDashboard, useConfig, usePatient } from '@openmrs/esm-framework';
import { entryHidden } from '../clinical/chart-entry.ts';
import type { Settings } from '../settings.ts';

const Link = createDashboard({ path: 'labour-care', title: 'Labour care' });

export function ChartEntry({ basePath }: { basePath: string }) {
  const { hideChartEntryFor } = useConfig() as Pick<Settings, 'hideChartEntryFor'>;
  const { patient, error, patientUuid } = usePatient();
  // Still being read: draw nothing yet.
  if (patientUuid && patient === undefined && !error) return null;
  if (entryHidden(patient?.gender, hideChartEntryFor ?? ['male'])) return null;
  return <Link basePath={basePath} />;
}
