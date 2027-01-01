import { pageAt } from '../../core/document/pages.ts';
import { quoteAt } from '../../core/evidence/verify.ts';
import type { Finding, SourceDocument, SourceSpan } from '../../core/types.ts';

/** The clause split into plain and quoted pieces, all cut from the document. */
function pieces(document: SourceDocument, clause: SourceSpan, evidence: readonly SourceSpan[]) {
  const result: { start: number; text: string; quoted: boolean }[] = [];
  const add = (start: number, end: number, quoted: boolean) => {
    if (end > start) result.push({ start, text: document.text.slice(start, end), quoted });
  };
  let at = clause.start;
  for (const { start, end } of evidence) {
    if (start < at || end > clause.end) continue;
    add(at, start, false);
    add(start, end, true);
    at = end;
  }
  add(at, clause.end, false);
  return result;
}

interface Props {
  document: SourceDocument;
  finding: Finding;
  clause: SourceSpan | undefined;
}

export function Quote({ document, finding, clause }: Props) {
  const inClause = clause ? pieces(document, clause, finding.evidence) : [];
  const [first] = finding.evidence;
  const page = first && pageAt(document, first.start);
  return (
    <>
      <blockquote>
        {finding.evidence.map((span) => (
          <p key={span.start}>{quoteAt(document, span)}</p>
        ))}
      </blockquote>
      {page !== undefined && <p className="hint page">Page {page}</p>}
      {inClause.length > 1 && (
        <details>
          <summary>Show the full clause</summary>
          <p className="clause">
            {inClause.map(({ start, text, quoted }) =>
              quoted ? <mark key={start}>{text}</mark> : <span key={start}>{text}</span>,
            )}
          </p>
        </details>
      )}
    </>
  );
}
