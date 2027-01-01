import { useState } from 'react';
import { relatedLinks } from '../core/document/kind.ts';
import { quoteAt } from '../core/evidence/verify.ts';
import type { FindingGroup } from '../core/rules/group.ts';
import { ruleTitle } from '../core/rules/rules.ts';
import type { Severity } from '../core/types.ts';
import { SEVERITY_LABELS } from '../features/report/labels.ts';
import type { ProviderProblem } from '../providers/types.ts';
import { Ask } from './Ask.tsx';
import { CookieCard } from './CookieCard.tsx';
import { CheckIcon, ChevronIcon, CopyIcon, MarkerIcon, ReloadIcon, WarningIcon } from './icons.tsx';
import { markOnPage, type Mark } from './page.ts';
import { PageQuote, type QuoteContext } from './PageQuote.tsx';
import { shareText } from './shareText.ts';
import { TopicIcon, TOPICS, topicOf, type Topic } from './topics.tsx';
import { useQuestions } from './useQuestions.ts';
import { sectionOf, type AiConnection, type ScanOptions, type ScanResult } from './useScan.ts';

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

/** Three bars, so that the level doesn't depend on colour alone. */
function Meter({ severity }: { severity: Severity }) {
  const filled = { high: 3, medium: 2, low: 1 }[severity];
  return (
    <svg viewBox="0 0 16 14" width="16" height="14" className={severity} aria-hidden="true">
      {[0, 1, 2].map((bar) => (
        <rect
          key={bar}
          x={bar * 5.5}
          y={9 - bar * 4.5}
          width="4"
          height={5 + bar * 4.5}
          rx="1.2"
          fill="currentColor"
          opacity={bar < filled ? 1 : 0.22}
        />
      ))}
    </svg>
  );
}

interface TilesProps {
  groups: readonly FindingGroup[];
  selected: Topic | undefined;
  onSelect: (topic: Topic | undefined) => void;
  cookies: boolean;
}

