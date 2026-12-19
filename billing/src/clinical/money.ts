// Money (spec, rules M1 to M4). Every amount is a whole number of minor units (cents), held as a JavaScript integer.

/** M1: a decimal amount from the backend (a number or its text) to minor units, rounded half away from zero on the decimal digits. */
export function toMinor(value: number | string): number {
  let text = typeof value === 'number' ? String(value) : value.trim();
  if (/e/i.test(text)) text = Number(text).toFixed(20);
  const match = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (!match) return Number.NaN;
  const negative = match[1] === '-';
  const whole = match[2] || '0';
  const fraction = (match[3] ?? '').padEnd(3, '0');
  let minor = Number(whole) * 100 + Number(fraction.slice(0, 2));
  if (Number(fraction[2]) >= 5) minor += 1;
  return negative && minor !== 0 ? -minor : minor;
}

/** M2: minor units to the decimal text the backend is sent. */
export function toDecimalString(minor: number): string {
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const text = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
  return negative ? `-${text}` : text;
}

/** M3: "KES 1,150.50"; a negative amount reads "-KES 50.00". */
export function formatMoney(minor: number, currency: string): string {
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const text = `${currency} ${whole}.${String(abs % 100).padStart(2, '0')}`;
  return negative ? `-${text}` : text;
}

export type ParsedAmount = { ok: true; minor: number } | { ok: false; reason: 'required' | 'invalid' };

/** M4: a typed amount. Zero is accepted here; the payment and waiver rules refuse it. */
export function parseAmount(text: string): ParsedAmount {
  const cleaned = text.trim().replace(/[ ,]/g, '');
  if (cleaned === '') return { ok: false, reason: 'required' };
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return { ok: false, reason: 'invalid' };
  return { ok: true, minor: Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) };
}
