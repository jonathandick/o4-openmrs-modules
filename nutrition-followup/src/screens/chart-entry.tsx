// The "Nutrition" entry in the patient chart's left menu, shown for every patient. The address
// word is the one in routes.json.
import React from 'react';
import { createDashboard } from '@openmrs/esm-framework';

const Link = createDashboard({ path: 'nutrition', title: 'Nutrition' });

export function ChartEntry({ basePath }: { basePath: string }) {
  return <Link basePath={basePath} />;
}
