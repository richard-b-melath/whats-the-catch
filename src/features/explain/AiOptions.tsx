import type { ProviderProblem } from '../../providers/types.ts';
import type { AiControls } from './useAi.ts';

const PROBLEMS: Record<ProviderProblem, string> = {
  unreachable: 'Ollama didn’t answer. Check that it’s installed and running on this computer.',
  'no-models':
    'Ollama is running, but it has no suitable model on this computer. Download one, for example with “ollama pull qwen3:8b”.',
  timeout: 'Ollama took too long to answer. It may still be starting.',
  failed: 'Ollama answered in a way this page doesn’t understand. Updating Ollama may help.',
};

const isLocalPage = () => /^(?:localhost|127\.0\.0\.1)$/.test(window.location.hostname);

export function AiOptions({ ai }: { ai: AiControls }) {
  const { state } = ai;
  return (
    <fieldset className="ai-options">
      <legend>AI explanations</legend>
      <label className="option">
        <input type="radio" name="ai" checked={state.mode === 'off'} onChange={ai.turnOff} />
        <span>
          <strong>Off</strong>
          <span className="hint">
            Fixed rules find and explain the terms. Nothing leaves this page.
          </span>
        </span>
      </label>
      <label className="option">
        <input type="radio" name="ai" checked={state.mode === 'ollama'} onChange={ai.useOllama} />
        <span>
          <strong>Ollama on this computer</strong>
          <span className="hint">
            Adds a button that asks a local AI model to explain a clause. Only that clause is sent,
            and only to Ollama on this computer. AI can’t add, remove or re-rate findings.
          </span>
        </span>
      </label>
      {state.mode === 'ollama' && (
        <div className="option-detail">
          <p role="status">
            {state.status === 'connecting' &&
              'Looking for Ollama. Your browser may ask for permission.'}
            {state.status === 'ready' && 'Connected to Ollama.'}
          </p>
          {state.status === 'error' && (
            <>
              <p className="problem" role="alert">
                {PROBLEMS[state.problem]}
              </p>
              {state.problem === 'unreachable' && !isLocalPage() && (
                <p>
                  Ollama also has to allow this site. Set its <code>OLLAMA_ORIGINS</code> setting to{' '}
                  <code>{window.location.origin}</code> and restart it. Some browsers don’t let
                  websites reach apps on your computer at all.
                </p>
              )}
              <div className="actions">
                <button type="button" onClick={ai.useOllama}>
                  Try again
                </button>
              </div>
            </>
          )}
          {state.status === 'ready' && (
            <>
              <label className="model">
                Model
                <select
                  value={state.model}
                  onChange={(event) => {
                    ai.chooseModel(event.target.value);
                  }}
                >
                  {state.models.map((model) => (
                    <option key={model}>{model}</option>
                  ))}
                </select>
              </label>
              <p className="hint">
                Smaller models make more mistakes. Cloud models are left out because they send text
                off this computer.
              </p>
            </>
          )}
        </div>
      )}
      <label className="option">
        <input type="radio" name="ai" disabled />
        <span>
          <strong>Your own API</strong>
          <span className="hint">Not available yet.</span>
        </span>
      </label>
      <label className="option">
        <input type="radio" name="ai" disabled />
        <span>
          <strong>Our plans</strong>
          <span className="hint">Locked. Not available yet.</span>
        </span>
      </label>
    </fieldset>
  );
}
