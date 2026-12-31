import { useState } from 'react';
import type { FindingGroup } from '../../core/rules/group.ts';
import { ruleTitle } from '../../core/rules/rules.ts';
import type { Clause, Finding, Severity, SourceDocument } from '../../core/types.ts';
import { CATEGORY_LABELS, SEVERITY_LABELS } from './labels.ts';
import { Quote } from './Quote.tsx';

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <span className={`severity ${severity}`}>{SEVERITY_LABELS[severity]}</span>;
}

const PAGE_SIZE = 20;

interface RelatedProps {
  document: SourceDocument;
  findings: readonly Finding[];
  clauses: ReadonlyMap<string, Clause>;
}

/** Drawn only once opened, a page at a time, because long agreements can repeat a term often. */
function RelatedClauses({ document, findings, clauses }: RelatedProps) {
  const [shown, setShown] = useState(0);
  const count = findings.length;
  return (
    <details
      onToggle={(event) => {
        if (event.currentTarget.open && shown === 0) setShown(PAGE_SIZE);
      }}
    >
      <summary>
        {count === 1 ? 'Show 1 related clause' : `Show ${count.toString()} related clauses`}
      </summary>
      <ul className="related">
        {findings.slice(0, shown).map((finding) => (
          <li key={finding.id}>
            <SeverityBadge severity={finding.severity} />
            <Quote
              document={document}
              finding={finding}
              clause={clauses.get(finding.clauseId)?.span}
            />
            <p className="hint">{finding.severityReason}</p>
          </li>
        ))}
      </ul>
      {shown > 0 && shown < count && (
        <div className="actions">
          <button
            type="button"
            onClick={() => {
              setShown(shown + PAGE_SIZE);
            }}
          >
            Show more ({count - shown} left)
          </button>
        </div>
      )}
    </details>
  );
}

interface Props {
  document: SourceDocument;
  group: FindingGroup;
  clauses: ReadonlyMap<string, Clause>;
}

export function FindingCard({ document, group, clauses }: Props) {
  const [main, ...others] = group.findings;
  if (!main) return null;
  const titleId = `finding-${group.ruleId}`;
  return (
    <article className="card finding" aria-labelledby={titleId}>
      <p className="finding-meta">
        <SeverityBadge severity={group.severity} />
        <span>{CATEGORY_LABELS[main.category]}</span>
      </p>
      <h3 id={titleId}>{ruleTitle(group.ruleId)}</h3>
      <p>{main.explanation}</p>
      <Quote document={document} finding={main} clause={clauses.get(main.clauseId)?.span} />
      <dl>
        <dt>What it could mean for you</dt>
        <dd>{main.impact}</dd>
        <dt>What you can do</dt>
        <dd>{main.nextStep}</dd>
        <dt>Why it’s rated {SEVERITY_LABELS[main.severity].toLowerCase()}</dt>
        <dd>{main.severityReason}</dd>
      </dl>
      {others.length > 0 && (
        <RelatedClauses document={document} findings={others} clauses={clauses} />
      )}
    </article>
  );
}
