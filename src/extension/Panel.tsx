import { relatedLinks } from '../core/document/kind.ts';
import { languageOf } from '../core/document/language.ts';
import { CookieCard } from './CookieCard.tsx';
import { ChevronIcon } from './icons.tsx';
import type { TermsLink } from './page.ts';
import { Result } from './Result.tsx';
import { useScan } from './useScan.ts';

const MESSAGES = {
  unreadable: [
    'Click the icon to scan',
    'Chrome lets me read a page only after you click the icon there. Its own pages, the Chrome Web Store and PDFs can’t be read.',
  ],
  moved: [
    'New site',
    'Click the icon to scan this page. Chrome asks for a click on every new site.',
  ],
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
    // The rules know only these languages, so checking this text would wrongly find nothing.
    const foreign = /^(?!en|de)[a-z]/i.test(page.language) && !languageOf(page.text);
    return (
      <main className="message">
        {page.banner && !fromLink && <CookieCard banner={page.banner} />}
        <h1>
          {foreign
            ? 'I can’t read this language'
            : page.banner && !fromLink
              ? 'Before you accept'
              : 'These aren’t the terms'}
        </h1>
        <p>
          {foreign
            ? 'I can only check agreements in English and German. Switch the site’s language, or translate the page with Chrome, then click the icon again.'
            : page.links.length > 0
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
          {page.text.trim() !== '' && !fromLink && !foreign && (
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
  // A button here couldn't help: only a click on the toolbar icon gives access.
  const needsClick = state.step === 'moved' || state.step === 'unreadable';
  return (
    <main className="message">
      {needsClick && (
        <div className="pointer" aria-hidden="true">
          <img src="icon-48.png" alt="" width="40" height="40" />
          <svg viewBox="0 0 40 40" width="40" height="40">
            <path d="M6 34C22 32 32 24 33 7M25 13l8-7 6 9" />
          </svg>
        </div>
      )}
      <h1>{title}</h1>
      <p>{text}</p>
      {!needsClick && <div className="actions">{again}</div>}
    </main>
  );
}
