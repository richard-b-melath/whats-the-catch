import { reportSchema } from '../schemas.ts';
import type { Report, SourceDocument, SourceSpan } from '../types.ts';

const isLowSurrogate = (text: string, at: number) => /[\uDC00-\uDFFF]/.test(text.charAt(at));
const isHighSurrogate = (text: string, at: number) => /[\uD800-\uDBFF]/.test(text.charAt(at));
const splitsCharacter = (text: string, at: number) =>
  at > 0 && isHighSurrogate(text, at - 1) && isLowSurrogate(text, at);

/**
 * The only way to turn a span into a quote. Returns undefined unless the span
 * is a real, visible passage of the document.
 */
export function quoteAt(document: SourceDocument, { start, end }: SourceSpan): string | undefined {
  const { text } = document;
  if (!Number.isInteger(start) || !Number.isInteger(end)) return undefined;
  if (start < 0 || end <= start || end > text.length) return undefined;
  if (splitsCharacter(text, start) || splitsCharacter(text, end)) return undefined;
  const quote = text.slice(start, end);
  return quote.trim() === '' ? undefined : quote;
}

const contains = (outer: SourceSpan | undefined, inner: SourceSpan) =>
  outer !== undefined && inner.start >= outer.start && inner.end <= outer.end;

/**
 * Lists every reason a report can't be shown for this document. An empty list
 * means each quote exists and belongs to the clause its finding names. It does
 * not prove that the quote supports the finding.
 */
export function findEvidenceProblems(document: SourceDocument, report: Report): string[] {
  const parsed = reportSchema.safeParse(report);
  if (!parsed.success) return parsed.error.issues.map((issue) => issue.message);

  const problems: string[] = [];
  const clauses = new Map(report.clauses.map((clause) => [clause.id, clause]));
  for (const clause of report.clauses) {
    for (const span of [clause.span, clause.leadIn]) {
      if (span && quoteAt(document, span) === undefined) {
        problems.push(`Clause ${clause.id} is not a passage of the document`);
      }
    }
  }
  for (const finding of report.findings) {
    const clause = clauses.get(finding.clauseId);
    for (const span of finding.evidence) {
      if (quoteAt(document, span) === undefined) {
        problems.push(`Finding ${finding.id} quotes text that is not in the document`);
      } else if (!contains(clause?.span, span) && !contains(clause?.leadIn, span)) {
        problems.push(`Finding ${finding.id} quotes text outside its clause`);
      }
    }
  }
  return problems;
}
