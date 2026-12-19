// The dosage as text (spec rule T1).
import { formatQuantity, toHundredths } from './quantity.ts';
import type { Order } from './types.ts';

const UNITS: Record<string, [string, string]> = {
  s: ['second', 'seconds'],
  min: ['minute', 'minutes'],
  h: ['hour', 'hours'],
  d: ['day', 'days'],
  wk: ['week', 'weeks'],
  mo: ['month', 'months'],
  a: ['year', 'years'],
};

export function dosageText(dosage: Order['dosage']): string {
  if (dosage.kind === 'freeText') return dosage.text;
  const parts: string[] = [];
  if (dosage.dose !== null) {
    const dose = formatQuantity(toHundredths(dosage.dose));
    parts.push(dosage.doseUnit ? `${dose} ${dosage.doseUnit}` : dose);
  }
  if (dosage.route) parts.push(dosage.route);
  if (dosage.frequency) parts.push(dosage.frequency);
  if (dosage.duration !== null) {
    const known = dosage.durationUnit ? UNITS[dosage.durationUnit] : undefined;
    const unit = known ? (dosage.duration === 1 ? known[0] : known[1]) : (dosage.durationUnit ?? '');
    parts.push(`for ${formatQuantity(toHundredths(dosage.duration))}${unit ? ` ${unit}` : ''}`);
  }
  if (dosage.asNeeded) parts.push('as needed');
  return parts.join(' · ');
}
