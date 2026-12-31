import { useState } from 'react';
import { quoteAt } from '../core/evidence/verify.ts';
import { ruleTitle } from '../core/rules/rules.ts';
import { SEVERITIES } from '../core/schemas.ts';
import type { SourceDocument, SourceSpan } from '../core/types.ts';
import type { FindingGroup } from '../core/rules/group.ts';
import { SEVERITY_LABELS } from '../features/report/labels.ts';
import type { ProviderProblem } from '../providers/types.ts';
import { showOnPage, type TermsLink } from './page.ts';
import { useScan, type AiProgress } from './useScan.ts';

const AI_PROBLEMS: Record<ProviderProblem, string> = {
  unreachable:
    'The AI summary needs Ollama, and it didn’t answer. Start Ollama on this computer, then scan again.',
  'no-models':
    'Ollama is running but has no model yet. Download one, for example with “ollama pull qwen3:8b”, then scan again.',
  timeout: 'Ollama took too long to answer. Try again, or use a smaller model.',
  failed: 'Ollama stopped with an error. Try again, or update Ollama.',
};

function aiStatus(ai: AiProgress): string {
  switch (ai.step) {
    case 'connecting':
      return 'Connecting to the AI on this computer…';
    case 'summarising':
      return 'Writing the summary…';
    case 'reading':
      return `AI is reading part ${ai.part.toString()} of ${ai.parts.toString()}…`;
    case 'stopped':
      return 'AI reading stopped.';
    default:
      return '';
  }
}

interface QuoteProps {
  tabId: number;
  document: SourceDocument;
  span: SourceSpan;
}

function PageQuote({ tabId, document, span }: QuoteProps) {
  const [missing, setMissing] = useState(false);
  const quote = quoteAt(document, span);
  if (quote === undefined) return null;
  return (
    <>
      <blockquote>{quote}</blockquote>
      <button
        type="button"
        className="link"
        onClick={() => {
          void showOnPage(tabId, quote).then((shown) => {
            setMissing(!shown);
          });
        }}
      >
        Show on page
      </button>
      <span role="status" className="hint">
        {missing && ' Couldn’t find it on the page now.'}
      </span>
    </>
  );
}

function Danger({
  tabId,
  document,
  group,
}: {
  tabId: number;
  document: SourceDocument;
  group: FindingGroup;
}) {
  const [main] = group.findings;
  if (!main) return null;
  return (
    <li>
      <details className="danger">
        <summary>
          <span className={`severity ${group.severity}`}>{SEVERITY_LABELS[group.severity]}</span>
          <strong>{ruleTitle(group.ruleId)}</strong>
          <span className="short">{main.explanation}</span>
        </summary>
        {main.evidence.map((span) => (
          <PageQuote key={span.start} tabId={tabId} document={document} span={span} />
        ))}
        <p>
          <strong>The danger:</strong> {main.impact}
        </p>
        <p>
          <strong>What to do:</strong> {main.nextStep}
        </p>
      </details>
    </li>
  );
}

function Links({ links }: { links: TermsLink[] }) {
  if (links.length === 0) return null;
  return (
    <>
      <p>This page links to:</p>
      <ul className="links">
        {links.map(({ text, url }) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noreferrer">
              {text}
            </a>
          </li>
        ))}
      </ul>
      <p className="hint">Open one, then click the extension’s icon there to scan it.</p>
    </>
  );
}

const MESSAGES = {
  unreadable: [
    'Can’t read this page',
    'Click the Terms Analyzer icon in the toolbar while the page is open. Chrome’s own pages, the Chrome Web Store and PDF files can’t be scanned.',
  ],
  moved: ['The page changed', 'Click the Terms Analyzer icon again to scan the new page.'],
  'too-long': [
    'This page is too long',
    'Select the part you want checked with your mouse, then scan again.',
  ],
  failed: ['Something went wrong', 'The scan stopped because of an error. Try again.'],
} as const;

