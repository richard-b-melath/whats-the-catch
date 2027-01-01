import { relatedLinks } from '../core/document/kind.ts';
import { ChevronIcon } from './icons.tsx';
import type { TermsLink } from './page.ts';
import { Result } from './Result.tsx';
import { useScan } from './useScan.ts';

const MESSAGES = {
  unreadable: [
    'This page can’t be read',
    'Open a website and click the Terms Analyzer icon there. Chrome’s own pages, the Chrome Web Store and PDF files can’t be scanned.',
  ],
  moved: ['The page changed', 'Click the Terms Analyzer icon to scan the new page.'],
  'too-long': [
    'This page is too long',
    'Select the part you want checked with your mouse, then scan again.',
  ],
  failed: ['The scan stopped', 'Something went wrong. Try again.'],
} as const;

interface LinksProps {
  links: TermsLink[];
  host: string;
  onCheck: (links: TermsLink[]) => void;
}

function Links({ links, host, onCheck }: LinksProps) {
  const related = relatedLinks(links, host);
  return (
    <section aria-labelledby="links">
      <h2 id="links">Check before you agree</h2>
      {related.length > 1 && (
        <button
          type="button"
          className="filled check-all"
          onClick={() => {
            onCheck(related);
          }}
        >
          Check all {related.length} together
        </button>
      )}
      <ul className="card rows">
        {links.map((link) => (
          <li key={link.url}>
            <button
              type="button"
              className="row"
              onClick={() => {
                onCheck([link]);
              }}
            >
              <span className="row-text">
                <strong>{link.text}</strong>
                <span>{new URL(link.url).hostname}</span>
              </span>
              <ChevronIcon />
            </button>
          </li>
        ))}
      </ul>
      <p className="note">
        You stay on this page. Chrome asks you to allow the site, and that access is removed again
        after reading.
      </p>
    </section>
  );
}

export function Panel({ tabId }: { tabId: number }) {
  const { state, ai, scan, stop } = useScan(tabId);
  const model = ai?.model;
  const again = (
    <button type="button" className="filled" onClick={() => void scan({ model })}>
      Scan this page
    </button>
  );

  if (state.step === 'result') {
    return <Result key={state.id} {...{ tabId, ai, scan, stop }} result={state} />;
  }

  if (state.step === 'scanning') {
    return (
      <main className="message">
        <div className="scan-line" />
        <h1 role="status">
          {state.links
            ? `Reading ${state.links.map(({ text }) => text).join(', ')}…`
            : 'Reading the page…'}
        </h1>
      </main>
    );
  }

  if (state.step === 'not-terms') {
    const { page, fromLink } = state;
    return (
      <main className="message">
        <h1>These aren’t the terms</h1>
        <p>
          {page.links.length > 0
            ? `This ${fromLink ? 'linked ' : ''}page doesn’t look like an agreement, but it links to one.`
            : 'Open the terms, privacy or cookie policy you want checked, then click the Terms Analyzer icon there.'}
        </p>
        {page.links.length > 0 && (
          <Links
            links={page.links}
            host={page.host}
            onCheck={(links) => void scan({ model, links })}
          />
        )}
        <div className="actions">
          {page.text.trim() !== '' && !fromLink && (
            <button
              type="button"
              className="text"
              onClick={() => void scan({ model, force: true })}
            >
              Check this page anyway
            </button>
          )}
          {fromLink && again}
        </div>
      </main>
    );
  }

  if (state.step === 'link-refused' || state.step === 'link-unreadable') {
    const link = state.links?.[0];
    return (
      <main className="message">
        <h1>
          {state.step === 'link-refused' ? 'The site wasn’t allowed' : 'Couldn’t read that page'}
        </h1>
        <p>You can open the page yourself and click the Terms Analyzer icon there.</p>
        <div className="actions">
          {link && (
            <a className="button filled" href={link.url} target="_blank" rel="noreferrer">
              Open {link.text}
            </a>
          )}
          <button type="button" className="text" onClick={() => void scan({ model })}>
            Back
          </button>
        </div>
      </main>
    );
  }

  const [title, text] = MESSAGES[state.step];
  return (
    <main className="message">
      <h1>{title}</h1>
      <p>{text}</p>
      <div className="actions">{again}</div>
    </main>
  );
}
