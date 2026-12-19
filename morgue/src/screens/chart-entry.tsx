// The "Mortuary" entry in the patient chart's left menu, shown for every patient.
import React from 'react';
import { createDashboard } from '@openmrs/esm-framework';

const Link = createDashboard({ path: 'mortuary', title: 'Mortuary' });

export function ChartEntry({ basePath }: { basePath: string }) {
  return <Link basePath={basePath} />;
}
