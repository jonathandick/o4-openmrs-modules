// The "Medication administration" entry in the patient chart's left menu, shown for every patient.
import React from 'react';
import { createDashboard } from '@openmrs/esm-framework';

const Link = createDashboard({ path: 'medication-administration', title: 'Medication administration' });

export function ChartEntry({ basePath }: { basePath: string }) {
  return <Link basePath={basePath} />;
}
