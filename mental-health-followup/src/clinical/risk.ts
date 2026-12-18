// Suicide risk notice on the page (spec rules R2, R3). The module alerts no one and rates nothing.
export type Evidence = 'none' | 'thoughts' | 'behaviour' | null;
export interface RiskSession {
  datetime: string;
  item9: 0 | 1 | 2 | 3 | null;
  evidence: Evidence;
}

/** R2: the latest session that answered item 9 or the evidence; the notice when it shows risk. */
export function suicideRiskNotice(
  sessions: RiskSession[],
): { date: string; item9: 0 | 1 | 2 | 3 | null; evidence: Evidence } | null {
  let latest: RiskSession | null = null;
  for (const s of sessions) {
    if (s.item9 === null && s.evidence === null) continue;
    if (latest === null || s.datetime >= latest.datetime) latest = s;
  }
  if (latest === null) return null;
  const positive = (latest.item9 !== null && latest.item9 > 0) || latest.evidence === 'thoughts' || latest.evidence === 'behaviour';
  if (!positive) return null;
  return { date: latest.datetime.slice(0, 10), item9: latest.item9, evidence: latest.evidence };
}
