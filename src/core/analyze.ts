import { segment } from './document/segment.ts';
import { findEvidenceProblems } from './evidence/verify.ts';
import { detect } from './rules/engine.ts';
import { METHODOLOGY_VERSION } from './rules/severity.ts';
import type { Report, SourceDocument } from './types.ts';

/** The whole no-AI analysis. Refuses to return a report with unverified evidence. */
export function analyze(document: SourceDocument): Report {
  const clauses = segment(document.text);
  const report: Report = {
    methodologyVersion: METHODOLOGY_VERSION,
    clauses,
    findings: detect(document.text, clauses),
  };
  const problems = findEvidenceProblems(document, report);
  if (problems.length > 0) throw new Error(`Evidence check failed: ${problems.join('; ')}`);
  return report;
}
