import type { Finding, Severity } from '../types.ts';

export interface FindingGroup {
  ruleId: string;
  /** The highest severity among the grouped findings. */
  severity: Severity;
  /** Highest severity first, then document order. */
  findings: Finding[];
}

const ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

/** Clauses with the same effect become one entry that keeps the highest rating. */
export function groupFindings(findings: readonly Finding[]): FindingGroup[] {
  const groups = new Map<string, Finding[]>();
  for (const finding of findings) {
    const group = groups.get(finding.ruleId);
    if (group) group.push(finding);
    else groups.set(finding.ruleId, [finding]);
  }
  return [...groups]
    .map(([ruleId, items]) => {
      const sorted = [...items].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
      return { ruleId, severity: sorted[0]?.severity ?? 'low', findings: sorted };
    })
    .sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}
