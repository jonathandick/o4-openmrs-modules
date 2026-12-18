// What the page shows, worked out from what the data folder read: the clinical rules are the pure
// functions of src/clinical/, this file only puts them together. No backend calls, no React.
import { activeEnrolment, enrolmentState, lastEnded, type Enrolment, type EnrolmentState } from '../clinical/enrolment.ts';
import { currentArvs, type ArvLine } from '../clinical/regimen.ts';
import {
  dayOf,
  isOverdue,
  latestResult,
  readViralLoad,
  workOutDue,
  type DueBasis,
  type Reading,
} from '../clinical/viral-load.ts';
import type { PanelData, RawViralLoad } from '../data/hiv-care.ts';
import type { Settings } from '../settings.ts';

export interface VlRow extends RawViralLoad {
  reading: Reading;
  latest: boolean;
}

export interface PanelModel {
  state: EnrolmentState;
  active?: Enrolment;
  previous?: Enrolment;
  past: Enrolment[];
  rows: VlRow[];
  latestVl?: VlRow;
  /** The latest result that reads (V1d): the one the notices and the due date follow. */
  latestRead?: VlRow;
  due?: { due: string; basis: DueBasis; from?: string };
  dueReason?: 'notEnrolled' | 'noArtStart';
  overdue: boolean;
  arvs: ArvLine[];
}

export function buildModel(data: PanelData, settings: Settings, today: string): PanelModel {
  const vlSettings = {
    notDetected: settings.concepts.viralLoadNotDetected,
    beyondDetectableLimit: settings.concepts.viralLoadBeyondDetectableLimit,
  };
  const all = data.viralLoads.map((r) => ({ ...r, reading: readViralLoad(r, vlSettings) }));
  const latest = latestResult(all);
  const rows: VlRow[] = [...all]
    .sort((a, b) => (a.at === b.at ? (a.kind === 'numeric' ? -1 : 1) : b.at.localeCompare(a.at)))
    .map((r) => ({ ...r, latest: r === latest }));
  const latestRead = latestResult(rows.filter((r) => r.reading !== 'unread'));
  const state = enrolmentState(data.enrolments);
  const worked = workOutDue({
    enrolled: state === 'active',
    artStartDate: data.artStartDate?.value,
    results: all,
  });
  const due = 'due' in worked ? worked : undefined;
  return {
    state,
    active: activeEnrolment(data.enrolments),
    previous: state === 'ended' ? lastEnded(data.enrolments) : undefined,
    past: data.enrolments.filter((e) => e.completed),
    rows,
    latestVl: rows.find((r) => r.latest),
    latestRead,
    due,
    dueReason: 'reason' in worked ? worked.reason : undefined,
    overdue: due !== undefined && isOverdue(due.due, today),
    arvs: currentArvs(data.activeOrders, data.arvConceptIds),
  };
}

export { dayOf };
