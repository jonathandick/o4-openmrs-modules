// The module's data folder: the only place that calls the backend. It reads the patient's inpatient
// drug orders and every dose record as plain values, and saves a dose as one encounter whose
// observations each name the order. An order or an observation is never changed or voided.
import { callBackend } from '@o4/backend';
import type { DoseRecord, Order, Status } from '../clinical/types.ts';
import type { Settings } from '../settings.ts';

const REST = '/ws/rest/v1';
const enc = encodeURIComponent;
const pad = (n: number) => String(n).padStart(2, '0');

/** A moment the backend sent, on the clinic's clock (the browser's), to the minute: `YYYY-MM-DDTHH:MM`. */
function minute(s: string): string {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s.slice(0, 16);
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A clinic-clock minute as the backend wants it, with the offset. */
function withOffset(time: string): string {
  const [y, mo, d, h, mi] = time.split(/[-T:]/).map(Number) as [number, number, number, number, number];
  const date = new Date(y, mo - 1, d, h, mi, 0, 0);
  const offset = -date.getTimezoneOffset();
  const abs = Math.abs(offset);
  return `${time}:00.000${offset < 0 ? '-' : '+'}${pad(Math.floor(abs / 60))}${pad(abs % 60)}`;
}

interface Ref {
  uuid: string;
  display?: string;
}
const isRef = (v: unknown): v is Ref => typeof v === 'object' && v !== null && 'uuid' in v;

/** The short form of the unit names the backend spells out, for the screen. */
const UNIT_SHORT: Record<string, string> = {
  milligram: 'mg',
  gram: 'g',
  microgram: 'mcg',
  milliliter: 'ml',
  millilitre: 'ml',
  'international unit': 'IU',
};
const shortUnit = (name: string | undefined): string | null => (name === undefined ? null : (UNIT_SHORT[name.toLowerCase()] ?? name));

interface RawOrder {
  uuid: string;
  action?: string;
  dateActivated?: string | null;
  scheduledDate?: string | null;
  dateStopped?: string | null;
  autoExpireDate?: string | null;
  asNeeded?: boolean;
  asNeededCondition?: string | null;
  dose?: number | null;
  doseUnits?: { display?: string } | null;
  route?: { display?: string } | null;
  frequency?: { display?: string; frequencyPerDay?: number | null } | null;
  dosingInstructions?: string | null;
  drug?: { display?: string } | null;
  concept?: { display?: string } | null;
}

async function allPages<T>(path: string): Promise<T[]> {
  // The backend answers at most 100 at a time (its absolute limit): read page after page.
  const results: T[] = [];
  for (let start = 0; ; start += 100) {
    const page = await callBackend<{ results: T[] }>(`${path}&limit=100&startIndex=${String(start)}`);
    results.push(...page.results);
    if (page.results.length < 100) break;
  }
  return results;
}

/** The patient's drug orders in the care setting, active or not, as plain values (rule O1's period). */
export async function readOrders(patientUuid: string, settings: Settings): Promise<Order[]> {
  const raw = await allPages<RawOrder>(
    `${REST}/order?patient=${enc(patientUuid)}&careSetting=${enc(settings.careSettingUuid)}&status=any&t=drugorder&v=custom:(uuid,action,dateActivated,scheduledDate,urgency,dateStopped,autoExpireDate,asNeeded,asNeededCondition,dose,doseUnits:(display),route:(display),frequency:(display,frequencyPerDay),dosingType,dosingInstructions,drug:(display),concept:(display))`,
  );
  return raw.map((o): Order => {
    const start = o.scheduledDate ?? o.dateActivated ?? '';
    const stopped = o.dateStopped ?? null;
    const end = stopped ?? o.autoExpireDate ?? null;
    const perDay = o.frequency?.frequencyPerDay;
    return {
      id: o.uuid,
      name: o.drug?.display ?? o.concept?.display ?? '',
      dose: typeof o.dose === 'number' ? o.dose : null,
      doseUnit: shortUnit(o.doseUnits?.display),
      route: o.route?.display ?? null,
      frequency: o.frequency?.display ?? null,
      perDay: typeof perDay === 'number' ? perDay : null,
      asNeeded: o.asNeeded === true,
      asNeededCondition: o.asNeededCondition ?? null,
      instructions: o.dosingInstructions ?? null,
      start: minute(start),
      end: end === null ? null : minute(end),
      discontinue: o.action === 'DISCONTINUE',
      stopped: stopped !== null,
    };
  });
}

interface RawObs {
  uuid: string;
  concept: { uuid: string };
  value: unknown;
  order?: { uuid: string } | null;
}
interface RawEncounter {
  uuid: string;
  encounterDatetime: string;
  encounterProviders?: Array<{ provider?: { person?: { display?: string } } }>;
  obs: RawObs[];
}

/** Every dose record of the patient. One whose observations name no order, or several, is not handed in (W5 is the clinical folder's). */
export async function readRecords(patientUuid: string, settings: Settings): Promise<DoseRecord[]> {
  const c = settings.concepts;
  const raw = await allPages<RawEncounter>(
    `${REST}/encounter?patient=${enc(patientUuid)}&encounterType=${enc(settings.encounterTypeUuid)}&v=custom:(uuid,encounterDatetime,encounterProviders:(provider:(person:(display))),obs:(uuid,concept:(uuid),value,order:(uuid)))`,
  );
  const records: DoseRecord[] = [];
  for (const e of raw) {
    const orders = new Set(e.obs.flatMap((o) => (o.order?.uuid ? [o.order.uuid] : [])));
    const orderId = orders.size === 1 ? [...orders][0] : undefined;
    if (orderId === undefined) continue;
    const of = (concept: string): RawObs | undefined => e.obs.find((o) => o.concept.uuid === concept);
    const ref = (concept: string): Ref | null => {
      const v = of(concept)?.value;
      return isRef(v) ? v : null;
    };
    const text = (concept: string): string | null => {
      const v = of(concept)?.value;
      return typeof v === 'string' && v !== '' ? v : null;
    };
    const answer = ref(c.administrationStatus)?.uuid;
    const status: Status | null = answer === c.given ? 'given' : answer === c.notGiven ? 'notGiven' : answer === c.held ? 'held' : null;
    const scheduled = text(c.scheduledTime);
    records.push({
      id: e.uuid,
      orderId,
      at: minute(e.encounterDatetime),
      scheduled: scheduled === null ? null : minute(scheduled),
      status,
      reason: ref(c.reason)?.uuid ?? null,
      note: text(c.note),
      by: e.encounterProviders?.[0]?.provider?.person?.display ?? null,
    });
  }
  return records;
}

export interface Choice {
  uuid: string;
  name: string;
}

/** The concept names of the answers the site lists, in the site's order. */
export async function readChoices(ids: string[]): Promise<Choice[]> {
  return Promise.all(
    ids.map(async (id) => {
      const c = await callBackend<{ uuid: string; display: string }>(`${REST}/concept/${enc(id)}?v=custom:(uuid,display)`);
      return { uuid: c.uuid, name: c.display };
    }),
  );
}

export interface DoseToSave {
  patientUuid: string;
  orderId: string;
  outcome: Status;
  /** The record's time, `YYYY-MM-DDTHH:MM` (D5). */
  at: string;
  /** The due time, for a scheduled dose only. */
  scheduled: string | null;
  reason: string;
  note: string;
  locationUuid: string;
  providerUuid: string | undefined;
}

/** Saves one dose record: one encounter, outside any visit, each observation naming the order. */
export async function saveDose(input: DoseToSave, settings: Settings): Promise<void> {
  const c = settings.concepts;
  const at = withOffset(input.at);
  const o = (concept: string, value: string) => ({ concept, value, order: input.orderId, obsDatetime: at });
  const status = { given: c.given, notGiven: c.notGiven, held: c.held }[input.outcome];
  await callBackend(`${REST}/encounter`, {
    method: 'POST',
    body: {
      patient: input.patientUuid,
      encounterType: settings.encounterTypeUuid,
      encounterDatetime: at,
      location: input.locationUuid,
      ...(input.providerUuid
        ? { encounterProviders: [{ provider: input.providerUuid, encounterRole: settings.encounterRoleUuid }] }
        : {}),
      obs: [
        o(c.administrationStatus, status),
        ...(input.scheduled === null ? [] : [o(c.scheduledTime, withOffset(input.scheduled))]),
        ...(input.outcome === 'given' || input.reason === '' ? [] : [o(c.reason, input.reason)]),
        ...(input.note.trim() === '' ? [] : [o(c.note, input.note.trim())]),
      ],
    },
  });
}
