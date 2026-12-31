import { useEffect, useRef, useState } from 'react';
import { checkExplanation } from '../../core/explain/check.ts';
import type { ExplanationRequest } from '../../core/explain/prompt.ts';
import { ProviderError, type ExplanationProvider } from '../../providers/types.ts';

export interface AiConnection {
  provider: ExplanationProvider;
  model: string;
}

type State =
  | { step: 'idle' | 'waiting' }
  | { step: 'done'; text: string }
  | { step: 'problem'; message: string };

const REJECTED =
  'The AI answer didn’t match the clause, so it isn’t shown. Another model may do better.';
const FAILED: Record<string, string> = {
  timeout: 'The model took too long to answer. A smaller model may be faster.',
  unreachable: 'Ollama stopped answering. Check that it’s still running.',
};

interface Props {
  connection: AiConnection;
  request: ExplanationRequest;
  /** Id of the finding's heading, so each button has a distinct description. */
  headingId: string;
}

export function Explanation({ connection: { provider, model }, request, headingId }: Props) {
  const [state, setState] = useState<State>({ step: 'idle' });
  const pending = useRef<AbortController>(undefined);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => () => pending.current?.abort(), []);

  async function explain() {
    const controller = new AbortController();
    pending.current = controller;
    setState({ step: 'waiting' });
    try {
      const answer = await provider.explain(request, model, controller.signal);
      if (controller.signal.aborted) return;
      const checked = checkExplanation(answer, request.clause);
      setState(
        checked.ok ? { step: 'done', text: checked.text } : { step: 'problem', message: REJECTED },
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      const problem = error instanceof ProviderError ? error.problem : 'failed';
      setState({
        step: 'problem',
        message: FAILED[problem] ?? 'Ollama couldn’t explain this clause. Try again.',
      });
    }
  }

  const waiting = state.step === 'waiting';
  return (
    <div className="explanation">
      <div className="actions">
        <button
          type="button"
          ref={button}
          aria-describedby={headingId}
          aria-disabled={waiting}
          onClick={() => {
            if (!waiting) void explain();
          }}
        >
          {waiting
            ? 'Asking the model…'
            : state.step === 'done'
              ? 'Explain again'
              : 'Explain with AI'}
        </button>
        {waiting && (
          <button
            type="button"
            onClick={() => {
              pending.current?.abort();
              setState({ step: 'idle' });
              button.current?.focus();
            }}
          >
            Cancel
          </button>
        )}
      </div>
      <div role="status">
        {waiting && <p className="hint">The first answer can take a while to start.</p>}
        {state.step === 'problem' && <p className="problem">{state.message}</p>}
        {state.step === 'done' && (
          <>
            <p className="ai-label">AI explanation by {model}</p>
            <p>{state.text}</p>
            <p className="hint">AI can be wrong or leave things out. Rely on the quote above.</p>
          </>
        )}
      </div>
    </div>
  );
}
