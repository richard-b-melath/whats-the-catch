import { useState } from 'react';
import { quoteAt } from '../core/evidence/verify.ts';
import type { FindingGroup } from '../core/rules/group.ts';
import { ruleTitle } from '../core/rules/rules.ts';
import { SEVERITIES } from '../core/schemas.ts';
import { SEVERITY_LABELS } from '../features/report/labels.ts';
import type { ProviderProblem } from '../providers/types.ts';
import { Ask } from './Ask.tsx';
import { CheckIcon, ChevronIcon, CopyIcon, MarkerIcon, ReloadIcon } from './icons.tsx';
import { markOnPage, type Mark } from './page.ts';
import { PageQuote, type QuoteContext } from './PageQuote.tsx';
import { shareText } from './shareText.ts';
import { useQuestions } from './useQuestions.ts';
import type { AiConnection, ScanOptions, ScanResult } from './useScan.ts';

const AI_PROBLEMS: Record<ProviderProblem, [title: string, text: string]> = {
  unreachable: [
    'Get a summary and ask questions',
    'This needs Ollama, a free app that runs AI on your computer. Install or start it, then try again.',
  ],
  'no-models': ['One more step for AI', 'Ollama is running but needs a model. In a terminal, run:'],
  timeout: ['The AI took too long', 'Try again, or choose a smaller model below.'],
  failed: ['The AI stopped', 'Ollama reported an error. Try again, or update Ollama.'],
};

function AiProblem({ problem, onRetry }: { problem: ProviderProblem; onRetry: () => void }) {
  const [title, text] = AI_PROBLEMS[problem];
  return (
    <div className="card notice" role="alert">
      <h2>{title}</h2>
      <p>{text}</p>
      {problem === 'no-models' && <code>ollama pull qwen3:8b</code>}
      <div className="actions">
        <button type="button" className="filled" onClick={onRetry}>
          Try again
        </button>
        {problem === 'unreachable' && (
          <a className="button" href="https://ollama.com/download" target="_blank" rel="noreferrer">
            Get Ollama
          </a>
        )}
      </div>
    </div>
  );
}

function Danger({ group, context }: { group: FindingGroup; context: QuoteContext }) {
  const [main] = group.findings;
  if (!main) return null;
  return (
    <li>
      <details>
        <summary>
          <span className="row-text">
            <strong>{ruleTitle(group.ruleId)}</strong>
            <span>{main.explanation}</span>
          </span>
          <ChevronIcon />
        </summary>
        <div className="details">
          {main.evidence.map((span) => (
            <PageQuote key={span.start} context={context} span={span} />
          ))}
          <h4>What it could mean for you</h4>
          <p>{main.impact}</p>
          <h4>What you can do</h4>
          <p>{main.nextStep}</p>
        </div>
      </details>
    </li>
  );
}

interface Props {
  tabId: number;
  result: ScanResult;
  ai: AiConnection | undefined;
  scan: (options?: ScanOptions) => Promise<void>;
  stop: () => void;
}

