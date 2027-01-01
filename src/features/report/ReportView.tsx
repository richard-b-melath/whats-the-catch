import { useEffect, useMemo, useRef } from 'react';
import { groupFindings } from '../../core/rules/group.ts';
import { RISK_CATEGORIES, SEVERITIES } from '../../core/schemas.ts';
import type { Report, SourceDocument } from '../../core/types.ts';
import { languageOf } from '../../core/document/language.ts';
import type { FileInfo } from '../analyze/AgreementForm.tsx';
import { AiOptions } from '../explain/AiOptions.tsx';
import type { AiControls } from '../explain/useAi.ts';
import { FindingCard, SeverityBadge } from './FindingCard.tsx';
import { CATEGORY_LABELS } from './labels.ts';

interface Props {
  document: SourceDocument;
  report: Report;
  file: FileInfo | undefined;
  ai: AiControls;
  onEdit: () => void;
  onRestart: () => void;
}

export function ReportView({ document, report, file, ai, onEdit, onRestart }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const groups = useMemo(() => groupFindings(report.findings), [report]);
  const clauses = useMemo(
    () => new Map(report.clauses.map((clause) => [clause.id, clause])),
    [report],
  );
  const readable = useMemo(() => languageOf(document.text) !== undefined, [document]);
  const found = new Set(report.findings.map(({ category }) => category));
  const notFound = RISK_CATEGORIES.filter((category) => !found.has(category));

  const connection =
    ai.state.mode === 'ollama' && ai.state.status === 'ready' ? ai.state : undefined;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <>
      <section className="card" aria-labelledby="report-title">
        <h2 id="report-title" ref={heading} tabIndex={-1}>
          {groups.length === 0 ? 'No listed terms found' : 'Terms to look at'}
        </h2>
        {file && (
          <p className="hint file">
            Read from {file.name},{' '}
            {file.pageCount === 1 ? '1 page' : `${file.pageCount.toString()} pages`}. Quotes come
            from the text in the PDF, so spacing can differ.
          </p>
        )}
        {file && file.emptyPages.length > 0 && (
          <p className="warning">
            <strong>
              {file.emptyPages.length === 1
                ? `Page ${file.emptyPages.join('')} had almost no text.`
                : `Pages ${new Intl.ListFormat('en').format(file.emptyPages.map(String))} had almost no text.`}
            </strong>{' '}
            Scans and pictures can’t be read, so any terms in them weren’t checked.
          </p>
        )}
        {!readable && (
          <p className="warning">
            <strong>This text doesn’t look like English or German.</strong> The check only reads
            those languages, so it may have missed important terms.
          </p>
        )}
        {groups.length === 0 ? (
          <p>
            The check found no wording it recognises. That doesn’t mean the agreement is safe. It
            can miss unusual wording, and the text you pasted may be incomplete.
          </p>
        ) : (
          <>
            <ul className="counts">
              {SEVERITIES.map((severity) => (
                <li key={severity}>
                  <strong>{groups.filter((group) => group.severity === severity).length}</strong>
                  <SeverityBadge severity={severity} />
                </li>
              ))}
            </ul>
            <p className="hint">
              Similar clauses are counted once. Ratings describe how much a term could cost you, not
              how likely it is or whether it’s legal.
            </p>
          </>
        )}
        <div className="actions">
          <button type="button" className="primary" onClick={onRestart}>
            Check another agreement
          </button>
          <button type="button" onClick={onEdit}>
            Edit this text
          </button>
        </div>
        {groups.length > 0 && (
          <details>
            <summary>AI explanations: {connection ? 'on' : 'off'}</summary>
            <AiOptions ai={ai} />
          </details>
        )}
      </section>

      {groups.map((group) => (
        <FindingCard
          key={group.ruleId}
          document={document}
          group={group}
          clauses={clauses}
          connection={connection}
        />
      ))}

      <section className="card" aria-labelledby="limits-title">
        <h2 id="limits-title">What this check can’t tell you</h2>
        {groups.length > 0 && notFound.length > 0 && (
          <p>
            It found nothing it recognises about{' '}
            {new Intl.ListFormat('en', { type: 'disjunction' }).format(
              notFound.map((category) => CATEGORY_LABELS[category].toLowerCase()),
            )}
            . That isn’t proof those areas are safe.
          </p>
        )}
        <p>
          It looks for known wording using fixed rules, so it can miss terms or flag harmless ones.
          In two small tests on new agreements, it missed up to 3 in every 10 terms it should have
          found. It doesn’t read linked documents or know the law where you live. For an important
          decision, ask a qualified adviser.
        </p>
        <p className="hint">Rating method version {report.methodologyVersion}</p>
      </section>
    </>
  );
}
