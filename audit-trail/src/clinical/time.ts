// Times are `YYYY-MM-DDTHH:MM:SS` on the clinic's clock. Counted as if every day had 24 hours;
// nothing here reads the clock.
const PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/;

export function toSeconds(time: string): number {
  const m = PATTERN.exec(time);
  if (m === null) throw new Error(`not a time of the form YYYY-MM-DDTHH:MM:SS: ${time}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])) / 1000;
}

export function fromSeconds(seconds: number): string {
  return new Date(seconds * 1000).toISOString().slice(0, 19);
}

/** The time `delta` seconds after `time` (before, when negative). */
export function shiftSeconds(time: string, delta: number): string {
  return fromSeconds(toSeconds(time) + delta);
}
