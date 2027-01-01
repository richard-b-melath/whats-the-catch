import type { ExplanationRequest } from '../core/explain/prompt.ts';
import type { Prompt } from '../core/summary/summary.ts';

export type ProviderProblem = 'unreachable' | 'no-models' | 'timeout' | 'failed';

export class ProviderError extends Error {
  readonly problem: ProviderProblem;

  constructor(problem: ProviderProblem) {
    super(problem);
    this.name = 'ProviderError';
    this.problem = problem;
  }
}

/** A provider returns raw text. The caller must pass it through checkExplanation. */
export interface ExplanationProvider {
  /** Whether document text leaves this computer. The page must ask first if it does. */
  destination: 'this-device' | 'external';
  listModels: (signal: AbortSignal) => Promise<string[]>;
  explain: (request: ExplanationRequest, model: string, signal: AbortSignal) => Promise<string>;
  /** Answers any prompt with JSON. The caller must check the answer. */
  ask: (prompt: Prompt, model: string, signal: AbortSignal) => Promise<string>;
}
