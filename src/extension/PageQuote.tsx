import { useState } from 'react';
import { quoteAt } from '../core/evidence/verify.ts';
import type { SourceDocument, SourceSpan } from '../core/types.ts';

export interface QuoteContext {
  document: SourceDocument;
  /** Missing when the text comes from a linked page that isn't on screen. */
  show: ((quote: string) => Promise<boolean>) | undefined;
}

/** The page's own words, always cut from the text that was read. */
export function PageQuote({ context, span }: { context: QuoteContext; span: SourceSpan }) {
  const [missing, setMissing] = useState(false);
  const { document, show } = context;
  const quote = quoteAt(document, span);
  if (quote === undefined) return null;
  return (
    <div className="quote">
      <blockquote>
        <span>{quote}</span>
      </blockquote>
      {show && (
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
