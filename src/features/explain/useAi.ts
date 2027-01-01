import { useEffect, useRef, useState } from 'react';
import { createOllama } from '../../providers/ollama.ts';
import {
  ProviderError,
  type ExplanationProvider,
  type ProviderProblem,
} from '../../providers/types.ts';

export type AiState =
  | { mode: 'off' }
  | { mode: 'ollama'; status: 'connecting' }
  | { mode: 'ollama'; status: 'error'; problem: ProviderProblem }
  | {
      mode: 'ollama';
      status: 'ready';
      provider: ExplanationProvider;
      models: string[];
      model: string;
    };

export interface AiControls {
  state: AiState;
  turnOff: () => void;
  useOllama: () => void;
  chooseModel: (model: string) => void;
}

/** Nothing is contacted until the reader picks a provider. The choice is not saved. */
export function useAi(): AiControls {
  const [state, setState] = useState<AiState>({ mode: 'off' });
  const pending = useRef<AbortController>(undefined);

  useEffect(() => () => pending.current?.abort(), []);

  async function connect() {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setState({ mode: 'ollama', status: 'connecting' });
    const provider = createOllama();
    try {
      const models = await provider.listModels(controller.signal);
      const [model] = models;
      if (controller.signal.aborted || model === undefined) return;
      setState({ mode: 'ollama', status: 'ready', provider, models, model });
    } catch (error) {
      if (controller.signal.aborted) return;
      const problem = error instanceof ProviderError ? error.problem : 'failed';
      setState({ mode: 'ollama', status: 'error', problem });
    }
  }

  return {
    state,
    turnOff() {
      pending.current?.abort();
      setState({ mode: 'off' });
    },
    useOllama() {
      void connect();
    },
    chooseModel(model) {
      setState((current) =>
        current.mode === 'ollama' && current.status === 'ready' ? { ...current, model } : current,
      );
    },
  };
}