export function Result({ tabId, result, ai, scan, stop }: Props) {
  const { page, fromLink, document, groups, points, skipped, ai: progress } = result;
  const [asking, setAsking] = useState(false);
  const [marked, setMarked] = useState(false);
  const [copied, setCopied] = useState(false);
  const { questions, send } = useQuestions(result, ai);

  const marks: Mark[] = groups.flatMap(({ findings }) =>
    findings.flatMap(({ severity, evidence }) =>
      evidence.flatMap((span) => {
        const quote = quoteAt(document, span);
        return quote === undefined ? [] : [{ quote, level: severity }];
      }),
    ),
  );
  const context: QuoteContext = {
    document,
    show: fromLink
      ? undefined
      : (quote) => markOnPage(tabId, [...(marked ? marks : []), { quote, level: 'focus' }]),
  };
  const again = () => void scan({ model: ai?.model });
  const waiting = progress.step === 'connecting' || progress.step === 'summarising';

  return (
    <>
      <header className="bar">
        <div>
          <h1>{page.title || page.host}</h1>
          <p>
            {page.host}
            {page.selected && ' · selected text only'}
          </p>
        </div>
        {!fromLink && marks.length > 0 && (
          <button
            type="button"
            className="icon"
            aria-label="Highlight on page"
            title="Highlight on page"
            aria-pressed={marked}
            onClick={() => {
              setMarked(!marked);
              void markOnPage(tabId, marked ? [] : marks);
            }}
          >
            <MarkerIcon />
          </button>
        )}
        <button
          type="button"
          className="icon"
          aria-label={copied ? 'Copied' : 'Copy result'}
          title="Copy result"
          onClick={() => {
            void navigator.clipboard.writeText(shareText(result)).then(() => {
              setCopied(true);
              setTimeout(() => {
                setCopied(false);
              }, 1600);
            });
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </button>
        <button
          type="button"
          className="icon"
          aria-label={fromLink ? 'Scan the open page' : 'Scan again'}
          title={fromLink ? 'Scan the open page' : 'Scan again'}
          onClick={again}
        >
          <ReloadIcon />
        </button>
      </header>

      <main inert={asking}>
        {progress.step === 'error' ? (
          <AiProblem problem={progress.problem} onRetry={again} />
        ) : (
          (waiting || result.summary !== undefined) && (
            <section aria-labelledby="short" className="short">
              <h2 id="short">In short</h2>
              {result.summary === undefined ? (
                <div className="lines">
                  <p role="status">Writing a summary…</p>
                </div>
              ) : (
                <div className="arrive">
                  {result.summary.split(/(?<=[.!?])\s+/).map((sentence) => (
                    <p key={sentence}>{sentence}</p>
                  ))}
                  <p className="note">Written by AI, so it can be wrong.</p>
                </div>
              )}
            </section>
          )
        )}

        {page.hidden && (
          <div className="card notice">
            <h2>Part of this page is folded away</h2>
            <p>The results below don’t cover it yet.</p>
            <div className="actions">
              <button
                type="button"
                className="filled"
                onClick={() => void scan({ model: ai?.model, force: true, includeHidden: true })}
              >
                Check it too
              </button>
            </div>
          </div>
        )}

        <section aria-labelledby="dangers">
          <h2 id="dangers">What to watch out for</h2>
          {groups.length === 0 && (
            <p>No known risky wording was found. That doesn’t mean the agreement is safe.</p>
          )}
          {SEVERITIES.map((severity) => {
            const items = groups.filter((group) => group.severity === severity);
            return (
              items.length > 0 && (
                <section key={severity} aria-labelledby={severity} className="level">
                  <h3 id={severity} className={severity}>
                    {SEVERITY_LABELS[severity]}
                    <span>{items.length}</span>
                  </h3>
                  <ul className="card rows">
                    {items.map((group) => (
                      <Danger key={group.ruleId} group={group} context={context} />
                    ))}
                  </ul>
                </section>
              )
            );
          })}
        </section>

        {(points.length > 0 || progress.step === 'reading' || skipped > 0) && (
          <section aria-labelledby="points">
            <h2 id="points">AI also noticed</h2>
            <p className="note">Less reliable. Open one to compare it with the page’s own words.</p>
            {points.length > 0 && (
              <ul className="card rows">
                {points.map(({ meaning, span }) => (
                  <li key={span.start}>
                    <details>
                      <summary>
                        <span className="row-text">{meaning}</span>
                        <ChevronIcon />
                      </summary>
                      <div className="details">
                        <PageQuote context={context} span={span} />
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
            {progress.step === 'reading' && (
              <div className="progress">
                <label>
                  Reading part {progress.part} of {progress.parts}
                  <progress value={progress.part - 1} max={progress.parts} />
                </label>
                <button type="button" className="text" onClick={stop}>
                  Stop
                </button>
              </div>
            )}
            {skipped > 0 && (
              <p className="note">
                The AI couldn’t read {skipped === 1 ? '1 part' : `${skipped.toString()} parts`} of
                the page. The list above still covers all of it.
              </p>
            )}
          </section>
        )}

        <footer>
          {ai && ai.models.length > 1 && (
            <label>
              AI model
              <select
                value={ai.model}
                onChange={(event) => void scan({ model: event.target.value, force: true })}
              >
                {ai.models.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          )}
          <p>
            Everything is read on this computer. Nothing is saved or sent to the internet. This can
            miss things, and it isn’t legal advice.
          </p>
        </footer>
      </main>

      {ai && (
        <Ask
          open={asking}
          onOpen={setAsking}
          questions={questions}
          onSend={send}
          context={context}
        />
      )}
    </>
  );
}
