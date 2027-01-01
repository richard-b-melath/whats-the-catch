import { useState } from 'react';
import { quoteAt } from '../core/evidence/verify.ts';
import { sectionOf, type Section } from './useScan.ts';
import type { SourceDocument, SourceSpan } from '../core/types.ts';

export interface QuoteContext {
  document: SourceDocument;
  sections: readonly Section[];
  show: (quote: string) => Promise<boolean>;
}

/** The page's own words, always cut from the text that was read. */
export function PageQuote({ context, span }: { context: QuoteContext; span: SourceSpan }) {
  const [missing, setMissing] = useState(false);
  const { document, sections, show } = context;
  const section = sectionOf(sections, span);
  const quote = quoteAt(document, span);
  if (quote === undefined) return null;
  return (
    <div className="quote">
      <blockquote>
        <span>{quote}</span>
      </blockquote>
      {sections.length > 1 && <p className="note">From {section?.title}</p>}
      {section?.onScreen && (
        <button
          type="button"
          className="text"
          onClick={() => {
            void show(quote).then((shown) => {
              setMissing(!shown);
            });
          }}
        >
          Show on page
        </button>
      )}
      <span role="status">{missing && 'It isn’t visible on the page right now.'}</span>
    </div>
  );
}
