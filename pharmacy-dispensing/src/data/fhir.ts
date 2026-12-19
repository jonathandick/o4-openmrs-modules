// Helpers shared by the data files: the FHIR base, time as the backend keeps it, and paged reads.
import { callBackend } from '@o4/backend';

export const FHIR = '/ws/fhir2/R4';
export const REST = '/ws/rest/v1';
export const enc = encodeURIComponent;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** A moment from the backend as `YYYY-MM-DDTHH:MM:SS` on the browser's clock (seconds kept, so events of one minute stay in order). */
export function localMoment(text: string): string {
  const d = new Date(text);
  if (Number.isNaN(d.getTime())) return text.slice(0, 19);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Now, written as the backend wants it: `YYYY-MM-DDTHH:MM:SS±HH:MM` (a colon in the offset). */
export function nowWithOffset(): string {
  const d = new Date();
  const offset = -d.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const abs = Math.abs(offset);
  return `${localMoment(d.toISOString())}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

export interface Coding {
  system?: string;
  code?: string;
  display?: string;
}
export interface Concept {
  coding?: Coding[];
  text?: string;
}
export interface Reference {
  reference?: string;
  display?: string;
}

export interface Bundle<T> {
  entry?: { resource: T }[];
  link?: { relation: string; url: string }[];
}

/** The address of a FHIR link as `callBackend` takes it (below the backend's own address). */
function pathOf(url: string): string {
  const at = url.indexOf('/ws/');
  return at >= 0 ? url.slice(at) : url;
}

/** Every resource of a search, following each `next` link. */
export async function readAll<T>(path: string): Promise<T[]> {
  const all: T[] = [];
  let next: string | undefined = path;
  while (next) {
    const page: Bundle<T> = await callBackend<Bundle<T>>(next);
    for (const entry of page.entry ?? []) all.push(entry.resource);
    const link: string | undefined = page.link?.find((l) => l.relation === 'next')?.url;
    next = link ? pathOf(link) : undefined;
  }
  return all;
}

/** The uuid after `Type/` in a reference. */
export function uuidOf(reference: Reference | undefined | null, type: string): string {
  const text = reference?.reference ?? '';
  return text.startsWith(`${type}/`) ? text.slice(type.length + 1) : '';
}

/** The code of the coding with no system: the concept's uuid. */
export function conceptCode(concept: Concept | undefined | null): string | null {
  const coding = concept?.coding?.find((c) => !c.system && c.code);
  return coding?.code ?? null;
}
