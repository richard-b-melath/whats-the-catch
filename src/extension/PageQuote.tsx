import { useState } from 'react';
import { quoteAt } from '../core/evidence/verify.ts';
import { sectionOf, type Section } from './useScan.ts';
import type { SourceDocument, SourceSpan } from '../core/types.ts';

export interface QuoteContext {
  document: SourceDocument;
  sections: readonly Section[];
  show: (quote: string) => Promise<boolean>;
}

/** About three lines in the panel. */
const LONG = 150;

/** The page's own words, always cut from the text that was read. */
export function PageQuote({ context, span }: { context: QuoteContext; span: SourceSpan }) {
  const [missing, setMissing] = useState(false);
  const [open, setOpen] = useState(false);
  const { document, sections, show } = context;
  const section = sectionOf(sections, span);
  const quote = quoteAt(document, span);
  if (quote === undefined) return null;
  const long = quote.length > LONG;
  return (
    <div className="quote">
      <blockquote className={long && !open ? 'short-quote' : undefined}>
        <span>{quote}</span>
      </blockquote>
      {sections.length > 1 && <p className="note">From {section?.title}</p>}
      {long && (
        <button
          type="button"
          className="text"
          onClick={() => {
            setOpen(!open);
          }}
        >
          {open ? 'Show less' : 'Read it all'}
        </button>
      )}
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
