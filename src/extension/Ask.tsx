import { useEffect, useRef, useState } from 'react';
import { MAX_QUESTION_LENGTH } from '../core/summary/ask.ts';
import type { SourceSpan } from '../core/types.ts';
import { CloseIcon, SendIcon } from './icons.tsx';
import { PageQuote, type QuoteContext } from './PageQuote.tsx';
import type { Question } from './useQuestions.ts';

const SUGGESTIONS = [
  'Can I cancel and get my money back?',
  'Do they share or sell my data?',
  'Can they use what I upload?',
  'Can they close my account?',
];

function Reply({ question, context }: { question: Question; context: QuoteContext }) {
  const { reply } = question;
  if (reply === 'waiting') return <p className="thinking">Looking through the page…</p>;
  if ('problem' in reply) return <p>The AI didn’t answer. Check that Ollama is running.</p>;
  if (reply.found) {
    return (
      <>
        <p>{reply.text}</p>
        <PageQuote context={context} span={reply.span} />
      </>
    );
  }
  return (
    <>
      <p>
        {reply.closest.length > 0
          ? 'I couldn’t find a clear answer. These parts of the page are the closest.'
          : 'I couldn’t find anything about that on this page.'}
      </p>
      {reply.closest.map((span: SourceSpan) => (
        <PageQuote key={span.start} context={context} span={span} />
      ))}
    </>
  );
}

interface Props {
  open: boolean;
  onOpen: (open: boolean) => void;
  questions: readonly Question[];
  onSend: (text: string) => void;
  context: QuoteContext;
}

/** A field at the bottom. Its answers rise over the results, which stay where they were. */
export function Ask({ open, onOpen, questions, onSend, context }: Props) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const last = questions.at(-1);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [last]);

  const send = (value: string) => {
    const question = value.trim();
    if (question === '' || last?.reply === 'waiting') return;
    onOpen(true);
    onSend(question);
    setText('');
    input.current?.focus();
  };
  const close = () => {
    onOpen(false);
    input.current?.focus();
  };

  return (
    <div
      className="ask"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) close();
      }}
    >
      <section className="sheet" aria-label="Questions" data-open={open} inert={!open}>
        <div className="sheet-bar">
          <h2>Ask about these terms</h2>
          <button type="button" className="icon" aria-label="Close questions" onClick={close}>
            <CloseIcon />
          </button>
        </div>
        <div className="sheet-body">
          {questions.length === 0 && (
            <ul className="suggestions">
              {SUGGESTIONS.map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => {
                      send(suggestion);
                    }}
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div role="log" aria-label="Answers">
            {questions.map((question) => (
              <article key={question.id} className="exchange">
                <h3>{question.text}</h3>
                <Reply question={question} context={context} />
              </article>
            ))}
          </div>
          {questions.length > 0 && (
            <p className="note">Written by AI, so it can be wrong. Check the quoted wording.</p>
          )}
          <div ref={end} />
        </div>
      </section>
      <form
        className="composer"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          send(text);
        }}
      >
        <input
          ref={input}
          value={text}
          maxLength={MAX_QUESTION_LENGTH}
          placeholder="Ask about these terms"
          aria-label="Ask about these terms"
          onClick={() => {
            onOpen(true);
          }}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        <button
          type="submit"
          aria-label="Send question"
          aria-disabled={text.trim() === '' || last?.reply === 'waiting'}
        >
          <SendIcon />
        </button>
      </form>
    </div>
  );
}