/** The whole result at a glance. Each tile shows its most serious level, never a score. */
function Tiles({ groups, selected, onSelect, cookies }: TilesProps) {
  return (
    <ul className="tiles">
      {TOPICS.map(([topic, label]) => {
        const found = groups.filter((group) => topicOf(group) === topic);
        const [worst] = found;
        return (
          <li key={topic}>
            <button
              type="button"
              className={`tile ${worst?.severity ?? 'none'}`}
              aria-pressed={selected === topic}
              disabled={!worst}
              onClick={() => {
                onSelect(selected === topic ? undefined : topic);
              }}
            >
              <TopicIcon topic={topic} />
              <strong>{label}</strong>
              <span>
                {worst ? (
                  <>
                    <Meter severity={worst.severity} />
                    {SEVERITY_LABELS[worst.severity]}
                    {found.length > 1 && ` +${(found.length - 1).toString()}`}
                  </>
                ) : topic === 'data' && cookies ? (
                  'Cookies not rated'
                ) : (
                  'None found'
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Danger({ group, context }: { group: FindingGroup; context: QuoteContext }) {
  const [main] = group.findings;
  if (!main) return null;
  return (
    <li>
      <details>
        <summary>
          <Meter severity={group.severity} />
          <span className="row-text">
            <strong>{ruleTitle(group.ruleId)}</strong>
            <span className="hidden">{SEVERITY_LABELS[group.severity]}</span>
          </span>
          <ChevronIcon />
        </summary>
        <div className="details">
          <div className="fact">
            <WarningIcon />
            <h3 className="hidden">What it could mean for you</h3>
            <p>{main.impact}</p>
          </div>
          <div className="fact do">
            <CheckIcon />
            <h3 className="hidden">What you can do</h3>
            <p>{main.nextStep}</p>
          </div>
          {main.evidence.map((span) => (
            <PageQuote key={span.start} context={context} span={span} />
          ))}
        </div>
      </details>
    </li>
  );
}

const FIRST_SHOWN = 4;

interface Props {
  tabId: number;
  result: ScanResult;
  ai: AiConnection | undefined;
  scan: (options?: ScanOptions) => Promise<void>;
  stop: () => void;
}

export function Result({ tabId, result, ai, scan, stop }: Props) {
  const {
    page,
    sources,
    sections,
    unread,
    document,
    groups,
    points,
    skipped,
    ai: progress,
  } = result;
  const [asking, setAsking] = useState(false);
  const [marked, setMarked] = useState(false);
  const [topic, setTopic] = useState<Topic>();
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState(false);
  const { questions, send } = useQuestions(result, ai);

  const onScreen = sections.some((section) => section.onScreen);
  const covered = sections.map(({ kind }) => kind);
  const related = relatedLinks(
    sources.flatMap((source) => source.page.links),
    page.host,
    covered,
  ).filter(({ text }) => !unread.includes(text));
  const several = sections.length > 1;
  const inTopic = topic ? groups.filter((group) => topicOf(group) === topic) : groups;
  const shown = topic || all ? inTopic : inTopic.slice(0, FIRST_SHOWN);

  const marks: Mark[] = groups.flatMap(({ findings }) =>
    findings.flatMap(({ severity, evidence }) =>
      evidence.flatMap((span) => {
        const quote = quoteAt(document, span);
        return quote === undefined || !sectionOf(sections, span)?.onScreen
          ? []
          : [{ quote, level: severity }];
      }),
    ),
  );
  const context: QuoteContext = {
    document,
    sections,
    show: (quote) => markOnPage(tabId, [...(marked ? marks : []), { quote, level: 'focus' }]),
  };
  const again = () => void scan({ model: ai?.model });
  const waiting = progress.step === 'connecting' || progress.step === 'summarising';

  return (
    <>
      <header className="bar">
        <div>
          <h1>{sections.map(({ title }) => title).join(' · ')}</h1>
          <p>
            {page.host}
            {page.selected && ' · selected text only'}
          </p>
        </div>
        {marks.length > 0 && (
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
          aria-label={onScreen ? 'Scan again' : 'Scan the open page'}
          title={onScreen ? 'Scan again' : 'Scan the open page'}
          onClick={again}
        >
          <ReloadIcon />
        </button>
      </header>

      <main inert={asking}>
        {progress.step === 'error' ? (
          <AiProblem problem={progress.problem} onRetry={again} />
        ) : (
          (waiting || progress.step === 'reading' || result.summary !== undefined) && (
            <section aria-labelledby="short" className="short">
              <h2 id="short" className="hidden">
                In short
              </h2>
              {result.summary === undefined ? (
                <div className="lines">
                  <p role="status" className="hidden">
                    Writing a summary…
                  </p>
                </div>
              ) : (
                <div className="arrive">
                  <p>{result.summary}</p>
                  <p className="note">Written by AI. It can be wrong.</p>
                </div>
              )}
            </section>
          )
        )}

        <section aria-labelledby="glance">
          <h2 id="glance" className="hidden">
            At a glance
          </h2>
          <Tiles
            groups={groups}
            selected={topic}
            onSelect={setTopic}
            cookies={covered.includes('cookies')}
          />
          {groups.length === 0 && (
            <p className="note">
              No known risky wording was found. That doesn’t mean the agreement is safe.
            </p>
          )}
        </section>

        {page.banner && onScreen && <CookieCard banner={page.banner} />}

        {page.hidden && (
          <div className="card nudge">
            <p>Some text is folded away. These results don’t cover it yet.</p>
            <button
              type="button"
              className="filled"
              onClick={() => void scan({ model: ai?.model, force: true, includeHidden: true })}
            >
              Check it too
            </button>
          </div>
        )}

        {related.length > 0 && (
          <div className="card nudge">
            <p>
              <strong>Not checked yet</strong>
              {related.map(({ text }) => text).join(', ')}
            </p>
            <button
              type="button"
              className="filled"
              onClick={() => void scan({ model: ai?.model, links: related, keep: sources })}
            >
              {related.length > 1 ? 'Check these too' : 'Check it too'}
            </button>
          </div>
        )}

        {unread.length > 0 && (
          <p className="note" role="status">
            Couldn’t read {unread.join(' or ')}, so it isn’t covered here. Open it and click the
            icon there.
          </p>
        )}

        {groups.length > 0 && (
          <section aria-labelledby="dangers">
            <h2 id="dangers">{TOPICS.find(([name]) => name === topic)?.[1] ?? 'Watch out for'}</h2>
            <ul className="card rows">
              {shown.map((group) => (
                <Danger key={group.ruleId} group={group} context={context} />
              ))}
            </ul>
            {shown.length < inTopic.length && (
              <button
                type="button"
                className="text"
                onClick={() => {
                  setAll(true);
                }}
              >
                Show all {groups.length}
              </button>
            )}
            {topic && (
              <button
                type="button"
                className="text"
                onClick={() => {
                  setTopic(undefined);
                }}
              >
                Show every topic
              </button>
            )}
          </section>
        )}

        {(points.length > 0 || progress.step === 'reading' || skipped > 0) && (
          <section aria-labelledby="points">
            {points.length > 0 ? (
              <details className="card more">
                <summary>
                  <h2 id="points">AI also noticed</h2>
                  <span>{points.length}</span>
                  <ChevronIcon />
                </summary>
                <p className="note">Less reliable. Tap one to see the page’s own words.</p>
                <ul className="rows">
                  {points.map(({ meaning, span }) => (
                    <li key={span.start}>
                      <details>
                        <summary>
                          <span className="row-text">
                            <span>{meaning}</span>
                            {several && (
                              <span className="note">{sectionOf(sections, span)?.title}</span>
                            )}
                          </span>
                          <ChevronIcon />
                        </summary>
                        <div className="details">
                          <PageQuote context={context} span={span} />
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <h2 id="points">AI is looking for more</h2>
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
