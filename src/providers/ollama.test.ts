import { afterEach, describe, expect, it, vi } from 'vitest';
import { createOllama } from './ollama.ts';

const signal = () => new AbortController().signal;
const request = { topic: 'Price', passage: 'We may.', clause: 'We may.' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function stubFetch(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const mock = vi.fn((url: string, init: RequestInit) => Promise.resolve(handler(url, init)));
  vi.stubGlobal('fetch', mock);
  return mock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Ollama provider', () => {
  it('offers only models that run on this computer and can answer', async () => {
    stubFetch(() =>
      json({
        models: [
          { name: 'qwen3:8b', capabilities: ['completion'] },
          { name: 'old:1b' },
          { name: 'big:120b-cloud' },
          { name: 'big:cloud' },
          { name: 'renamed', remote_model: 'big', remote_host: 'https://ollama.com' },
          { name: 'embed', capabilities: ['embedding'] },
        ],
      }),
    );
    await expect(createOllama().listModels(signal())).resolves.toEqual(['qwen3:8b', 'old:1b']);
  });

  it('refuses a cloud model without contacting anything', async () => {
    const mock = stubFetch(() => json({}));
    await expect(createOllama().explain(request, 'big:cloud', signal())).rejects.toThrow('failed');
    expect(mock).not.toHaveBeenCalled();
  });

  it('tries only the two local addresses', async () => {
    const mock = stubFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    await expect(createOllama().listModels(signal())).rejects.toThrow('unreachable');
    expect(mock.mock.calls.map(([url]) => url)).toEqual([
      'http://127.0.0.1:11434/api/tags',
      'http://localhost:11434/api/tags',
    ]);
  });

  it('uses the address that answered, without cookies, referrer or redirects', async () => {
    const mock = stubFetch((url) => {
      if (url.startsWith('http://127.0.0.1')) throw new TypeError('Failed to fetch');
      return url.endsWith('tags')
        ? json({ models: [{ name: 'a' }] })
        : json({ message: { content: 'answer' }, done: true });
    });
    const ollama = createOllama();
    await ollama.listModels(signal());
    await expect(ollama.explain(request, 'a', signal())).resolves.toBe('answer');
    const [url, init] = mock.mock.lastCall ?? [];
    expect(url).toBe('http://localhost:11434/api/chat');
    expect(init).toMatchObject({
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
  });

  it.each([
    ['no models', () => json({ models: [] }), 'no-models'],
    ['an unknown shape', () => json({ hello: 1 }), 'failed'],
    ['a server error', () => json({}, 500), 'failed'],
    ['invalid JSON', () => new Response('<html>'), 'failed'],
  ])('reports %s', async (_, handler, problem) => {
    stubFetch(handler);
    await expect(createOllama().listModels(signal())).rejects.toThrow(problem);
  });

  it('stops when cancelled', async () => {
    const controller = new AbortController();
    stubFetch(() => {
      controller.abort();
      throw new DOMException('Aborted', 'AbortError');
    });
    await expect(createOllama().listModels(controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});