export function Panel({ tabId }: { tabId: number }) {
  const { state, models, model, scan, stop } = useScan(tabId);
  const again = (
    <button type="button" onClick={() => void scan(model)}>
      Scan again
    </button>
  );

  if (state.step === 'scanning') {
    return (
      <main>
        <h1>Terms Analyzer</h1>
        <p role="status">Scanning this page…</p>
      </main>
    );
  }
  if (state.step === 'not-terms') {
    return (
      <main>
        <h1>This doesn’t look like an agreement</h1>
        <p>Open the terms or privacy policy you want checked, then scan that page.</p>
        <Links links={state.page.links} />
        <div className="actions">
          {again}
          {state.page.text.trim() !== '' && (
            <button type="button" onClick={() => void scan(model, true)}>
              Scan it anyway
            </button>
          )}
        </div>
      </main>
    );
  }
  if (state.step !== 'result') {
    const [title, text] = MESSAGES[state.step];
    return (
      <main>
        <h1>{title}</h1>
        <p>{text}</p>
        <div className="actions">{again}</div>
      </main>
    );
  }

  const { page, document, groups, points, skipped, ai } = state;
  const working = ai.step === 'connecting' || ai.step === 'summarising' || ai.step === 'reading';
  return (
    <main>
      <header>
        <h1>{page.title || page.host}</h1>
        <p className="hint">
          {page.host}
          {page.selected && ' · only the text you selected'}
        </p>
      </header>

      {page.hidden && (
        <p className="warning">
          Some of this page is folded away and <strong>wasn’t checked</strong>. Open its sections,
          then scan again.
        </p>
      )}

      {state.summary !== undefined && (
        <section aria-labelledby="short">
          <h2 id="short">In short</h2>
          <p className="summary">{state.summary}</p>
          <p className="hint">Written by AI, so it can be wrong. Check the details below.</p>
        </section>
      )}

      <p role="status" className="hint">
        {aiStatus(ai)}
      </p>
      {skipped > 0 && (
        <p className="hint">
          The AI couldn’t read {skipped === 1 ? '1 part' : `${skipped.toString()} parts`} of this
          page. The list below still covers all of it.
        </p>
      )}
      {ai.step === 'error' && (
        <p className="warning" role="alert">
          {AI_PROBLEMS[ai.problem]}
        </p>
      )}

      <section aria-labelledby="dangers">
        <h2 id="dangers">What to watch out for</h2>
        {groups.length === 0 ? (
          <p>No known risky wording was found. That doesn’t mean the agreement is safe.</p>
        ) : (
          <>
            <p className="hint">
              {SEVERITIES.map(
                (severity) =>
                  `${groups.filter((group) => group.severity === severity).length.toString()} ${SEVERITY_LABELS[severity].toLowerCase()}`,
              ).join(' · ')}
              . Open one for the exact wording.
            </p>
            <ul className="dangers">
              {groups.map((group) => (
                <Danger key={group.ruleId} tabId={tabId} document={document} group={group} />
              ))}
            </ul>
          </>
        )}
      </section>

      {points.length > 0 && (
        <section aria-labelledby="points">
          <h2 id="points">AI also noticed</h2>
          <p className="hint">Less reliable. Compare each one with the page’s own words.</p>
          <ul className="dangers">
            {points.map(({ meaning, span }) => (
              <li key={span.start}>
                <details className="danger">
                  <summary>
                    <span className="short">{meaning}</span>
                  </summary>
                  <PageQuote tabId={tabId} document={document} span={span} />
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="actions">
        {working ? (
          <button type="button" onClick={stop}>
            Stop AI
          </button>
        ) : (
          again
        )}
      </div>
      <footer className="hint">
        {models.length > 1 && (
          <label>
            AI model{' '}
            <select
              value={model}
              onChange={(event) => {
                void scan(event.target.value, true);
              }}
            >
              {models.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        )}
        <p>
          The page is read on this computer and isn’t saved or sent to the internet. This can miss
          things. It’s information, not legal advice.
        </p>
      </footer>
    </main>
  );
}
