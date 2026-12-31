import { z } from '../core/zod.ts';
import { EXPLANATION_FORMAT, explanationPrompt } from '../core/explain/prompt.ts';
import type { Prompt } from '../core/summary/summary.ts';
import { ProviderError, type ExplanationProvider } from './types.ts';

/** The only addresses this provider can contact. Keep the page's CSP in step. */
export const OLLAMA_ADDRESSES = ['http://127.0.0.1:11434', 'http://localhost:11434'] as const;

const CONNECT_TIMEOUT = 5_000;
// The first answer includes loading the model from disk.
const ANSWER_TIMEOUT = 120_000;

const tagsSchema = z.object({
  models: z.array(
    z.object({
      name: z.string().min(1),
      remote_host: z.string().optional(),
      remote_model: z.string().optional(),
      capabilities: z.array(z.string()).optional(),
    }),
  ),
});
const chatSchema = z.object({ message: z.object({ content: z.string() }), done: z.literal(true) });

/** Ollama can pass requests for some models to its cloud service. Those are never offered. */
const isCloudName = (name: string) => /[-:]cloud$/i.test(name);

async function request(
  url: string,
  init: RequestInit,
  signal: AbortSignal,
  timeout: number,
): Promise<unknown> {
  const limit = AbortSignal.timeout(timeout);
  try {
    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.any([signal, limit]),
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    });
    if (!response.ok) throw new ProviderError('failed');
    return await response.json();
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    signal.throwIfAborted();
    if (limit.aborted) throw new ProviderError('timeout');
    // A stopped server and a refused origin look the same from a web page.
    throw new ProviderError(error instanceof TypeError ? 'unreachable' : 'failed');
  }
}

export function createOllama(): ExplanationProvider {
  let address: string = OLLAMA_ADDRESSES[0];

  async function readTags(signal: AbortSignal): Promise<unknown> {
    let problem: unknown;
    for (const candidate of OLLAMA_ADDRESSES) {
      try {
        const tags = await request(`${candidate}/api/tags`, {}, signal, CONNECT_TIMEOUT);
        address = candidate;
        return tags;
      } catch (error) {
        signal.throwIfAborted();
        problem = error;
      }
    }
    throw problem;
  }

  async function ask(prompt: Prompt, model: string, signal: AbortSignal): Promise<string> {
    if (isCloudName(model)) throw new ProviderError('failed');
    const answer = chatSchema.safeParse(
      await request(
        `${address}/api/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            stream: false,
            think: false,
            format: prompt.format,
            options: { temperature: 0, num_ctx: 4096, num_predict: prompt.maxTokens },
            messages: [
              { role: 'system', content: prompt.system },
              { role: 'user', content: prompt.user },
            ],
          }),
        },
        signal,
        ANSWER_TIMEOUT,
      ),
    );
    if (!answer.success) throw new ProviderError('failed');
    return answer.data.message.content;
  }

  return {
    destination: 'this-device',
    ask,

    async listModels(signal) {
      const tags = tagsSchema.safeParse(await readTags(signal));
      if (!tags.success) throw new ProviderError('failed');
      const names = tags.data.models
        .filter(
          ({ name, remote_host, remote_model, capabilities }) =>
            !remote_host &&
            !remote_model &&
            !isCloudName(name) &&
            (capabilities?.includes('completion') ?? true),
        )
        .map(({ name }) => name);
      if (names.length === 0) throw new ProviderError('no-models');
      return names;
    },

    explain(details, model, signal) {
      const prompt = { ...explanationPrompt(details), format: EXPLANATION_FORMAT, maxTokens: 400 };
      return ask(prompt, model, signal);
    },
  };
}
