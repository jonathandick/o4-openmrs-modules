// Quantities (spec rules Q1 to Q3). Every quantity is a whole number of hundredths, worked out on the decimal digits.

/** Q1: a decimal quantity from the backend to whole hundredths, rounded to the nearest, a half away from zero. */
export function toHundredths(value: number | string): number {
  let text = typeof value === 'number' ? String(value) : value.trim();
  if (/e/i.test(text)) text = Number(text).toFixed(12);
  const negative = text.startsWith('-');
  const unsigned = text.replace(/^[-+]/, '');
  const [whole = '0', fraction = ''] = unsigned.split('.');
  const digits = (fraction + '00').slice(0, 2);
  let magnitude = Number((whole === '' ? '0' : whole) + digits);
  if (fraction.length > 2 && fraction.charCodeAt(2) >= 53) magnitude += 1;
  return magnitude === 0 ? 0 : negative ? -magnitude : magnitude;
}

/** Q2: the shortest decimal text, no separators, no trailing zeros after the point. */
export function formatQuantity(hundredths: number): string {
  const negative = hundredths < 0;
  const abs = Math.abs(hundredths);
  const whole = Math.floor(abs / 100);
  const fraction = String(abs % 100)
    .padStart(2, '0')
    .replace(/0+$/, '');
  const text = fraction === '' ? String(whole) : `${whole}.${fraction}`;
  return negative && abs !== 0 ? `-${text}` : text;
}

/** Q3: a typed quantity. */
export function parseQuantity(text: string): { ok: true; hundredths: number } | { ok: false; reason: 'required' | 'invalid' } {
  const trimmed = text.trim();
  if (trimmed === '') return { ok: false, reason: 'required' };
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(trimmed)) return { ok: false, reason: 'invalid' };
  return { ok: true, hundredths: toHundredths(trimmed) };
}
