// The filters (rules F1 to F5) and the users offered (U1). Pure.
import type { AuditEvent, Filters, UserRef } from './types.ts';

/** F4: a range whose "To" is before its "From" is refused. */
export function dateRangeRefusal({ from, to }: { from: string | null; to: string | null }): null | 'toBeforeFrom' {
  return from !== null && from !== '' && to !== null && to !== '' && to < from ? 'toBeforeFrom' : null;
}

/** F1 to F5: the events every filter lets in, in the order handed in. */
export function filterEvents(events: AuditEvent[], filters: Filters): AuditEvent[] {
  const text = filters.patient.trim().toLowerCase();
  const refused = dateRangeRefusal(filters) !== null;
  const from = refused || filters.from === '' ? null : filters.from;
  const to = refused || filters.to === '' ? null : filters.to;
  return events.filter((e) => {
    if (filters.user !== null && filters.user !== '' && e.user?.id !== filters.user) return false;
    if (text !== '') {
      if (e.patient === null) return false;
      const hay = [e.patient.name, e.patient.identifier ?? '', e.patient.id];
      if (!hay.some((h) => h.toLowerCase().includes(text))) return false;
    }
    if (filters.action !== null && e.action !== filters.action) return false;
    const day = e.at.slice(0, 10);
    if (from !== null && day < from) return false;
    if (to !== null && day > to) return false;
    return true;
  });
}

/** U1: the users of the events, each once, by name A to Z ignoring case, then username. */
export function usersIn(events: AuditEvent[]): UserRef[] {
  const seen = new Map<string, UserRef>();
  for (const e of events) if (e.user !== null && !seen.has(e.user.id)) seen.set(e.user.id, e.user);
  const key = (s: string) => s.toLowerCase();
  const compare = (a: string, b: string) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
  return [...seen.values()].sort((a, b) => compare(a.name, b.name) || compare(a.username, b.username));
}
