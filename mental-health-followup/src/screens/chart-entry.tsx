// The "Mental health" entry in the patient chart's left menu, shown for every patient.
import React from 'react';
import { createDashboard } from '@openmrs/esm-framework';

const Link = createDashboard({ path: 'mental-health', title: 'Mental health' });

export function ChartEntry({ basePath }: { basePath: string }) {
  return <Link basePath={basePath} />;
}
