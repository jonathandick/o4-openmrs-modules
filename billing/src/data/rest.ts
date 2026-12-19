// Helpers shared by the data files: the REST base, time written as the backend keeps it, and paged reads.
import { callBackend } from '@o4/backend';

export const REST = '/ws/rest/v1';
export const enc = encodeURIComponent;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** A moment from the backend as `YYYY-MM-DDTHH:MM` on the browser's clock. */
export function localMinute(text: string): string {
  const d = new Date(text);
  if (Number.isNaN(d.getTime())) return text.slice(0, 16);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The browser's clock's offset east of UTC on a date, in minutes. */
export function offsetOn(date: string): number {
  return -new Date(`${date}T12:00:00`).getTimezoneOffset();
}

interface Page<T> {
  results: T[];
  links?: { rel: string; uri: string }[];
}

/** The address of a paging link as `callBackend` takes it (below the backend's own address). */
function pathOf(uri: string): string {
  const at = uri.indexOf('/ws/');
  return at >= 0 ? uri.slice(at) : uri;
}

/** Every result of a listing, following each `next` link. */
export async function readAll<T>(path: string): Promise<T[]> {
  const all: T[] = [];
  let next: string | undefined = path;
  while (next) {
    const page: Page<T> = await callBackend<Page<T>>(next);
    all.push(...page.results);
    const link: string | undefined = page.links?.find((l) => l.rel === 'next')?.uri;
    next = link ? pathOf(link) : undefined;
  }
  return all;
}
