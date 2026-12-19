// The list (rules L1 and L2). Pure.
import type { AuditEvent } from './types.ts';

/** L1: newest first; the same second by event id, A to Z. */
export function sortEvents(events: AuditEvent[]): AuditEvent[] {
  return [...events].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** L2: a page of `pageSize` events. */
export function pageOf(events: AuditEvent[], page: number, pageSize: unknown) {
  const size = typeof pageSize === 'number' && Number.isInteger(pageSize) && pageSize >= 1 && pageSize <= 100 ? pageSize : 25;
  const total = events.length;
  const pages = Math.ceil(total / size);
  const wanted = Number.isFinite(page) ? Math.floor(page) : 1;
  const shown = pages === 0 ? 1 : Math.min(Math.max(wanted, 1), pages);
  const start = (shown - 1) * size;
  const slice = events.slice(start, start + size);
  return {
    events: slice,
    page: shown,
    pages,
    first: slice.length === 0 ? 0 : start + 1,
    last: slice.length === 0 ? 0 : start + slice.length,
    total,
  };
}
