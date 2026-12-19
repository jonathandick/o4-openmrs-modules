// The patient's active visit and its payer (spec, "What is read and what is saved").
import { callBackend } from '@o4/backend';
import { enc, localMinute, REST } from './rest.ts';

export interface ActiveVisit {
  uuid: string;
  startedAt: string;
  attributes: { attributeTypeUuid: string; value: string }[];
}

interface RawVisit {
  uuid: string;
  startDatetime: string;
  attributes: { attributeType: { uuid: string }; value: unknown; voided?: boolean }[] | null;
}

export async function activeVisit(patientUuid: string): Promise<ActiveVisit | null> {
  const rep = 'custom:(uuid,startDatetime,attributes:(uuid,attributeType:(uuid),value,voided))';
  const answer = await callBackend<{ results: RawVisit[] }>(
    `${REST}/visit?patient=${enc(patientUuid)}&includeInactive=false&v=${enc(rep)}`,
  );
  if (answer.results.length === 0) return null;
  const latest = [...answer.results].sort((a, b) => (a.startDatetime < b.startDatetime ? 1 : -1))[0]!;
  return {
    uuid: latest.uuid,
    startedAt: localMinute(latest.startDatetime),
    attributes: (latest.attributes ?? [])
      .filter((a) => !a.voided)
      .map((a) => ({ attributeTypeUuid: a.attributeType.uuid, value: typeof a.value === 'object' && a.value !== null ? String((a.value as { display?: string }).display ?? '') : String(a.value ?? '') })),
  };
}

/** Writes the visit's payer attributes, one call each, in order. */
export async function setPayer(visitUuid: string, attributes: { attributeTypeUuid: string; value: string }[]): Promise<void> {
  for (const attribute of attributes) {
    await callBackend(`${REST}/visit/${enc(visitUuid)}/attribute`, {
      method: 'POST',
      body: { attributeType: attribute.attributeTypeUuid, value: attribute.value },
    });
  }
}
